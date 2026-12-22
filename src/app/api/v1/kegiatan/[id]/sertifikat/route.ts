import { sertifikatDto } from "@/lib/api/dto";
import { json, jsonHalaman } from "@/lib/api/masalah";
import { bacaJson, bacaKueri, rute } from "@/lib/api/rute";
import { pastikanKunciTerdaftar } from "@/lib/data/registri-kunci";
import { ambilKegiatan } from "@/lib/layanan/kegiatan";
import { halamanSertifikat, terbitkanSertifikat } from "@/lib/layanan/sertifikat";
import { halamanSchema } from "@/lib/validasi/halaman";
import { sertifikatBuatSchema } from "@/lib/validasi/sertifikat";

type P = { id: string };

/** Sertifikat dalam satu kegiatan milik penerbit, per halaman (?batas=, ?setelah=). */
export const GET = rute<P>("penerbit", async ({ request, aktor, params }) => {
  const kegiatan = await ambilKegiatan(aktor.id, params.id);
  const hasil = await halamanSertifikat(aktor, bacaKueri(request, halamanSchema), { kegiatanId: kegiatan.id });
  return jsonHalaman(request, { data: hasil.data.map((s) => sertifikatDto(s, true)), berikutnya: hasil.berikutnya });
});

/**
 * Menerbitkan sertifikat: payload kanonis ditandatangani Ed25519 dengan kunci aktif penerbit,
 * email penerima disimpan terenkripsi, lalu email pemberitahuan dikirim lewat layanan eksternal.
 * Kegagalan email tidak membatalkan penerbitan; statusnya ada di `notifikasi`.
 */
export const POST = rute<P>("penerbit", async ({ request, aktor, params }) => {
  const data = await bacaJson(request, sertifikatBuatSchema);
  const s = await terbitkanSertifikat(aktor, params.id, data);
  await pastikanKunciTerdaftar(s.kunciId);
  return json(sertifikatDto(s, true), { status: 201, header: { Location: `/api/v1/sertifikat/${s.id}` } });
});
