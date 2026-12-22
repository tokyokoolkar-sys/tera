import { kunciPublikDto } from "@/lib/api/dto";
import { json } from "@/lib/api/masalah";
import { rute } from "@/lib/api/rute";
import { batalkanRegistriKunci } from "@/lib/data/registri-kunci";
import { rotasiKunci } from "@/lib/layanan/kunci";

/** Rotasi: kunci aktif menjadi NONAKTIF (tetap memverifikasi sertifikat lama), kunci baru dibuat. */
export const POST = rute("penerbit", async ({ aktor }) => {
  const baru = await rotasiKunci(aktor.id);
  batalkanRegistriKunci();
  return json(kunciPublikDto(baru), { status: 201 });
});
