"use server";

import { sumberVerifikasi } from "@/lib/data/sumber-verifikasi";
import { periksaBerkas, type HasilPeriksa } from "@/lib/sertifikat/periksa";

export async function periksaBerkasAksi(teks: string): Promise<HasilPeriksa> {
  if (typeof teks !== "string") {
    return { status: "MASUKAN_TIDAK_SAH", alasan: "Berkas tidak terbaca" };
  }
  return periksaBerkas(sumberVerifikasi, teks);
}
