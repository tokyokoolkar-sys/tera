import type { Metadata } from "next";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import { SiteFooter } from "@/components/site-footer";
import { LaporVitals } from "@/components/lapor-vitals";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });
// Wajah italic hanya dipakai satu kata di judul beranda (font-miring). preload: false: @font-face-nya ikut CSS
// bersama, jadi peramban mengunduh berkasnya (45 KiB) hanya di halaman yang benar-benar merender teks itu, tanpa
// <link rel="preload"> di setiap halaman dan tanpa stylesheet tambahan di beranda.
const frauncesMiring = Fraunces({
  variable: "--font-fraunces-miring",
  subsets: ["latin"],
  style: "italic",
  preload: false,
});

export const metadata: Metadata = {
  title: { default: "Tera — Sertifikat yang dapat dibuktikan", template: "%s · Tera" },
  description:
    "Terbitkan sertifikat kegiatan kampus bertanda tangan digital Ed25519, dan periksa keasliannya tanpa akun.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} ${frauncesMiring.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#isi"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-paper focus:px-4 focus:py-2"
        >
          Lewati ke isi utama
        </a>
        <SiteHeader />
        <main id="isi" tabIndex={-1} className="flex-1 focus-visible:outline-none">
          {children}
        </main>
        <SiteFooter />
        <LaporVitals />
      </body>
    </html>
  );
}
