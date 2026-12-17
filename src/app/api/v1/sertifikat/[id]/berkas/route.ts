import { rute } from "@/lib/api/rute";
import { berkasSertifikat } from "@/lib/layanan/sertifikat";

/** Berkas .tera.json (payload + tanda tangan, tanpa email) untuk penerbit atau penerima pemilik. */
export const GET = rute<{ id: string }>("masuk", async ({ aktor, params }) => {
  const { kode, berkas } = await berkasSertifikat(aktor, params.id);
  return new Response(`${JSON.stringify(berkas, null, 2)}\n`, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      // Kode sudah tervalidasi pola TERA-XXXX-…, aman sebagai nama berkas.
      "Content-Disposition": `attachment; filename="${kode}.tera.json"`,
      "Cache-Control": "private, no-store",
    },
  });
});
