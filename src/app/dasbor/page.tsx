import type { Metadata } from "next";
import Link from "next/link";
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

async function DasborPenerbit({ aktor }: { aktor: Aktor }) {
  const [ringkasan, kegiatan, sertifikat] = await Promise.all([
    ringkasanPenerbit(aktor.id),
    daftarKegiatan(aktor.id),
    sertifikatTerbaru(aktor, 10),
  ]);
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

      <dl className="mt-8 grid grid-cols-2 gap-px bg-line md:grid-cols-4">
        {(
          [
            ["Kegiatan", ringkasan.kegiatan],
            ["Sertifikat terbit", ringkasan.terbit],
            ["Dicabut", ringkasan.dicabut],
          ] as const
        ).map(([label, nilai]) => (
          <div key={label} className="bg-bone p-5">
            <dt className="font-mono text-xs uppercase tracking-wider text-muted">{label}</dt>
            <dd className="tabular mt-2 font-serif text-4xl">{nilai}</dd>
          </div>
        ))}
        <div className="bg-bone p-5">
          <dt className="font-mono text-xs uppercase tracking-wider text-muted">Kunci aktif</dt>
          <dd className="mt-3 font-mono text-sm break-all">
            {ringkasan.kunciAktif ? (
              <Link href="/dasbor/kunci" className="underline decoration-line underline-offset-4 hover:decoration-ember">
                {ringkasan.kunciAktif}
              </Link>
            ) : (
              <span className="text-muted">Dibuat saat sertifikat pertama terbit</span>
            )}
          </dd>
        </div>
      </dl>

      {/* min-w-0: anak grid tidak boleh melebar mengikuti lebar minimum tabel; tabel menggulir di wadahnya sendiri. */}
      <div className="mt-12 grid gap-12 lg:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="daftar-sertifikat" className="min-w-0">
          <h2 id="daftar-sertifikat" className="font-serif text-2xl">
            Sertifikat terbaru
          </h2>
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
          <h2 id="daftar-kegiatan" className="font-serif text-2xl">
            Kegiatan
          </h2>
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

async function DasborPenerima({ aktor }: { aktor: Aktor }) {
  const sertifikat = await daftarSertifikat(aktor);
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
        {sertifikat.length > 0 ? (
          <TabelSertifikat baris={sertifikat} tampilkanPenerbit />
        ) : (
          <KeadaanKosong
            judul="Belum ada sertifikat"
            keterangan="Sertifikat muncul di sini setelah penerbit menerbitkannya untuk email Anda."
          />
        )}
      </div>
    </>
  );
}
