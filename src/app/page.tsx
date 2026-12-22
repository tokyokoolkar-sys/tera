import { Fraunces } from "next/font/google";
import { FormVerifikasiKode } from "@/components/form-verifikasi";
import { TautanTombol } from "@/components/ui/button";

// Wajah italic Fraunces hanya dipakai di judul beranda. Dipanggil di halaman ini (bukan root layout) agar hanya
// di-preload di rute "/": rute lain tidak lagi mengunduh berkas font terbesar (45 KiB) yang tidak dipakai (Modul 14).
const frauncesMiring = Fraunces({ subsets: ["latin"], style: "italic" });

const LANGKAH = [
  {
    nomor: "01",
    judul: "Penerbit menerbitkan",
    isi: "Panitia mengisi nama dan peran penerima. Tera menyusun isi sertifikat dalam bentuk kanonis lalu menandatanganinya dengan kunci Ed25519 milik penerbit.",
    meta: "Ed25519 · RFC 8032",
  },
  {
    nomor: "02",
    judul: "Penerima menyimpan",
    isi: "Penerima mendapat kode TERA-… dan berkas .tera.json. Email penerima disimpan terenkripsi, tidak pernah ikut tercetak di sertifikat.",
    meta: "AES-256-GCM · NIST SP 800-38D",
  },
  {
    nomor: "03",
    judul: "Siapa pun memeriksa",
    isi: "HRD, panitia beasiswa, atau dosen memasukkan kode atau mengunggah berkas. Tera memeriksa tanda tangan, status kunci, dan status sertifikat.",
    meta: "Tanpa akun · tanpa instalasi",
  },
];

const KEJADIAN = [
  ["Nama pada sertifikat diedit", "Tidak terlihat", "PALSU"],
  ["Penerbit mencabut sertifikat", "Salinan lama tetap beredar", "DICABUT"],
  ["Kunci penerbit bocor", "Sertifikat palsu tampak sah", "TIDAK SAH sejak waktu kebocoran"],
  ["Orang dalam mengubah basis data", "Tidak terlihat", "PALSU"],
] as const;

export default function Beranda() {
  return (
    <>
      <section className="mx-auto grid max-w-6xl gap-12 px-5 pb-16 pt-14 md:grid-cols-[1.15fr_0.85fr] md:pt-24">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-muted">Sertifikat kegiatan kampus</p>
          <h1 className="mt-4 font-serif text-4xl leading-[1.08] md:text-6xl">
            Sertifikat yang dapat <em className={`${frauncesMiring.className} text-ember`}>dibuktikan</em>, bukan sekadar dipercaya.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted">
            Setiap sertifikat Tera ditandatangani secara digital. Siapa pun dapat memeriksa keasliannya dalam
            hitungan detik, dan perubahan satu huruf saja akan ketahuan.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <TautanTombol href="/dasbor">Terbitkan sertifikat</TautanTombol>
            <TautanTombol href="/verifikasi" varian="garis">
              Periksa berkas
            </TautanTombol>
          </div>
        </div>
        <div className="self-end bg-paper p-6 shadow-[0_24px_60px_-30px_rgba(22,24,29,0.45)] md:p-8">
          <h2 className="font-serif text-2xl">Periksa sertifikat</h2>
          <p className="mt-1 text-sm text-muted">Masukkan kode yang tertera di bagian bawah sertifikat.</p>
          <div className="mt-5">
            <FormVerifikasiKode />
          </div>
        </div>
      </section>

      <section aria-labelledby="cara-kerja" className="border-y border-line bg-paper/60">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <h2 id="cara-kerja" className="font-serif text-3xl">
            Cara kerja
          </h2>
          <ol className="mt-8 grid gap-10 md:grid-cols-3">
            {LANGKAH.map((l) => (
              <li key={l.nomor} className="border-t border-ink/70 pt-4">
                <p className="font-mono text-sm text-ember">{l.nomor}</p>
                <h3 className="mt-2 text-lg font-semibold">{l.judul}</h3>
                <p className="mt-2 text-muted">{l.isi}</p>
                <p className="mt-4 font-mono text-xs uppercase tracking-wider text-muted">{l.meta}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="dicegah" className="mx-auto max-w-6xl px-5 py-16">
        <h2 id="dicegah" className="font-serif text-3xl">
          Apa yang tertangkap
        </h2>
        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left">
            <caption className="sr-only">Perbandingan sertifikat PDF biasa dan sertifikat Tera</caption>
            <thead>
              <tr className="border-b border-ink/70 font-mono text-xs uppercase tracking-wider text-muted">
                <th scope="col" className="py-3 pr-4 font-normal">
                  Kejadian
                </th>
                <th scope="col" className="py-3 pr-4 font-normal">
                  Sertifikat PDF biasa
                </th>
                <th scope="col" className="py-3 font-normal">
                  Sertifikat Tera
                </th>
              </tr>
            </thead>
            <tbody>
              {KEJADIAN.map(([kejadian, biasa, tera]) => (
                <tr key={kejadian} className="border-b border-line">
                  <th scope="row" className="py-4 pr-4 font-medium">
                    {kejadian}
                  </th>
                  <td className="py-4 pr-4 text-muted">{biasa}</td>
                  <td className="py-4 font-mono text-sm">{tera}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
