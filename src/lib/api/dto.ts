import "server-only";
import { sumberVerifikasi } from "@/lib/data/sumber-verifikasi";
import { keIsoTanggal } from "@/lib/layanan/kegiatan";
import { sidikJariKunci } from "@/lib/kripto/tanda";
import type { HasilPeriksa } from "@/lib/sertifikat/periksa";

// Bentuk JSON yang dikembalikan API. Dipisah dari model basis data agar kolom internal
// (ciphertext email, indeks buta, kunci privat terbungkus) tidak pernah ikut terkirim.

interface KegiatanDb {
  id: string;
  nama: string;
  deskripsi: string | null;
  kategori: string;
  lokasi: string;
  tanggalMulai: Date;
  tanggalSelesai: Date | null;
  dibuatPada: Date;
  diperbaruiPada: Date;
  _count: { sertifikat: number };
}

export function kegiatanDto(k: KegiatanDb) {
  return {
    id: k.id,
    nama: k.nama,
    deskripsi: k.deskripsi,
    kategori: k.kategori,
    lokasi: k.lokasi,
    tanggalMulai: keIsoTanggal(k.tanggalMulai),
    tanggalSelesai: k.tanggalSelesai ? keIsoTanggal(k.tanggalSelesai) : null,
    jumlahSertifikat: k._count.sertifikat,
    dibuatPada: k.dibuatPada.toISOString(),
    diperbaruiPada: k.diperbaruiPada.toISOString(),
  };
}

interface SertifikatDb {
  id: string;
  kode: string;
  namaPenerima: string;
  peran: string;
  status: string;
  alasanCabut: string | null;
  dicabutPada: Date | null;
  diterbitkanPada: Date;
  sidikJari: string;
  kunciId: string;
  notifikasiStatus: string;
  notifikasiPada: Date | null;
  notifikasiGalat: string | null;
  kegiatan: { id: string; nama: string; kategori: string; penerbit: { name: string } };
}

export function sertifikatDto(s: SertifikatDb, untukPenerbit: boolean) {
  return {
    id: s.id,
    kode: s.kode,
    namaPenerima: s.namaPenerima,
    peran: s.peran,
    status: s.status,
    alasanCabut: s.alasanCabut,
    dicabutPada: s.dicabutPada?.toISOString() ?? null,
    diterbitkanPada: s.diterbitkanPada.toISOString(),
    sidikJari: s.sidikJari,
    kid: s.kunciId,
    kegiatan: { id: s.kegiatan.id, nama: s.kegiatan.nama, kategori: s.kegiatan.kategori, penerbit: s.kegiatan.penerbit.name },
    // Status pengiriman email hanya relevan bagi penerbit.
    ...(untukPenerbit
      ? {
          notifikasi: {
            status: s.notifikasiStatus,
            pada: s.notifikasiPada?.toISOString() ?? null,
            galat: s.notifikasiGalat,
          },
        }
      : {}),
  };
}

export function sertifikatDetailDto(
  s: SertifikatDb & { emailPenerima: string; payload: string; tandaTangan: string },
  untukPenerbit: boolean,
) {
  return { ...sertifikatDto(s, untukPenerbit), emailPenerima: s.emailPenerima, payload: s.payload, tandaTangan: s.tandaTangan };
}

interface KunciDb {
  id: string;
  kunciPublik: string;
  status: string;
  dibuatPada: Date;
  dicabutSejak: Date | null;
}

/** Bentuk JWK (RFC 8037: kty OKP, crv Ed25519) ditambah metadata siklus hidup Tera. */
export function kunciPublikDto(k: KunciDb & { pemilik?: { id: string; name: string } }) {
  return {
    kty: "OKP",
    crv: "Ed25519",
    x: k.kunciPublik,
    kid: k.id,
    use: "sig",
    alg: "EdDSA",
    status: k.status,
    sidikJari: sidikJariKunci(k.kunciPublik),
    dibuatPada: k.dibuatPada.toISOString(),
    dicabutSejak: k.dicabutSejak?.toISOString() ?? null,
    ...(k.pemilik ? { penerbit: { id: k.pemilik.id, nama: k.pemilik.name } } : {}),
  };
}

/** Hasil verifikasi untuk API: status, alasan, isi bertanda tangan, dan sidik jari kunci. */
export async function hasilVerifikasiDto(hasil: Exclude<HasilPeriksa, { status: "TIDAK_DITEMUKAN" | "MASUKAN_TIDAK_SAH" }>) {
  if (hasil.status === "PALSU") return { status: hasil.status, alasan: hasil.alasan };
  const kunci = await sumberVerifikasi.cariKunci(hasil.payload.kid);
  return {
    status: hasil.status,
    alasan: "alasan" in hasil ? hasil.alasan : null,
    catatanKunci: hasil.status === "SAH" ? hasil.catatanKunci : null,
    dicabutPada: hasil.status === "DICABUT" ? hasil.dicabutPada : null,
    sertifikat: hasil.payload,
    kunci: kunci ? { kid: kunci.id, status: kunci.status, sidikJari: sidikJariKunci(kunci.kunciPublik) } : null,
  };
}
