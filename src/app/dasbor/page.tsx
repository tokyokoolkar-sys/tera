import type { Metadata } from "next";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { KeadaanKosong, KepalaHalaman } from "@/components/kepala-halaman";
import { KirimUlangVerifikasi } from "@/components/kirim-ulang-verifikasi";
import { Pemberitahuan } from "@/components/pemberitahuan";
import { TabelSertifikat } from "@/components/tabel-sertifikat";
import { TautanTombol } from "@/components/ui/button";
import { type Aktor, wajibMasuk } from "@/lib/dal";
import { LABEL_KATEGORI } from "@/lib/domain";
import { formatTanggalKegiatan } from "@/lib/format";
import { daftarKegiatan, ringkasanPenerbit } from "@/lib/layanan/kegiatan";
import { daftarSertifikat, sertifikatTerbaru } from "@/lib/layanan/sertifikat";

export const metadata: Metadata = { title: "Dasbor" };

// Streaming (Modul 14). Pemeriksaan sesi selesai SEBELUM batas <Suspense>: setelah potongan HTML pertama
// terkirim, status HTTP tidak dapat diubah lagi, jadi redirect ke /masuk harus terjadi lebih dulu agar tetap
// 307 (lihat docs/praktikum/modul-14.md). Kepala halaman hanya butuh data sesi dan langsung terkirim; angka
// ringkasan dan daftar menyusul setelah kueri selesai. Kerangka pengganti meniru tata letak aslinya agar
// konten yang datang tidak menggeser elemen yang sudah terlihat (CLS).

export default async function Dasbor({ searchParams }: PageProps<"/dasbor">) {
  const aktor = await wajibMasuk();
  const { pesan } = await searchParams;
  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <Pemberitahuan kunci={pesan} />
      {aktor.peran === "PENERBIT" ? <DasborPenerbit aktor={aktor} /> : <DasborPenerima aktor={aktor} />}
    </div>
  );
}

const LABEL_ANGKA = ["Kegiatan", "Sertifikat terbit", "Dicabut"] as const;

/** Panjang id kunci: "kt_" + 16 karakter Base32 (buatKid). Font mono + break-all: teks tak terlihat sepanjang ini
 *  di kerangka terpotong ke baris yang sama dengan id asli, jadi tinggi sel tidak berubah saat data datang. */
const PANJANG_ID_KUNCI = 19;

function DasborPenerbit({ aktor }: { aktor: Aktor }) {
  return (
    <>
      <KepalaHalaman
        label={`Penerbit · ${aktor.nama}`}
        judul="Dasbor penerbit"
        keterangan="Kelola kegiatan, terbitkan sertifikat, dan pantau statusnya."
        aksi={
          <>
            <TautanTombol href="/dasbor/kunci" varian="garis">
              Kunci tanda tangan
            </TautanTombol>
            <TautanTombol href="/dasbor/kegiatan/baru">Kegiatan baru</TautanTombol>
          </>
        }
      />
      <Suspense fallback={<KerangkaPenerbit />}>
        <IsiPenerbit aktor={aktor} />
      </Suspense>
    </>
  );
}

function GridAngka({ nilai, kunci }: { nilai: readonly [string, string, string]; kunci: ReactNode }) {
  return (
    <dl className="mt-8 grid grid-cols-2 gap-px bg-line md:grid-cols-4">
      {LABEL_ANGKA.map((label, i) => (
        <div key={label} className="bg-bone p-5">
          <dt className="font-mono text-xs uppercase tracking-wider text-muted">{label}</dt>
          <dd className="tabular mt-2 font-serif text-4xl">{nilai[i]}</dd>
        </div>
      ))}
      <div className="bg-bone p-5">
        <dt className="font-mono text-xs uppercase tracking-wider text-muted">Kunci aktif</dt>
        <dd className="mt-3 font-mono text-sm break-all">{kunci}</dd>
      </div>
    </dl>
  );
}

function KepalaBagian({ id, children }: { id: string; children: string }) {
  return (
    <h2 id={id} className="font-serif text-2xl">
      {children}
    </h2>
  );
}

function KerangkaPenerbit() {
  return (
    <div aria-busy="true">
      <p role="status" className="sr-only">
        Memuat data dasbor…
      </p>
      <div aria-hidden="true">
        <GridAngka
          nilai={["–", "–", "–"]}
          kunci={<span className="invisible">{"x".repeat(PANJANG_ID_KUNCI)}</span>}
        />
        <div className="mt-12 grid gap-12 lg:grid-cols-[1.5fr_1fr]">
          <section className="min-w-0">
            <KepalaBagian id="kerangka-sertifikat">Sertifikat terbaru</KepalaBagian>
            <div className="mt-4 h-96 border-y border-line bg-paper/50" />
          </section>
          <section className="min-w-0">
            <KepalaBagian id="kerangka-kegiatan">Kegiatan</KepalaBagian>
            <div className="mt-4 h-64 border-y border-line bg-paper/50" />
          </section>
        </div>
      </div>
    </div>
  );
}

async function IsiPenerbit({ aktor }: { aktor: Aktor }) {
  const [ringkasan, kegiatan, sertifikat] = await Promise.all([
    ringkasanPenerbit(aktor.id),
    daftarKegiatan(aktor.id),
    sertifikatTerbaru(aktor, 10),
  ]);
  return (
    <>
      <GridAngka
        nilai={[String(ringkasan.kegiatan), String(ringkasan.terbit), String(ringkasan.dicabut)]}
        kunci={
          ringkasan.kunciAktif ? (
            <Link href="/dasbor/kunci" className="underline decoration-line underline-offset-4 hover:decoration-ember">
              {ringkasan.kunciAktif}
            </Link>
          ) : (
            <span className="text-muted">Dibuat saat sertifikat pertama terbit</span>
          )
        }
      />

      {/* min-w-0: anak grid tidak boleh melebar mengikuti lebar minimum tabel; tabel menggulir di wadahnya sendiri. */}
      <div className="mt-12 grid gap-12 lg:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="daftar-sertifikat" className="min-w-0">
          <KepalaBagian id="daftar-sertifikat">Sertifikat terbaru</KepalaBagian>
          <div className="mt-4">
            {sertifikat.length > 0 ? (
              <TabelSertifikat baris={sertifikat} />
            ) : (
              <KeadaanKosong
                judul="Belum ada sertifikat"
                keterangan="Buka salah satu kegiatan untuk menerbitkan sertifikat pertama."
              />
            )}
          </div>
        </section>

        <section aria-labelledby="daftar-kegiatan" className="min-w-0">
          <KepalaBagian id="daftar-kegiatan">Kegiatan</KepalaBagian>
          {kegiatan.length > 0 ? (
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {kegiatan.map((k) => (
                <li key={k.id}>
                  <Link
                    href={`/dasbor/kegiatan/${k.id}`}
                    className="group flex flex-wrap items-baseline justify-between gap-2 py-4"
                  >
                    <span>
                      <span className="font-medium underline decoration-transparent underline-offset-4 group-hover:decoration-ember">
                        {k.nama}
                      </span>
                      <span className="block text-sm text-muted">
                        {LABEL_KATEGORI[k.kategori]} · {formatTanggalKegiatan(k.tanggalMulai, k.tanggalSelesai)}
                      </span>
                    </span>
                    <span className="tabular font-mono text-sm text-muted">{k._count.sertifikat} sertifikat</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4">
              <KeadaanKosong
                judul="Belum ada kegiatan"
                keterangan="Sertifikat selalu terikat pada satu kegiatan. Mulailah dengan membuat kegiatan."
                aksi={<TautanTombol href="/dasbor/kegiatan/baru">Buat kegiatan</TautanTombol>}
              />
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function DasborPenerima({ aktor }: { aktor: Aktor }) {
  return (
    <>
      <KepalaHalaman
        label={`Penerima · ${aktor.nama}`}
        judul="Sertifikat saya"
        keterangan={`Semua sertifikat yang diterbitkan untuk ${aktor.email}.`}
      />
      {!aktor.emailTerverifikasi ? (
        <div className="mt-8 border-l-4 border-amber bg-paper px-4 py-3 text-sm">
          <p>
            Email Anda belum terverifikasi. Sertifikat baru ditampilkan setelah Anda membuka tautan verifikasi yang
            dikirim ke {aktor.email}, agar tidak ada yang dapat melihat sertifikat orang lain hanya dengan mendaftarkan
            email mereka.
          </p>
          <KirimUlangVerifikasi email={aktor.email} />
        </div>
      ) : null}
      <div className="mt-8">
        <Suspense
          fallback={
            <div aria-busy="true">
              <p role="status" className="sr-only">
                Memuat sertifikat…
              </p>
              <div aria-hidden="true" className="h-96 border-y border-line bg-paper/50" />
            </div>
          }
        >
          <DaftarPenerima aktor={aktor} />
        </Suspense>
      </div>
    </>
  );
}

async function DaftarPenerima({ aktor }: { aktor: Aktor }) {
  const sertifikat = await daftarSertifikat(aktor);
  return sertifikat.length > 0 ? (
    <TabelSertifikat baris={sertifikat} tampilkanPenerbit />
  ) : (
    <KeadaanKosong
      judul="Belum ada sertifikat"
      keterangan="Sertifikat muncul di sini setelah penerbit menerbitkannya untuk email Anda."
    />
  );
}
