import { GalatLayanan } from "./galat";

// Paginasi kursor (keyset) untuk daftar API. Kursor adalah id baris terakhir halaman sebelumnya; Prisma memakai
// nilai kolom urutan baris itu sebagai batas, jadi baris yang ditambah atau dihapus di halaman sebelumnya tidak
// membuat baris lain terlewat atau terulang, tidak seperti OFFSET.

export interface Halaman {
  batas: number;
  setelah?: string;
}

export interface HasilHalaman<T> {
  data: T[];
  berikutnya: string | null;
}

/** Argumen findMany: satu baris lebih dari batas, untuk mengetahui apakah masih ada halaman berikutnya. */
export function argumenHalaman(halaman: Halaman) {
  return { take: halaman.batas + 1, ...(halaman.setelah ? { cursor: { id: halaman.setelah }, skip: 1 } : {}) };
}

export function potongHalaman<T extends { id: string }>(baris: T[], batas: number): HasilHalaman<T> {
  if (baris.length <= batas) return { data: baris, berikutnya: null };
  const data = baris.slice(0, batas);
  return { data, berikutnya: data[data.length - 1].id };
}

/**
 * Kursor yang tidak ada di himpunan yang sedang dibaca (dihapus, milik akun lain, atau dari pencarian lain).
 * Tanpa pemeriksaan ini Prisma diam-diam mengembalikan halaman kosong, yang terlihat seperti "data habis".
 */
export function kursorTidakDikenal(): GalatLayanan {
  return new GalatLayanan("VALIDASI", "Kursor halaman tidak dikenal", {
    setelah: "Kursor tidak dikenal untuk daftar ini; mulai lagi dari halaman pertama tanpa parameter setelah",
  });
}
