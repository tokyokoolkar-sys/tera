import { kegiatanDto } from "@/lib/api/dto";
import { json } from "@/lib/api/masalah";
import { bacaJson, rute } from "@/lib/api/rute";
import { buatKegiatan, daftarKegiatan } from "@/lib/layanan/kegiatan";
import { kegiatanBuatSchema } from "@/lib/validasi/kegiatan";

/** Daftar kegiatan milik penerbit yang masuk. */
export const GET = rute("penerbit", async ({ aktor }) => {
  const daftar = await daftarKegiatan(aktor.id);
  return json({ data: daftar.map(kegiatanDto) });
});

/** Membuat kegiatan baru. 201 + Location. */
export const POST = rute("penerbit", async ({ request, aktor }) => {
  const data = await bacaJson(request, kegiatanBuatSchema);
  const k = await buatKegiatan(aktor.id, data);
  return json(kegiatanDto(k), { status: 201, header: { Location: `/api/v1/kegiatan/${k.id}` } });
});
