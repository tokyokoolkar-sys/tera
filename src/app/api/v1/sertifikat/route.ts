import { sertifikatDto } from "@/lib/api/dto";
import { json } from "@/lib/api/masalah";
import { daftarGalat, GalatMasukan, rute } from "@/lib/api/rute";
import { daftarSertifikat } from "@/lib/layanan/sertifikat";
import { cariSertifikatSchema } from "@/lib/validasi/sertifikat";

/**
 * Penerbit: sertifikat yang ia terbitkan. Penerima: sertifikat untuk emailnya (bila terverifikasi).
 * `?cari=` menyaring nama penerima di dalam himpunan itu; saringan akses tetap berlaku.
 */
export const GET = rute("masuk", async ({ request, aktor }) => {
  const kueri = new URL(request.url).searchParams;
  const hasil = cariSertifikatSchema.safeParse({ cari: kueri.get("cari") ?? undefined });
  if (!hasil.success) {
    throw new GalatMasukan("validasi", "Periksa kembali parameter kueri.", daftarGalat(hasil.error));
  }
  const daftar = await daftarSertifikat(aktor, undefined, hasil.data.cari || undefined);
  return json({ data: daftar.map((s) => sertifikatDto(s, aktor.peran === "PENERBIT")) });
});
