import type { Metadata } from "next";
import Link from "next/link";
import { FormDaftar } from "./form-daftar";

export const metadata: Metadata = { title: "Buat akun penerima" };

export default function HalamanDaftar() {
  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:grid-cols-2">
      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-muted">Akun penerima</p>
        <h1 className="mt-3 font-serif text-4xl">Simpan sertifikat Anda di satu tempat</h1>
        <p className="mt-4 max-w-md text-muted">
          Daftar dengan email yang Anda berikan kepada panitia. Setelah email terverifikasi, semua sertifikat yang
          diterbitkan untuk email itu muncul di dasbor Anda.
        </p>
        <p className="mt-4 max-w-md text-sm text-muted">
          Akun penerbit tidak dapat dibuat sendiri agar nama lembaga tidak dapat ditiru; akun penerbit dibuat oleh
          pengelola Tera.
        </p>
      </div>
      <div className="bg-paper p-6 shadow-[0_24px_60px_-34px_rgba(22,24,29,0.45)] md:p-8">
        <FormDaftar />
        <p className="mt-6 border-t border-line pt-4 text-sm text-muted">
          Sudah punya akun?{" "}
          <Link href="/masuk" className="text-ink underline underline-offset-4 hover:decoration-ember">
            Masuk
          </Link>
        </p>
      </div>
    </div>
  );
}
