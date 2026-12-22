import type { Metadata } from "next";
import { TautanTombol } from "@/components/ui/button";

export const metadata: Metadata = { title: "Halaman tidak ditemukan" };

// Untuk URL yang tidak cocok dengan rute mana pun dan untuk notFound() di halaman (objek milik akun lain, id yang
// formatnya salah). Pesannya sengaja sama untuk "tidak ada" dan "bukan milik Anda", agar keberadaan data milik orang
// lain tidak dapat ditebak dari halamannya (sama dengan API yang menjawab 404 untuk keduanya).
export default function TidakDitemukan() {
  return (
    <div className="mx-auto max-w-2xl px-5 py-16">
      <p className="font-mono text-xs uppercase tracking-widest text-muted">404</p>
      <h1 className="mt-2 font-serif text-3xl">Halaman tidak ditemukan.</h1>
      <p className="mt-3 text-muted">
        Alamatnya mungkin salah ketik, atau datanya tidak ada atau tidak dapat dibuka dengan akun ini. Untuk memeriksa
        sertifikat, gunakan kode yang tercetak di sertifikat.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <TautanTombol href="/verifikasi">Periksa sertifikat</TautanTombol>
        <TautanTombol href="/" varian="garis">
          Ke beranda
        </TautanTombol>
      </div>
    </div>
  );
}
