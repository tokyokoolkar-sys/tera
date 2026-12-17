import { kegiatanDto } from "@/lib/api/dto";
import { json } from "@/lib/api/masalah";
import { bacaJson, rute } from "@/lib/api/rute";
import { ambilKegiatan, hapusKegiatan, ubahKegiatan } from "@/lib/layanan/kegiatan";
import { kegiatanUbahSchema } from "@/lib/validasi/kegiatan";

type P = { id: string };

/** Kegiatan milik penerbit; milik penerbit lain → 404 (tidak membocorkan keberadaannya). */
export const GET = rute<P>("penerbit", async ({ aktor, params }) => {
  return json(kegiatanDto(await ambilKegiatan(aktor.id, params.id)));
});

/** Ubah sebagian. Sertifikat yang sudah terbit tidak berubah (isinya sudah ditandatangani). */
export const PATCH = rute<P>("penerbit", async ({ request, aktor, params }) => {
  const data = await bacaJson(request, kegiatanUbahSchema);
  return json(kegiatanDto(await ubahKegiatan(aktor.id, params.id, data)));
});

/** Hapus kegiatan tanpa sertifikat. Masih ada sertifikat → 409. */
export const DELETE = rute<P>("penerbit", async ({ aktor, params }) => {
  await hapusKegiatan(aktor.id, params.id);
  return new Response(null, { status: 204 });
});
