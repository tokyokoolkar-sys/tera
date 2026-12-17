import type { Metadata } from "next";
import Link from "next/link";
import { FormCabutKunci, FormKonfirmasi } from "@/components/form-tindakan";
import { KeadaanKosong, KepalaHalaman } from "@/components/kepala-halaman";
import { Lencana } from "@/components/lencana";
import { Pemberitahuan } from "@/components/pemberitahuan";
import { wajibPenerbit } from "@/lib/dal";
import { formatWaktu } from "@/lib/format";
import { sidikJariKunci } from "@/lib/kripto/tanda";
import { daftarKunciPemilik } from "@/lib/layanan/kunci";
import { cabutKunciAksi, rotasiKunciAksi } from "../aksi";

export const metadata: Metadata = { title: "Kunci tanda tangan" };

export default async function HalamanKunci({ searchParams }: PageProps<"/dasbor/kunci">) {
  const aktor = await wajibPenerbit("/dasbor/kunci");
  const { pesan } = await searchParams;
  const kunci = await daftarKunciPemilik(aktor.id);

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <Link href="/dasbor" className="text-sm text-muted underline underline-offset-4 hover:text-ink">
        ← Dasbor
      </Link>
      <div className="mt-4">
        <Pemberitahuan kunci={pesan} />
        <KepalaHalaman
          label={`Penerbit · ${aktor.nama}`}
          judul="Kunci tanda tangan"
          keterangan="Setiap sertifikat ditandatangani dengan kunci Ed25519 milik Anda. Kunci privat tidak pernah ditampilkan; ia tersimpan terbungkus AES-256-GCM di server."
          aksi={
            <FormKonfirmasi
              aksi={rotasiKunciAksi}
              label="Rotasi kunci"
              varian="garis"
              labelYakin="Ya, buat kunci baru"
              labelProses="Membuat kunci…"
              peringatan="Kunci aktif akan dinonaktifkan dan kunci baru dibuat. Sertifikat lama tetap sah; sertifikat berikutnya ditandatangani kunci baru."
            />
          }
        />
      </div>

      <section aria-labelledby="cara" className="mt-8 grid gap-6 text-sm md:grid-cols-3">
        <h2 id="cara" className="sr-only">
          Siklus hidup kunci
        </h2>
        <p>
          <strong className="font-medium">Aktif</strong> — dipakai menandatangani sertifikat baru. Hanya ada satu per
          penerbit.
        </p>
        <p>
          <strong className="font-medium">Nonaktif</strong> — hasil rotasi rutin. Tidak menandatangani lagi, tetapi
          sertifikat lamanya tetap sah.
        </p>
        <p>
          <strong className="font-medium">Dicabut</strong> — diduga bocor. Sertifikat yang ditandatangani sejak waktu
          dugaan bocor menjadi TIDAK SAH; yang lebih awal tetap SAH dengan catatan.
        </p>
      </section>

      <div className="mt-10 flex flex-col gap-6">
        {kunci.length === 0 ? (
          <KeadaanKosong
            judul="Belum ada kunci"
            keterangan="Kunci pertama dibuat otomatis saat Anda menerbitkan sertifikat pertama, atau tekan Rotasi kunci."
          />
        ) : (
          kunci.map((k) => (
            <article key={k.id} aria-labelledby={`kunci-${k.id}`} className="border border-line bg-paper p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 id={`kunci-${k.id}`} className="font-mono text-base">
                  {k.id}
                </h2>
                <Lencana status={k.status} />
              </div>
              <dl className="mt-4 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <dt className="font-mono text-xs uppercase tracking-wider text-muted">Sidik jari SHA-256</dt>
                  <dd className="mt-1 font-mono text-xs break-all">{sidikJariKunci(k.kunciPublik)}</dd>
                </div>
                <div>
                  <dt className="font-mono text-xs uppercase tracking-wider text-muted">Dibuat</dt>
                  <dd className="mt-1">{formatWaktu(k.dibuatPada)}</dd>
                </div>
                <div>
                  <dt className="font-mono text-xs uppercase tracking-wider text-muted">Sertifikat ditandatangani</dt>
                  <dd className="tabular mt-1">{k._count.sertifikat}</dd>
                </div>
                {k.dinonaktifkanPada ? (
                  <div>
                    <dt className="font-mono text-xs uppercase tracking-wider text-muted">Dinonaktifkan</dt>
                    <dd className="mt-1">{formatWaktu(k.dinonaktifkanPada)}</dd>
                  </div>
                ) : null}
                {k.status === "DICABUT" ? (
                  <div className="sm:col-span-2">
                    <dt className="font-mono text-xs uppercase tracking-wider text-muted">Dicabut</dt>
                    <dd className="mt-1">
                      {k.dicabutPada ? formatWaktu(k.dicabutPada) : null}
                      {k.dicabutSejak ? ` · diduga bocor sejak ${formatWaktu(k.dicabutSejak)}` : null}
                      {k.alasanCabut ? <span className="block text-muted">{k.alasanCabut}</span> : null}
                    </dd>
                  </div>
                ) : null}
              </dl>
              {k.status !== "DICABUT" ? (
                <details className="mt-6 border-t border-line pt-4">
                  <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-clay">
                    Cabut kunci ini karena diduga bocor…
                  </summary>
                  <div className="mt-4 max-w-xl">
                    <FormCabutKunci aksi={cabutKunciAksi.bind(null, k.id)} />
                  </div>
                </details>
              ) : null}
            </article>
          ))
        )}
      </div>
    </div>
  );
}
