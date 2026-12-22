import { db } from "@/lib/db";

// Pemeriksaan kesehatan untuk container dan platform deploy: proses hidup dan basis data terjangkau.
export const dynamic = "force-dynamic";

// Batas tunggu basis data. Tanpa batas, pemeriksaan ini menggantung bila host basis data hilang dari jaringan
// (teramati di job container CI: probe HEALTHCHECK habis waktu, kode keluar -1), padahal HEALTHCHECK dan
// platform deploy butuh jawaban 503 yang cepat. Lebih pendek dari --timeout=3s di Dockerfile.
const BATAS_TUNGGU_MS = 2000;

async function basisDataTerjangkau(): Promise<boolean> {
  let penghitung: ReturnType<typeof setTimeout> | undefined;
  const habisWaktu = new Promise<false>((selesai) => {
    penghitung = setTimeout(() => selesai(false), BATAS_TUNGGU_MS);
  });
  try {
    return await Promise.race([db.$queryRaw`SELECT 1`.then(() => true), habisWaktu]);
  } catch {
    return false;
  } finally {
    clearTimeout(penghitung);
  }
}

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  if (await basisDataTerjangkau()) return Response.json({ status: "ok", basisData: "ok" }, { headers });
  return Response.json({ status: "galat", basisData: "tidak-terjangkau" }, { status: 503, headers });
}
