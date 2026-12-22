import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { masalah } from "@/lib/api/masalah";

// Dua tugas, keduanya sebelum Next.js mencocokkan rute:
// 1. URL dengan pengodean persen rusak (mis. `%ZZ`) dijawab 400. Next.js 16.5 gagal mendekode params segmen dinamis,
//    mencoba menjawab 400 dengan merender /_error milik Pages Router, dan karena berkas itu tidak ada di proyek App
//    Router hasilnya 500 polos tanpa log. URL seperti itu hanya dibuat tangan atau alat, bukan oleh tautan Tera.
// 2. Pengalihan optimistik: tanpa cookie sesi, /dasbor langsung dialihkan ke /masuk.
//    Ini BUKAN kontrol akses. Cookie bisa saja palsu atau kedaluwarsa; pemeriksaan sesungguhnya
//    ada di src/lib/dal.ts dan di setiap Route Handler, yang membaca sesi dari basis data.

function pengodeanRusak(jalur: string): boolean {
  try {
    decodeURIComponent(jalur);
    return false;
  } catch {
    return true;
  }
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pengodeanRusak(pathname)) {
    const detail = "URL memuat pengodean persen yang rusak.";
    if (pathname.startsWith("/api/")) return masalah("permintaan-tidak-sah", detail);
    return new NextResponse(`Permintaan tidak sah: ${detail}`, {
      status: 400,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  if (!pathname.startsWith("/dasbor") || getSessionCookie(request)) return NextResponse.next();
  const tujuan = new URL("/masuk", request.url);
  tujuan.searchParams.set("kembali", pathname);
  return NextResponse.redirect(tujuan);
}

export const config = {
  // Rute dengan segmen dinamis: /verifikasi/[kode], /dasbor/..., /api/v1/..., /api/auth/[...all].
  matcher: ["/dasbor/:path*", "/verifikasi/:path*", "/api/:path*"],
};
