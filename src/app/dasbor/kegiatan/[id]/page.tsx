import type { Metadata } from "next";
import Link from "next/link";
import { FormSertifikat } from "@/components/form-sertifikat";
import { FormHapus } from "@/components/form-tindakan";
import { KeadaanKosong, KepalaHalaman } from "@/components/kepala-halaman";
import { Pemberitahuan } from "@/components/pemberitahuan";
import { TabelSertifikat } from "@/components/tabel-sertifikat";
import { TautanTombol } from "@/components/ui/button";
import { wajibPenerbit } from "@/lib/dal";
import { LABEL_KATEGORI } from "@/lib/domain";
import { formatTanggalKegiatan } from "@/lib/format";
import { atau404 } from "@/lib/halaman";
import { ambilKegiatan } from "@/lib/layanan/kegiatan";
import { daftarSertifikat } from "@/lib/layanan/sertifikat";
import { hapusKegiatanAksi, terbitkanAksi } from "../../aksi";

export const metadata: Metadata = { title: "Kegiatan" };

export default async function DetailKegiatan({ params, searchParams }: PageProps<"/dasbor/kegiatan/[id]">) {
  const { id } = await params;
  const { pesan } = await searchParams;
  const aktor = await wajibPenerbit(`/dasbor/kegiatan/${id}`);
  const kegiatan = await atau404(ambilKegiatan(aktor.id, id));
  const sertifikat = await daftarSertifikat(aktor, kegiatan.id);
  const jumlah = kegiatan._count.sertifikat;

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <Link href="/dasbor" className="text-sm text-muted underline underline-offset-4 hover:text-ink">
        ← Dasbor
      </Link>
      <div className="mt-4">
        <Pemberitahuan kunci={pesan} />
        <KepalaHalaman
          label={`${LABEL_KATEGORI[kegiatan.kategori]} · ${kegiatan.lokasi}`}
          judul={kegiatan.nama}
          keterangan={formatTanggalKegiatan(kegiatan.tanggalMulai, kegiatan.tanggalSelesai)}
          aksi={
            <TautanTombol href={`/dasbor/kegiatan/${kegiatan.id}/ubah`} varian="garis">
              Ubah kegiatan
            </TautanTombol>
          }
        />
      </div>
      {kegiatan.deskripsi ? <p className="mt-6 max-w-3xl whitespace-pre-line">{kegiatan.deskripsi}</p> : null}

      {/* min-w-0: anak grid tidak boleh melebar mengikuti tabel (min-w-[36rem]); tabel menggulir di wadahnya sendiri. */}
      <div className="mt-12 grid gap-12 lg:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="sertifikat-kegiatan" className="min-w-0">
          <h2 id="sertifikat-kegiatan" className="font-serif text-2xl">
            Sertifikat <span className="tabular font-mono text-base text-muted">({jumlah})</span>
          </h2>
          <div className="mt-4">
            {sertifikat.length > 0 ? (
              <TabelSertifikat baris={sertifikat} tampilkanKegiatan={false} />
            ) : (
              <KeadaanKosong
                judul="Belum ada sertifikat"
                keterangan="Isi formulir di samping untuk menerbitkan sertifikat pertama kegiatan ini."
              />
            )}
          </div>

          <div className="mt-12 border-t border-line pt-6">
            <h2 className="font-serif text-xl">Hapus kegiatan</h2>
            {jumlah > 0 ? (
              <p className="mt-2 text-sm text-muted">
                Kegiatan ini memiliki {jumlah} sertifikat sehingga tidak dapat dihapus. Cabut atau hapus sertifikatnya
                terlebih dahulu.
              </p>
            ) : (
              <div className="mt-3">
                <FormHapus
                  aksi={hapusKegiatanAksi.bind(null, kegiatan.id)}
                  label="Hapus kegiatan"
                  peringatan={`Kegiatan “${kegiatan.nama}” akan dihapus permanen.`}
                />
              </div>
            )}
          </div>
        </section>

        <section
          aria-labelledby="terbitkan"
          className="min-w-0 self-start bg-paper p-6 shadow-[0_24px_60px_-34px_rgba(22,24,29,0.45)]"
        >
          <h2 id="terbitkan" className="font-serif text-2xl">
            Terbitkan sertifikat
          </h2>
          <p className="mt-1 text-sm text-muted">Ditandatangani dengan kunci aktif Anda (Ed25519).</p>
          <div className="mt-5">
            <FormSertifikat aksi={terbitkanAksi.bind(null, kegiatan.id)} />
          </div>
        </section>
      </div>
    </div>
  );
}
