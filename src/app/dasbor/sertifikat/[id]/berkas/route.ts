import type { NextRequest } from "next/server";
import { aktorDariHeader } from "@/lib/dal";
import { GalatLayanan } from "@/lib/layanan/galat";
import { berkasSertifikat } from "@/lib/layanan/sertifikat";

// Unduhan berkas .tera.json bagi penerbit atau penerima sertifikat. Berkas tidak memuat email.

export async function GET(request: NextRequest, ctx: RouteContext<"/dasbor/sertifikat/[id]/berkas">) {
  const aktor = await aktorDariHeader(request.headers);
  if (!aktor) return new Response("Silakan masuk terlebih dahulu.", { status: 401 });
  const { id } = await ctx.params;
  try {
    const { kode, berkas } = await berkasSertifikat(aktor, id);
    return new Response(`${JSON.stringify(berkas, null, 2)}\n`, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        // Kode sudah tervalidasi pola TERA-XXXX-…, aman sebagai nama berkas.
        "Content-Disposition": `attachment; filename="${kode}.tera.json"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (galat) {
    if (galat instanceof GalatLayanan && galat.jenis === "TIDAK_DITEMUKAN") {
      return new Response("Sertifikat tidak ditemukan.", { status: 404 });
    }
    throw galat;
  }
}
