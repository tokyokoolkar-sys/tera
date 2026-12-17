import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// Pengalihan optimistik: tanpa cookie sesi, /dasbor langsung dialihkan ke /masuk.
// Ini BUKAN kontrol akses. Cookie bisa saja palsu atau kedaluwarsa; pemeriksaan sesungguhnya
// ada di src/lib/dal.ts dan di setiap Route Handler, yang membaca sesi dari basis data.

export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  const tujuan = new URL("/masuk", request.url);
  tujuan.searchParams.set("kembali", request.nextUrl.pathname);
  return NextResponse.redirect(tujuan);
}

export const config = {
  matcher: ["/dasbor/:path*"],
};
