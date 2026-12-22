import { sertifikatDetailDto, sertifikatDto } from "@/lib/api/dto";
import { json } from "@/lib/api/masalah";
import { bacaJson, rute } from "@/lib/api/rute";
import { pastikanKunciTerdaftar } from "@/lib/data/registri-kunci";
import { ambilSertifikat, hapusSertifikat, koreksiSertifikat } from "@/lib/layanan/sertifikat";
import { sertifikatUbahSchema } from "@/lib/validasi/sertifikat";

type P = { id: string };

/** Detail sertifikat, termasuk email penerima yang didekripsi untuk pemilik yang sah. */
export const GET = rute<P>("masuk", async ({ aktor, params }) => {
  const s = await ambilSertifikat(aktor, params.id);
  return json(sertifikatDetailDto(s, aktor.peran === "PENERBIT"));
});

/** Koreksi nama/peran: ditandatangani ulang; berkas versi lama menjadi TIDAK_SAH. */
export const PATCH = rute<P>("penerbit", async ({ request, aktor, params }) => {
  const data = await bacaJson(
    request,
    sertifikatUbahSchema.refine((d) => Object.keys(d).length > 0, "Tidak ada perubahan yang dikirim"),
  );
  const s = await koreksiSertifikat(aktor, params.id, data);
  await pastikanKunciTerdaftar(s.kunciId);
  return json(sertifikatDto(s, true));
});

/** Hapus permanen (salah terbit). Untuk sertifikat yang sudah dibagikan, gunakan pencabutan. */
export const DELETE = rute<P>("penerbit", async ({ aktor, params }) => {
  await hapusSertifikat(aktor, params.id);
  return new Response(null, { status: 204 });
});
