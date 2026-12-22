"use client";

import "./globals.css";

/**
 * Cadangan terakhir bila tata letak akar sendiri gagal dirender. Berkas ini menggantikan seluruh dokumen,
 * jadi harus memuat <html> dan <body>, dan tidak dapat memakai kepala halaman atau komponen tata letak.
 */
export default function GalatGlobal({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="id">
      <body className="bg-bone text-ink">
        <main className="mx-auto max-w-2xl px-5 py-16">
          <p className="font-mono text-xs uppercase tracking-widest">Tera</p>
          <h1 className="mt-3 font-serif text-4xl">Tera sedang tidak dapat dimuat</h1>
          <p className="mt-4">Terjadi galat di server. Data Anda tidak berubah. Coba lagi beberapa saat lagi.</p>
          <button type="button" onClick={() => retry()} className="mt-8 border border-ink px-4 py-2">
            Coba lagi
          </button>
        </main>
      </body>
    </html>
  );
}
