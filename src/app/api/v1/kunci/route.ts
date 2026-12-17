import { kunciPublikDto } from "@/lib/api/dto";
import { json } from "@/lib/api/masalah";
import { rute } from "@/lib/api/rute";
import { daftarKunciPublik } from "@/lib/layanan/kunci";

/**
 * Registri kunci publik (mirip JWKS, RFC 7517/8037) beserta status siklus hidupnya.
 * Siapa pun dapat memverifikasi tanda tangan sertifikat secara mandiri memakai daftar ini.
 */
export const GET = rute("publik", async () => {
  const daftar = await daftarKunciPublik();
  return json({ keys: daftar.map(kunciPublikDto) }, { header: { "Cache-Control": "public, max-age=60" } });
});
