import { sertifikatDto } from "@/lib/api/dto";
import { json, masalah } from "@/lib/api/masalah";
import { rute } from "@/lib/api/rute";
import { kirimUlangNotifikasi } from "@/lib/layanan/sertifikat";

/**
 * Kirim ulang email pemberitahuan lewat layanan eksternal.
 * Berhasil → 200; layanan gagal → 502 Problem Details (status tersimpan di sertifikat).
 */
export const POST = rute<{ id: string }>("penerbit", async ({ aktor, params }) => {
  const s = await kirimUlangNotifikasi(aktor, params.id);
  if (s.notifikasiStatus === "TERKIRIM") return json(sertifikatDto(s, true));
  return masalah("layanan-eksternal", s.notifikasiGalat ?? "Email pemberitahuan gagal dikirim.");
});
