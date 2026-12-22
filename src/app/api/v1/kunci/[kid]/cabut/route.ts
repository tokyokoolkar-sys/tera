import { kunciPublikDto } from "@/lib/api/dto";
import { json } from "@/lib/api/masalah";
import { bacaJson, rute } from "@/lib/api/rute";
import { batalkanRegistriKunci } from "@/lib/data/registri-kunci";
import { GalatLayanan } from "@/lib/layanan/galat";
import { cabutKunci } from "@/lib/layanan/kunci";
import { POLA_KID } from "@/lib/sertifikat/payload";
import { kunciCabutSchema } from "@/lib/validasi/kunci";

/**
 * Pencabutan kunci karena dugaan kompromi. `sejak` = waktu dugaan bocor: sertifikat yang
 * ditandatangani sejak waktu itu menjadi TIDAK_SAH, yang lebih awal tetap SAH dengan catatan.
 */
export const POST = rute<{ kid: string }>("penerbit", async ({ request, aktor, params }) => {
  if (!POLA_KID.test(params.kid)) throw new GalatLayanan("TIDAK_DITEMUKAN", "Kunci tidak ditemukan");
  const data = await bacaJson(request, kunciCabutSchema);
  const dicabut = await cabutKunci(aktor.id, params.kid, data);
  batalkanRegistriKunci();
  return json(kunciPublikDto(dicabut));
});
