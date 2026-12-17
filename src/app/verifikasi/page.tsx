import type { Metadata } from "next";
import { FormBerkas } from "@/components/form-berkas";
import { FormVerifikasiKode } from "@/components/form-verifikasi";
import { KepalaHalaman } from "@/components/kepala-halaman";
import { periksaBerkasAksi } from "./aksi";

export const metadata: Metadata = { title: "Verifikasi sertifikat" };

export default function HalamanVerifikasi() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <KepalaHalaman
        label="Untuk pemeriksa"
        judul="Verifikasi sertifikat"
        keterangan="Periksa dengan kode yang tercetak di sertifikat, atau unggah berkas .tera.json yang dibagikan penerima. Tidak perlu akun."
      />
      <div className="mt-10 grid gap-12 md:grid-cols-2">
        <section aria-labelledby="dengan-kode">
          <h2 id="dengan-kode" className="font-serif text-2xl">
            Dengan kode
          </h2>
          <p className="mt-1 text-sm text-muted">Hasil diambil dari daftar sertifikat yang tercatat di Tera.</p>
          <div className="mt-5">
            <FormVerifikasiKode />
          </div>
        </section>
        <section aria-labelledby="dengan-berkas">
          <h2 id="dengan-berkas" className="font-serif text-2xl">
            Dengan berkas
          </h2>
          <p className="mt-1 text-sm text-muted">
            Tanda tangan di dalam berkas diperiksa dengan kunci publik penerbit, lalu dicocokkan dengan catatan Tera.
          </p>
          <div className="mt-5">
            <FormBerkas periksa={periksaBerkasAksi} />
          </div>
        </section>
      </div>
    </div>
  );
}
