import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import type { SumberVerifikasi } from "@/lib/sertifikat/periksa";

// Sumber data verifikasi dari PostgreSQL. Hanya kolom yang dibutuhkan penilaian yang diambil;
// email terenkripsi tidak pernah ikut keluar dari basis data pada jalur publik ini.

// Halaman /verifikasi/[kode] membaca kunci yang sama dua kali: saat menilai tanda tangan (periksaKode) dan saat
// menampilkan sidik jari (denganSidikJari). cache() React menyatukannya menjadi satu kueri per render (Modul 14,
// dari 3 menjadi 2 kueri per permintaan). Di luar render React (Route Handler, uji integrasi) fungsi dipanggil
// langsung tanpa memo, jadi perubahan status kunci di antara dua panggilan tetap terlihat.
const cariKunci = cache(async (kid: string) =>
  db.kunciTanda.findUnique({
    where: { id: kid },
    select: { id: true, kunciPublik: true, status: true, dicabutSejak: true },
  }),
);

export const sumberVerifikasi: SumberVerifikasi = {
  cariKunci,
  async cariSertifikat(kode) {
    return db.sertifikat.findUnique({
      where: { kode },
      select: {
        kode: true,
        payload: true,
        tandaTangan: true,
        status: true,
        alasanCabut: true,
        dicabutPada: true,
        namaPenerima: true,
        peran: true,
        kegiatanId: true,
        kunciId: true,
        diterbitkanPada: true,
      },
    });
  },
};
