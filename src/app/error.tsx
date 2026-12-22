"use client";

import { TautanTombol, Tombol } from "@/components/ui/button";

/** Kode pencocokan dari Next.js; galat Server Component di produksi hanya membawa kode ini, bukan pesannya. */
function kodeGalat(galat: unknown): string | null {
  if (typeof galat === "object" && galat !== null && "digest" in galat && typeof galat.digest === "string") {
    return galat.digest;
  }
  return null;
}

/**
 * Batas galat untuk semua halaman di bawah tata letak akar. Hanya galat tak terduga yang sampai ke sini
 * (basis data tidak terjangkau, bug); galat yang dapat diperbaiki pengguna sudah menjadi pesan formulir di
 * Server Action. Kepala dan kaki halaman tetap tampil karena berkas ini berada di dalam layout akar.
 */
export default function GalatHalaman({ error, retry }: { error: unknown; retry: () => void }) {
  const kode = kodeGalat(error);
  return (
    <div className="mx-auto max-w-2xl px-5 py-16">
      <p className="font-mono text-xs uppercase tracking-widest text-muted">Galat</p>
      <h1 className="mt-3 font-serif text-4xl">Halaman ini gagal dimuat</h1>
      <p className="mt-4 text-muted">
        Terjadi galat di server saat menyiapkan halaman. Data Anda tidak berubah. Coba muat ulang; bila galat
        berulang, sampaikan kode di bawah kepada pengelola Tera agar galatnya dapat dicari di log server.
      </p>
      {kode ? (
        <p className="mt-6 font-mono text-sm">
          Kode galat: <span className="select-all">{kode}</span>
        </p>
      ) : null}
      <div className="mt-8 flex flex-wrap gap-3">
        <Tombol type="button" onClick={() => retry()}>
          Coba lagi
        </Tombol>
        <TautanTombol href="/" varian="garis">
          Kembali ke beranda
        </TautanTombol>
      </div>
    </div>
  );
}
