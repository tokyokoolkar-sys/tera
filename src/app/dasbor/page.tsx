import type { Metadata } from "next";
import Link from "next/link";
import { FormSertifikat } from "@/components/form-sertifikat";
import { KepalaHalaman } from "@/components/kepala-halaman";
import { Lencana } from "@/components/lencana";
import { kegiatanContoh, sertifikatContoh } from "@/lib/contoh";
import { LABEL_KATEGORI, LABEL_PERAN_SERTIFIKAT, type PeranSertifikat } from "@/lib/domain";

export const metadata: Metadata = { title: "Dasbor penerbit" };

// Data tiruan v0.1 ditandatangani dengan kunci yang dibangkitkan saat server berjalan,
// jadi halaman harus dirender pada proses yang sama dengan halaman verifikasi.
export const dynamic = "force-dynamic";

export default function Dasbor() {
  const terbit = sertifikatContoh.filter((s) => s.status === "TERBIT").length;
  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <KepalaHalaman
        label="Penerbit · Andi Pratama (data tiruan v0.1)"
        judul="Dasbor penerbit"
        keterangan="Kelola kegiatan dan sertifikat yang Anda terbitkan."
      />

      <dl className="mt-8 grid grid-cols-2 gap-px bg-line md:grid-cols-4">
        {[
          ["Kegiatan", kegiatanContoh.length],
          ["Sertifikat terbit", terbit],
          ["Dicabut", sertifikatContoh.length - terbit],
          ["Kunci aktif", 1],
        ].map(([label, nilai]) => (
          <div key={label} className="bg-bone p-5">
            <dt className="font-mono text-xs uppercase tracking-wider text-muted">{label}</dt>
            <dd className="tabular mt-2 font-serif text-4xl">{nilai}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-12 grid gap-12 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="daftar-sertifikat">
          <h2 id="daftar-sertifikat" className="font-serif text-2xl">
            Sertifikat terbaru
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead>
                <tr className="border-b border-ink/70 font-mono text-xs uppercase tracking-wider text-muted">
                  <th scope="col" className="py-3 pr-3 font-normal">Penerima</th>
                  <th scope="col" className="py-3 pr-3 font-normal">Kegiatan</th>
                  <th scope="col" className="py-3 pr-3 font-normal">Kode</th>
                  <th scope="col" className="py-3 font-normal">Status</th>
                </tr>
              </thead>
              <tbody>
                {sertifikatContoh.map((s) => (
                  <tr key={s.kode} className="border-b border-line">
                    <th scope="row" className="py-3 pr-3 font-medium">
                      {s.namaPenerima}
                      <span className="block text-xs font-normal text-muted">
                        {LABEL_PERAN_SERTIFIKAT[s.peran as PeranSertifikat]}
                      </span>
                    </th>
                    <td className="py-3 pr-3">{kegiatanContoh.find((k) => k.id === s.kegiatanId)?.nama}</td>
                    <td className="py-3 pr-3">
                      <Link href={`/verifikasi/${s.kode}`} className="font-mono text-xs underline underline-offset-4">
                        {s.kode}
                      </Link>
                    </td>
                    <td className="py-3">
                      <Lencana status={s.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="mt-12 font-serif text-2xl">Kegiatan</h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {kegiatanContoh.map((k) => (
              <li key={k.id} className="flex flex-wrap items-baseline justify-between gap-2 py-4">
                <div>
                  <p className="font-medium">{k.nama}</p>
                  <p className="text-sm text-muted">
                    {LABEL_KATEGORI[k.kategori]} · {k.lokasi}
                  </p>
                </div>
                <p className="tabular font-mono text-sm text-muted">{k.jumlahSertifikat} sertifikat</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="terbitkan" className="self-start bg-paper p-6 shadow-[0_24px_60px_-34px_rgba(22,24,29,0.45)]">
          <h2 id="terbitkan" className="font-serif text-2xl">
            Terbitkan sertifikat
          </h2>
          <p className="mt-1 text-sm text-muted">Kegiatan: {kegiatanContoh[0].nama}</p>
          <div className="mt-5">
            <FormSertifikat />
          </div>
        </section>
      </div>
    </div>
  );
}
