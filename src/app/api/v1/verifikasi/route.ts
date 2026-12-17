import { hasilVerifikasiDto } from "@/lib/api/dto";
import { json, masalah } from "@/lib/api/masalah";
import { bacaTeks, GalatMasukan, rute } from "@/lib/api/rute";
import { sumberVerifikasi } from "@/lib/data/sumber-verifikasi";
import { periksaBerkas, UKURAN_BERKAS_MAKS } from "@/lib/sertifikat/periksa";

/** Verifikasi publik atas isi berkas .tera.json yang dikirim sebagai body application/json. */
export const POST = rute("publik", async ({ request }) => {
  if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) {
    throw new GalatMasukan("media-tidak-didukung", "Kirim isi berkas .tera.json sebagai application/json.");
  }
  const hasil = await periksaBerkas(sumberVerifikasi, await bacaTeks(request, UKURAN_BERKAS_MAKS));
  if (hasil.status === "MASUKAN_TIDAK_SAH") return masalah("permintaan-tidak-sah", hasil.alasan);
  if (hasil.status === "TIDAK_DITEMUKAN") return masalah("tidak-ditemukan", hasil.alasan);
  return json(await hasilVerifikasiDto(hasil));
});
