import { kegiatanDto } from "@/lib/api/dto";
import { json, jsonHalaman } from "@/lib/api/masalah";
import { bacaJson, bacaKueri, rute } from "@/lib/api/rute";
import { buatKegiatan, halamanKegiatan } from "@/lib/layanan/kegiatan";
import { halamanSchema } from "@/lib/validasi/halaman";
import { kegiatanBuatSchema } from "@/lib/validasi/kegiatan";

/** Daftar kegiatan milik penerbit yang masuk, per halaman (?batas=, ?setelah=). */
export const GET = rute("penerbit", async ({ request, aktor }) => {
  const hasil = await halamanKegiatan(aktor.id, bacaKueri(request, halamanSchema));
  return jsonHalaman(request, { data: hasil.data.map(kegiatanDto), berikutnya: hasil.berikutnya });
});

/** Membuat kegiatan baru. 201 + Location. */
export const POST = rute("penerbit", async ({ request, aktor }) => {
  const data = await bacaJson(request, kegiatanBuatSchema);
  const k = await buatKegiatan(aktor.id, data);
  return json(kegiatanDto(k), { status: 201, header: { Location: `/api/v1/kegiatan/${k.id}` } });
});
