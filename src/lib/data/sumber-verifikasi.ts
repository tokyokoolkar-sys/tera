import "server-only";
import { db } from "@/lib/db";
import type { SumberVerifikasi } from "@/lib/sertifikat/periksa";

// Sumber data verifikasi dari PostgreSQL. Hanya kolom yang dibutuhkan penilaian yang diambil;
// email terenkripsi tidak pernah ikut keluar dari basis data pada jalur publik ini.
export const sumberVerifikasi: SumberVerifikasi = {
  async cariKunci(kid) {
    return db.kunciTanda.findUnique({
      where: { id: kid },
      select: { id: true, kunciPublik: true, status: true, dicabutSejak: true },
    });
  },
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
