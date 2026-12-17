import { verifikasiTanda } from "@/lib/kripto/tanda";
import type { StatusKunci, StatusSertifikat } from "@/lib/domain";
import { formatWaktu } from "@/lib/format";
import type { PayloadSertifikat } from "./payload";

// Penilaian keaslian sertifikat. Fungsi ini murni: data kunci dan catatan sertifikat diambil
// pemanggil dari basis data, sehingga logika ini dapat diuji tanpa basis data.
//
// Urutan pemeriksaan (setiap langkah gagal tertutup):
//   1. kunci `kid` dikenal                     → bila tidak: PALSU
//   2. tanda tangan Ed25519 sah                → bila tidak: PALSU
//   3. sertifikat terdaftar di Tera            → bila tidak: TIDAK_SAH (tanda tangan sah tapi tidak tercatat)
//   4a. berkas sama dengan versi terdaftar             → bila berbeda: TIDAK_SAH (versi lama yang sudah dikoreksi)
//   4b. kolom basis data cocok dengan payload           → bila tidak: PALSU (baris diubah tanpa tanda tangan baru)
//   5. kunci tidak dicabut sejak sebelum/saat terbit    → bila dicabut: TIDAK_SAH
//   6. sertifikat tidak dicabut penerbit                → bila dicabut: DICABUT
//   7. selain itu                                        → SAH

export interface DataKunci {
  id: string;
  kunciPublik: string;
  status: StatusKunci;
  dicabutSejak: Date | null;
}

export interface DataSertifikat {
  kode: string;
  payload: string;
  tandaTangan: string;
  status: StatusSertifikat;
  alasanCabut: string | null;
  dicabutPada: Date | null;
  namaPenerima: string;
  peran: string;
  kegiatanId: string;
  kunciId: string;
  diterbitkanPada: Date;
}

export type HasilVerifikasi =
  | { status: "SAH"; payload: PayloadSertifikat; catatanKunci: string | null }
  | { status: "DICABUT"; payload: PayloadSertifikat; alasan: string; dicabutPada: string }
  | { status: "TIDAK_SAH"; payload: PayloadSertifikat; alasan: string }
  | { status: "PALSU"; alasan: string };

export function nilaiSertifikat(masukan: {
  payloadTeks: string;
  payload: PayloadSertifikat;
  tandaTangan: string;
  kunci: DataKunci | null;
  catatan: DataSertifikat | null;
}): HasilVerifikasi {
  const { payloadTeks, payload, tandaTangan, kunci, catatan } = masukan;

  if (!kunci || kunci.id !== payload.kid) {
    return { status: "PALSU", alasan: "Kunci penanda tangan tidak dikenal" };
  }
  if (!verifikasiTanda(kunci.kunciPublik, payloadTeks, tandaTangan)) {
    return { status: "PALSU", alasan: "Tanda tangan digital tidak cocok dengan isi sertifikat" };
  }
  if (!catatan) {
    return {
      status: "TIDAK_SAH",
      payload,
      alasan: "Tanda tangan cocok, tetapi sertifikat tidak terdaftar atau sudah dihapus penerbit",
    };
  }
  if (catatan.payload !== payloadTeks || catatan.tandaTangan !== tandaTangan) {
    // Tanda tangan sudah terbukti sah, jadi berkas ini memang pernah diterbitkan penerbit,
    // tetapi bukan versi yang kini terdaftar (penerbit telah mengoreksinya).
    return {
      status: "TIDAK_SAH",
      payload,
      alasan: "Berkas ini versi lama; penerbit telah mengoreksi sertifikat. Minta berkas terbaru kepada penerima.",
    };
  }
  if (!kolomCocok(payload, catatan)) {
    return {
      status: "PALSU",
      alasan: "Data tersimpan berbeda dengan isi yang ditandatangani penerbit",
    };
  }
  if (kunci.status === "DICABUT" && kunci.dicabutSejak && kunci.dicabutSejak <= catatan.diterbitkanPada) {
    return {
      status: "TIDAK_SAH",
      payload,
      alasan: `Kunci penanda tangan dinyatakan bocor sejak ${formatWaktu(kunci.dicabutSejak)}, sebelum sertifikat ini ditandatangani`,
    };
  }
  if (catatan.status === "DICABUT") {
    return {
      status: "DICABUT",
      payload,
      alasan: catatan.alasanCabut ?? "Dicabut oleh penerbit",
      dicabutPada: (catatan.dicabutPada ?? catatan.diterbitkanPada).toISOString(),
    };
  }
  const catatanKunci =
    kunci.status === "DICABUT"
      ? "Kunci penanda tangan kini sudah dicabut, tetapi sertifikat ini terbit sebelum waktu dugaan kebocoran"
      : null;
  return { status: "SAH", payload, catatanKunci };
}

/**
 * Basis data dipakai untuk kueri, payload untuk tanda tangan. Bila keduanya berbeda
 * (misalnya nama diubah langsung di basis data), sertifikat tidak boleh dianggap sah.
 */
function kolomCocok(payload: PayloadSertifikat, catatan: DataSertifikat): boolean {
  return (
    catatan.kode === payload.kode &&
    catatan.kunciId === payload.kid &&
    catatan.namaPenerima === payload.penerima.nama &&
    catatan.peran === payload.peran &&
    catatan.kegiatanId === payload.kegiatan.id &&
    catatan.diterbitkanPada.toISOString() === payload.diterbitkan
  );
}
