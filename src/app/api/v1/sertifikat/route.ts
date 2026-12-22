import { sertifikatDto } from "@/lib/api/dto";
import { jsonHalaman } from "@/lib/api/masalah";
import { bacaKueri, rute } from "@/lib/api/rute";
import { halamanSertifikat } from "@/lib/layanan/sertifikat";
import { halamanSchema } from "@/lib/validasi/halaman";
import { cariSertifikatSchema } from "@/lib/validasi/sertifikat";

const kueriSchema = halamanSchema.extend(cariSertifikatSchema.shape);

/**
 * Penerbit: sertifikat yang ia terbitkan. Penerima: sertifikat untuk emailnya (bila terverifikasi).
 * `?cari=` menyaring nama penerima di dalam himpunan itu; saringan akses tetap berlaku.
 * Per halaman (?batas=, ?setelah=).
 */
export const GET = rute("masuk", async ({ request, aktor }) => {
  const { cari, ...halaman } = bacaKueri(request, kueriSchema);
  const hasil = await halamanSertifikat(aktor, halaman, { cari: cari || undefined });
  const penerbit = aktor.peran === "PENERBIT";
  const data = hasil.data.map((s) => sertifikatDto(s, penerbit));
  return jsonHalaman(request, { data, berikutnya: hasil.berikutnya });
});
