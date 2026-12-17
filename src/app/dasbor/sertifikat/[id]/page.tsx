import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { PILIHAN_PERAN } from "@/components/form-sertifikat";
import {
  FormCabutSertifikat,
  FormHapus,
  FormKirimUlangNotifikasi,
  FormKoreksiSertifikat,
} from "@/components/form-tindakan";
import { KepalaHalaman } from "@/components/kepala-halaman";
import { Lencana } from "@/components/lencana";
import { Pemberitahuan } from "@/components/pemberitahuan";
import { kelasTombol } from "@/components/ui/button";
import { wajibMasuk } from "@/lib/dal";
import { LABEL_KATEGORI, LABEL_PERAN_SERTIFIKAT } from "@/lib/domain";
import { formatWaktu } from "@/lib/format";
import { atau404 } from "@/lib/halaman";
import { ambilSertifikat } from "@/lib/layanan/sertifikat";
import { cabutAksi, hapusSertifikatAksi, kirimUlangNotifikasiAksi, koreksiAksi } from "../../aksi";

const LABEL_NOTIFIKASI: Record<string, string> = {
  BELUM: "Belum dikirim",
  TERKIRIM: "Terkirim",
  GAGAL: "Gagal",
  NONAKTIF: "Layanan email belum dikonfigurasi",
};

export const metadata: Metadata = { title: "Sertifikat" };

function Baris({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-line py-3 sm:grid-cols-[11rem_1fr]">
      <dt className="font-mono text-xs uppercase tracking-wider text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export default async function DetailSertifikat({ params, searchParams }: PageProps<"/dasbor/sertifikat/[id]">) {
  const { id } = await params;
  const { pesan } = await searchParams;
  const aktor = await wajibMasuk(`/dasbor/sertifikat/${id}`);
  const s = await atau404(ambilSertifikat(aktor, id));
  const penerbit = aktor.peran === "PENERBIT";
  const kembali = penerbit ? `/dasbor/kegiatan/${s.kegiatan.id}` : "/dasbor";

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <Link href={kembali} className="text-sm text-muted underline underline-offset-4 hover:text-ink">
        ← {penerbit ? s.kegiatan.nama : "Sertifikat saya"}
      </Link>
      <div className="mt-4">
        <Pemberitahuan kunci={pesan} />
        <KepalaHalaman
          label={`${LABEL_PERAN_SERTIFIKAT[s.peran]} · ${s.kegiatan.nama}`}
          judul={s.namaPenerima}
          aksi={
            <>
              <a href={`/api/v1/sertifikat/${s.id}/berkas`} className={kelasTombol("utama")} download>
                Unduh berkas .tera.json
              </a>
              <Link href={`/verifikasi/${s.kode}`} className={kelasTombol("garis")}>
                Lihat halaman verifikasi
              </Link>
            </>
          }
        />
      </div>

      <div className="mt-10 grid gap-12 lg:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="rincian">
          <h2 id="rincian" className="sr-only">
            Rincian sertifikat
          </h2>
          <dl className="border-t border-ink/70">
            <Baris label="Status">
              <Lencana status={s.status} />
              {s.status === "DICABUT" ? (
                <span className="mt-2 block text-sm text-muted">
                  {s.dicabutPada ? `${formatWaktu(s.dicabutPada)}. ` : null}
                  {s.alasanCabut}
                </span>
              ) : null}
            </Baris>
            <Baris label="Kode">
              <span className="font-mono">{s.kode}</span>
            </Baris>
            <Baris label="Email penerima">
              {s.emailPenerima}
              <span className="block text-xs text-muted">
                Didekripsi untuk Anda; tersimpan sebagai ciphertext AES-256-GCM.
              </span>
            </Baris>
            <Baris label="Kegiatan">
              {s.kegiatan.nama}
              <span className="block text-sm text-muted">
                {LABEL_KATEGORI[s.kegiatan.kategori]} · diterbitkan oleh {s.kegiatan.penerbit.name}
              </span>
            </Baris>
            {penerbit ? (
              <Baris label="Email pemberitahuan">
                <span className={s.notifikasiStatus === "TERKIRIM" ? "text-sage" : s.notifikasiStatus === "BELUM" ? "" : "text-clay"}>
                  {LABEL_NOTIFIKASI[s.notifikasiStatus]}
                </span>
                {s.notifikasiPada ? <span className="text-sm text-muted"> · {formatWaktu(s.notifikasiPada)}</span> : null}
                {s.notifikasiGalat ? <span className="block text-sm text-muted">{s.notifikasiGalat}</span> : null}
                {s.status === "TERBIT" ? <FormKirimUlangNotifikasi aksi={kirimUlangNotifikasiAksi.bind(null, s.id)} /> : null}
              </Baris>
            ) : null}
            <Baris label="Ditandatangani">{formatWaktu(s.diterbitkanPada)}</Baris>
            <Baris label="Kunci (kid)">
              <span className="font-mono text-sm">{s.kunciId}</span>
            </Baris>
            <Baris label="Sidik jari SHA-256">
              <span className="font-mono text-xs break-all">{s.sidikJari}</span>
            </Baris>
            <Baris label="Tanda tangan">
              <span className="font-mono text-xs break-all">{s.tandaTangan}</span>
            </Baris>
          </dl>
        </section>

        {penerbit ? (
          <aside className="flex flex-col gap-10">
            {s.status === "TERBIT" ? (
              <>
                <section aria-labelledby="koreksi" className="bg-paper p-6">
                  <h2 id="koreksi" className="font-serif text-xl">
                    Koreksi data
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    Koreksi menandatangani ulang sertifikat. Berkas yang sudah diunduh sebelumnya menjadi tidak sah.
                  </p>
                  <div className="mt-4">
                    <FormKoreksiSertifikat
                      aksi={koreksiAksi.bind(null, s.id)}
                      nilaiAwal={{ namaPenerima: s.namaPenerima, peran: s.peran }}
                      pilihanPeran={PILIHAN_PERAN}
                    />
                  </div>
                </section>
                <section aria-labelledby="cabut" className="bg-paper p-6">
                  <h2 id="cabut" className="font-serif text-xl">
                    Cabut sertifikat
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    Kode tetap dapat diperiksa, tetapi hasilnya DICABUT. Pencabutan tidak dapat dibatalkan.
                  </p>
                  <div className="mt-4">
                    <FormCabutSertifikat aksi={cabutAksi.bind(null, s.id)} />
                  </div>
                </section>
              </>
            ) : null}
            <section aria-labelledby="hapus" className="border-t border-line pt-6">
              <h2 id="hapus" className="font-serif text-xl">
                Hapus sertifikat
              </h2>
              <p className="mt-1 mb-3 text-sm text-muted">
                Untuk salah terbit. Setelah dihapus, kodenya tidak lagi dikenal.
              </p>
              <FormHapus
                aksi={hapusSertifikatAksi.bind(null, s.id)}
                label="Hapus sertifikat"
                peringatan={`Sertifikat ${s.kode} untuk ${s.namaPenerima} akan dihapus permanen.`}
              />
            </section>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
