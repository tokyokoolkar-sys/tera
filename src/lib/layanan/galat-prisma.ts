import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { tidakDitemukan } from "./galat";

// Galat Prisma yang punya arti di domain Tera (Modul 6). Layanan memeriksa kepemilikan dengan findFirst lebih dulu,
// tetapi baris masih dapat berubah di antara pemeriksaan itu dan penulisannya (tab lain, permintaan bersamaan).
// Basis data adalah penjaga terakhir; kodenya diterjemahkan di sini agar pengguna mendapat 404/409, bukan 500.
// - P2025: baris yang akan diubah atau dihapus sudah tidak ada.
// - P2003: foreign key menolak (ON DELETE RESTRICT), misalnya kegiatan yang masih punya sertifikat.
// - P2002: constraint unik menolak, misalnya indeks "satu kunci AKTIF per penerbit".
// Berkas terpisah dari galat.ts agar galat.ts tetap bebas dari klien Prisma.

export function kodeGalatPrisma(galat: unknown): string | null {
  return galat instanceof Prisma.PrismaClientKnownRequestError
    ? galat.code
    : null;
}

/** Untuk .catch() pada update/delete satu baris: baris yang hilang di tengah jalan menjadi TIDAK_DITEMUKAN. */
export function hilangJadiTidakDitemukan(objek: string) {
  return (galat: unknown): never => {
    if (kodeGalatPrisma(galat) === "P2025") throw tidakDitemukan(objek);
    throw galat;
  };
}
