import { db } from "@/lib/db";

// Pemeriksaan kesehatan untuk container dan platform deploy: proses hidup dan basis data terjangkau.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", basisData: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ status: "galat", basisData: "tidak-terjangkau" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
