import { POLA_KODE_SERTIFIKAT, normalkanKode } from "@/lib/kode";
import { bacaPayload, berkasSchema } from "./payload";
import { nilaiSertifikat, type DataKunci, type DataSertifikat, type HasilVerifikasi } from "./verifikasi";

// Layanan verifikasi: membaca masukan yang belum dipercaya (kode atau berkas), mengambil data
// dari sumber (basis data), lalu menyerahkan penilaian ke nilaiSertifikat().

export interface SumberVerifikasi {
  cariKunci(kid: string): Promise<DataKunci | null>;
  cariSertifikat(kode: string): Promise<DataSertifikat | null>;
}

export type HasilPeriksa =
  | HasilVerifikasi
  | { status: "TIDAK_DITEMUKAN"; alasan: string }
  | { status: "MASUKAN_TIDAK_SAH"; alasan: string };

export async function periksaKode(sumber: SumberVerifikasi, masukan: string): Promise<HasilPeriksa> {
  const kode = normalkanKode(masukan);
  if (!POLA_KODE_SERTIFIKAT.test(kode)) {
    return { status: "MASUKAN_TIDAK_SAH", alasan: "Format kode harus TERA-XXXX-XXXX-XXXX-XXXX" };
  }
  const catatan = await sumber.cariSertifikat(kode);
  if (!catatan) {
    return { status: "TIDAK_DITEMUKAN", alasan: "Kode ini tidak terdaftar di Tera" };
  }
  // Data dari basis data tetap diperiksa ulang seperti berkas dari luar: bila baris diubah
  // tanpa tanda tangan baru, hasilnya PALSU.
  const baca = bacaPayload(catatan.payload);
  if (!baca.ok) {
    return { status: "PALSU", alasan: "Payload tersimpan rusak atau tidak kanonis" };
  }
  const kunci = await sumber.cariKunci(baca.payload.kid);
  return nilaiSertifikat({
    payloadTeks: catatan.payload,
    payload: baca.payload,
    tandaTangan: catatan.tandaTangan,
    kunci,
    catatan,
  });
}

/** Batas ukuran berkas sertifikat; berkas sah berukuran < 1 KB. */
export const UKURAN_BERKAS_MAKS = 8 * 1024;

export async function periksaBerkas(sumber: SumberVerifikasi, teks: string): Promise<HasilPeriksa> {
  if (teks.length > UKURAN_BERKAS_MAKS) {
    return { status: "MASUKAN_TIDAK_SAH", alasan: "Berkas terlalu besar untuk sertifikat Tera" };
  }
  let mentah: unknown;
  try {
    mentah = JSON.parse(teks);
  } catch {
    return { status: "MASUKAN_TIDAK_SAH", alasan: "Berkas bukan JSON yang sah" };
  }
  const berkas = berkasSchema.safeParse(mentah);
  if (!berkas.success) {
    return { status: "MASUKAN_TIDAK_SAH", alasan: "Berkas bukan sertifikat Tera (.tera.json versi 1)" };
  }
  const baca = bacaPayload(berkas.data.payload);
  if (!baca.ok) {
    return { status: "PALSU", alasan: baca.alasan };
  }
  const [kunci, catatan] = await Promise.all([
    sumber.cariKunci(baca.payload.kid),
    sumber.cariSertifikat(baca.payload.kode),
  ]);
  return nilaiSertifikat({
    payloadTeks: berkas.data.payload,
    payload: baca.payload,
    tandaTangan: berkas.data.tandaTangan,
    kunci,
    catatan,
  });
}
