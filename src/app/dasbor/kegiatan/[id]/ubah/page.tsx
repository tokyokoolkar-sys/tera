import type { Metadata } from "next";
import Link from "next/link";
import { FormKegiatan } from "@/components/form-kegiatan";
import { KepalaHalaman } from "@/components/kepala-halaman";
import { wajibPenerbit } from "@/lib/dal";
import { atau404 } from "@/lib/halaman";
import { ambilKegiatan, keIsoTanggal } from "@/lib/layanan/kegiatan";
import { ubahKegiatanAksi } from "../../../aksi";

export const metadata: Metadata = { title: "Ubah kegiatan" };

export default async function UbahKegiatan({ params }: PageProps<"/dasbor/kegiatan/[id]/ubah">) {
  const { id } = await params;
  const aktor = await wajibPenerbit(`/dasbor/kegiatan/${id}/ubah`);
  const k = await atau404(ambilKegiatan(aktor.id, id));
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <Link href={`/dasbor/kegiatan/${k.id}`} className="text-sm text-muted underline underline-offset-4 hover:text-ink">
        ← {k.nama}
      </Link>
      <div className="mt-4">
        <KepalaHalaman
          judul="Ubah kegiatan"
          keterangan={
            k._count.sertifikat > 0
              ? `Perubahan hanya berlaku untuk sertifikat yang terbit setelah ini. ${k._count.sertifikat} sertifikat yang sudah terbit tetap memuat data lama yang sudah ditandatangani.`
              : undefined
          }
        />
      </div>
      <div className="mt-8 bg-paper p-6 md:p-8">
        <FormKegiatan
          aksi={ubahKegiatanAksi.bind(null, k.id)}
          labelKirim="Simpan perubahan"
          nilaiAwal={{
            nama: k.nama,
            deskripsi: k.deskripsi ?? undefined,
            kategori: k.kategori,
            lokasi: k.lokasi,
            tanggalMulai: keIsoTanggal(k.tanggalMulai),
            tanggalSelesai: k.tanggalSelesai ? keIsoTanggal(k.tanggalSelesai) : undefined,
          }}
        />
      </div>
    </div>
  );
}
