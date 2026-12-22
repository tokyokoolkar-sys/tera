import type { Metadata } from "next";
import Link from "next/link";
import { HasilVerifikasi } from "@/components/hasil-verifikasi";
import { sumberVerifikasi } from "@/lib/data/sumber-verifikasi";
import { dekodeSegmen } from "@/lib/navigasi";
import { denganSidikJari } from "@/lib/data/tampil-verifikasi";
import { periksaKode } from "@/lib/sertifikat/periksa";

export const metadata: Metadata = { title: "Hasil verifikasi", robots: { index: false } };

export default async function HalamanHasil({ params }: PageProps<"/verifikasi/[kode]">) {
  const { kode } = await params;
  const hasil = await denganSidikJari(await periksaKode(sumberVerifikasi, dekodeSegmen(kode)));

  return (
    <div className="mx-auto max-w-4xl px-5 py-12">
      <p className="font-mono text-xs uppercase tracking-widest text-muted">Hasil verifikasi</p>
      <div className="mt-4">
        <HasilVerifikasi hasil={hasil} judul="h1" />
      </div>
      <p className="mt-8 text-sm text-muted">
        Hasil ini dihitung ulang setiap kali halaman dibuka.{" "}
        <Link href="/verifikasi" className="text-ink underline underline-offset-4">
          Periksa sertifikat lain
        </Link>
      </p>
    </div>
  );
}
