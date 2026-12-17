import type { Metadata } from "next";
import Link from "next/link";
import { jalurKembaliAman } from "@/lib/navigasi";
import { FormMasuk } from "./form-masuk";

export const metadata: Metadata = { title: "Masuk" };

export default async function HalamanMasuk({ searchParams }: PageProps<"/masuk">) {
  const { kembali } = await searchParams;
  const tujuan = jalurKembaliAman(typeof kembali === "string" ? kembali : null);
  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:grid-cols-2">
      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-muted">Akun penerbit dan penerima</p>
        <h1 className="mt-3 font-serif text-4xl">Masuk ke Tera</h1>
        <p className="mt-4 max-w-md text-muted">
          Penerbit mengelola kegiatan, sertifikat, dan kunci tanda tangan. Penerima melihat dan mengunduh sertifikat
          miliknya. Pemeriksaan sertifikat tidak memerlukan akun.
        </p>
      </div>
      <div className="bg-paper p-6 shadow-[0_24px_60px_-34px_rgba(22,24,29,0.45)] md:p-8">
        <FormMasuk kembali={tujuan} />
        <p className="mt-6 border-t border-line pt-4 text-sm text-muted">
          Menerima sertifikat lewat Tera?{" "}
          <Link href="/daftar" className="text-ink underline underline-offset-4 hover:decoration-ember">
            Buat akun penerima
          </Link>
        </p>
      </div>
    </div>
  );
}
