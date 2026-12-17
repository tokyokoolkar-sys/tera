import { hasilVerifikasiDto } from "@/lib/api/dto";
import { json, masalah } from "@/lib/api/masalah";
import { rute } from "@/lib/api/rute";
import { sumberVerifikasi } from "@/lib/data/sumber-verifikasi";
import { dekodeSegmen } from "@/lib/navigasi";
import { periksaKode } from "@/lib/sertifikat/periksa";

/**
 * Verifikasi publik berdasarkan kode. Hasil pemeriksaan (SAH, DICABUT, TIDAK_SAH, PALSU) → 200;
 * kode tidak terdaftar → 404; format kode salah → 400.
 */
export const GET = rute<{ kode: string }>("publik", async ({ params }) => {
  const hasil = await periksaKode(sumberVerifikasi, dekodeSegmen(params.kode));
  if (hasil.status === "MASUKAN_TIDAK_SAH") return masalah("permintaan-tidak-sah", hasil.alasan);
  if (hasil.status === "TIDAK_DITEMUKAN") return masalah("tidak-ditemukan", hasil.alasan);
  return json(await hasilVerifikasiDto(hasil));
});
