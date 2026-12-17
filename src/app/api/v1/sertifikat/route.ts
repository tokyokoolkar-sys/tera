import { sertifikatDto } from "@/lib/api/dto";
import { json } from "@/lib/api/masalah";
import { rute } from "@/lib/api/rute";
import { daftarSertifikat } from "@/lib/layanan/sertifikat";

/** Penerbit: sertifikat yang ia terbitkan. Penerima: sertifikat untuk emailnya (bila terverifikasi). */
export const GET = rute("masuk", async ({ aktor }) => {
  const daftar = await daftarSertifikat(aktor);
  return json({ data: daftar.map((s) => sertifikatDto(s, aktor.peran === "PENERBIT")) });
});
