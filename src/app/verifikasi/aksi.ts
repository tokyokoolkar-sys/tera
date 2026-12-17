"use server";

import { sumberVerifikasi } from "@/lib/data/sumber-verifikasi";
import { denganSidikJari } from "@/lib/data/tampil-verifikasi";
import { periksaBerkas } from "@/lib/sertifikat/periksa";
import type { HasilTampil } from "@/lib/sertifikat/tampil";

export async function periksaBerkasAksi(teks: string): Promise<HasilTampil> {
  if (typeof teks !== "string") {
    return { status: "MASUKAN_TIDAK_SAH", alasan: "Berkas tidak terbaca" };
  }
  return denganSidikJari(await periksaBerkas(sumberVerifikasi, teks));
}
