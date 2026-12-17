import type { Metadata } from "next";
import Link from "next/link";
import { FormKegiatan } from "@/components/form-kegiatan";
import { KepalaHalaman } from "@/components/kepala-halaman";
import { wajibPenerbit } from "@/lib/dal";
import { buatKegiatanAksi } from "../../aksi";

export const metadata: Metadata = { title: "Kegiatan baru" };

export default async function KegiatanBaru() {
  await wajibPenerbit("/dasbor/kegiatan/baru");
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <Link href="/dasbor" className="text-sm text-muted underline underline-offset-4 hover:text-ink">
        ← Dasbor
      </Link>
      <div className="mt-4">
        <KepalaHalaman
          judul="Kegiatan baru"
          keterangan="Nama, kategori, dan tanggal kegiatan ikut tercetak dan ditandatangani di setiap sertifikat."
        />
      </div>
      <div className="mt-8 bg-paper p-6 md:p-8">
        <FormKegiatan aksi={buatKegiatanAksi} labelKirim="Simpan kegiatan" />
      </div>
    </div>
  );
}
