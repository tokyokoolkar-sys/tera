import { sertifikatDto } from "@/lib/api/dto";
import { json } from "@/lib/api/masalah";
import { bacaJson, rute } from "@/lib/api/rute";
import { cabutSertifikat } from "@/lib/layanan/sertifikat";
import { sertifikatCabutSchema } from "@/lib/validasi/sertifikat";

/** Mencabut sertifikat beserta alasannya. Sudah dicabut → 409. */
export const POST = rute<{ id: string }>("penerbit", async ({ request, aktor, params }) => {
  const { alasan } = await bacaJson(request, sertifikatCabutSchema);
  return json(sertifikatDto(await cabutSertifikat(aktor, params.id, alasan), true));
});
