import { sertifikatDto } from "@/lib/api/dto";
import { json } from "@/lib/api/masalah";
import { bacaJson, rute } from "@/lib/api/rute";
import { ambilKegiatan } from "@/lib/layanan/kegiatan";
import { daftarSertifikat, terbitkanSertifikat } from "@/lib/layanan/sertifikat";
import { sertifikatBuatSchema } from "@/lib/validasi/sertifikat";

type P = { id: string };

/** Sertifikat dalam satu kegiatan milik penerbit. */
export const GET = rute<P>("penerbit", async ({ aktor, params }) => {
  const kegiatan = await ambilKegiatan(aktor.id, params.id);
  const daftar = await daftarSertifikat(aktor, kegiatan.id);
  return json({ data: daftar.map((s) => sertifikatDto(s, true)) });
});

/**
 * Menerbitkan sertifikat: payload kanonis ditandatangani Ed25519 dengan kunci aktif penerbit,
 * email penerima disimpan terenkripsi, lalu email pemberitahuan dikirim lewat layanan eksternal.
 * Kegagalan email tidak membatalkan penerbitan; statusnya ada di `notifikasi`.
 */
export const POST = rute<P>("penerbit", async ({ request, aktor, params }) => {
  const data = await bacaJson(request, sertifikatBuatSchema);
  const s = await terbitkanSertifikat(aktor, params.id, data);
  return json(sertifikatDto(s, true), { status: 201, header: { Location: `/api/v1/sertifikat/${s.id}` } });
});
