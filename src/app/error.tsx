"use client";

import { kelasTombol, TautanTombol } from "@/components/ui/button";

// Batas galat untuk semua halaman di bawah root layout: kepala situs tetap tampil, isi halaman diganti pesan ini.
// Galat dari Server Component tiba dengan pesan generik dan error.digest di build produksi (Next.js tidak mengirim
// pesan aslinya ke peramban), jadi yang ditampilkan hanya kode rujukan untuk dicocokkan dengan log server.
// retry() mengambil ulang dan merender ulang segmen; stabil sejak Next.js 16.3.
export default function GalatHalaman({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;
  return (
    <div className="mx-auto max-w-2xl px-5 py-16" role="alert">
      <p className="font-mono text-xs uppercase tracking-widest text-muted">Galat</p>
      <h1 className="mt-2 font-serif text-3xl">Halaman ini gagal dimuat.</h1>
      <p className="mt-3 text-muted">
        Biasanya karena layanan sedang terganggu, misalnya basis data tidak terjangkau. Data Anda tidak berubah. Coba
        lagi sebentar lagi.
      </p>
      {digest ? <p className="mt-3 font-mono text-xs text-muted">Kode rujukan: {digest}</p> : null}
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={() => retry()} className={kelasTombol("utama")}>
          Coba lagi
        </button>
        <TautanTombol href="/" varian="garis">
          Ke beranda
        </TautanTombol>
      </div>
    </div>
  );
}
