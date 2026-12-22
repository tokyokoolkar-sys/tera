import "server-only";
import { randomUUID } from "node:crypto";
import { revalidateTag, unstable_cache } from "next/cache";
import { kunciPublikDto } from "@/lib/api/dto";
import { daftarKunciPublik } from "@/lib/layanan/kunci";

// Registri kunci publik adalah data bersama: isinya sama untuk setiap pemanggil, dibaca setiap kali verifikator luar
// memeriksa tanda tangan, dan berubah hanya saat kunci dibuat, dirotasi, atau dicabut. Data per pengguna (dasbor,
// daftar kunci milik penerbit) dan keputusan verifikasi sengaja tidak di-cache.
//
// Cache Components tidak aktif (docs/praktikum/modul-04.md), jadi cache memakai unstable_cache dengan tag.
// revalidateTag melempar di luar permintaan Next.js, sehingga pembatalan dipanggil di Route Handler dan Server
// Action, bukan di src/lib/layanan yang juga dipakai seed dan uji.

export const TAG_REGISTRI_KUNCI = "registri-kunci";

// Batas umur bila kunci berubah di luar aplikasi (seed, psql) tanpa membatalkan tag. Sesudah batas ini Next.js masih
// menyajikan nilai lama sekali sambil memperbarui di latar (stale-while-revalidate).
const UMUR_MAKS_DETIK = 300;

// Entri cache tersimpan di .next/cache dan bertahan saat server dimulai ulang, tetapi catatan pembatalan tag hanya ada
// di memori proses (node_modules/next/dist/server/lib/incremental-cache/tags-manifest.external.js). Tanpa identitas
// proses di kunci cache, kunci yang dicabut tepat sebelum restart tampil AKTIF lagi sesudahnya (modul-09.md §2).
// Disimpan di globalThis agar semua bundel dalam satu proses memakai identitas yang sama.
const IDENTITAS_PROSES = Symbol.for("tera.identitasProses");

function identitasProses(): string {
  const global = globalThis as Record<symbol, string | undefined>;
  return (global[IDENTITAS_PROSES] ??= randomUUID());
}

async function muatRegistri() {
  return { diambilPada: new Date().toISOString(), keys: (await daftarKunciPublik()).map(kunciPublikDto) };
}

// unstable_cache memakai teks fungsi (toString) sebagai bagian kunci cache. Hasil minify fungsi yang sama berbeda
// antara bundel Route Handler dan bundel Server Action, sehingga keduanya membaca entri yang berbeda. Teks fungsi hasil
// bind selalu "function () { [native code] }", jadi kunci cache hanya ditentukan keyParts di bawah.
const muatRegistriTanpaTeks = muatRegistri.bind(null);

function ambilRegistri() {
  return unstable_cache(muatRegistriTanpaTeks, ["registri-kunci-publik", identitasProses()], {
    tags: [TAG_REGISTRI_KUNCI],
    revalidate: UMUR_MAKS_DETIK,
  })();
}

/** Registri beserta waktu ia dibaca dari basis data (`diambilPada`), dari cache bila masih berlaku. */
export function registriKunciPublik() {
  return ambilRegistri();
}

/**
 * Dipanggil sesudah setiap perubahan kunci. Profil `{ expire: 0 }`: permintaan berikutnya menunggu data baru, bukan
 * registri lama. Dengan `"max"` verifikator pertama sesudah pencabutan masih melihat kunci itu AKTIF. Pembacaan yang sudah
 * berjalan saat perubahan terjadi masih dapat menyimpan registri lama (docs/praktikum/modul-09.md §2.4).
 */
export function batalkanRegistriKunci() {
  revalidateTag(TAG_REGISTRI_KUNCI, { expire: 0 });
}

/**
 * Penerbitan dan koreksi membuat kunci baru secara diam-diam bila penerbit belum punya kunci aktif (pertama kali, atau
 * sesudah kuncinya dicabut). Bila kunci penanda belum ada di registri yang tersimpan, registri dibatalkan; bila sudah
 * ada, cache tetap dipakai. Ini juga menutup kunci yang dibuat oleh penerbitan yang kemudian gagal.
 */
export async function pastikanKunciTerdaftar(kid: string) {
  const { keys } = await ambilRegistri();
  if (!keys.some((k) => k.kid === kid)) batalkanRegistriKunci();
}
