import { json } from "@/lib/api/masalah";
import { rute } from "@/lib/api/rute";
import { registriKunciPublik } from "@/lib/data/registri-kunci";

/**
 * Registri kunci publik (mirip JWKS, RFC 7517/8037) beserta status siklus hidupnya.
 * Siapa pun dapat memverifikasi tanda tangan sertifikat secara mandiri memakai daftar ini.
 * Dibaca dari cache data (tag registri-kunci) yang dibatalkan setiap kali kunci berubah; `diambilPada` adalah waktu
 * registri dibaca dari basis data.
 */
export const GET = rute("publik", async () => {
  const { keys, diambilPada } = await registriKunciPublik();
  return json({ keys, diambilPada }, { header: { "Cache-Control": "public, max-age=60" } });
});
