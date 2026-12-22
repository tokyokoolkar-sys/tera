import "server-only";
import { createHash } from "node:crypto";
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

// Batas umur bila kunci berubah di luar aplikasi (seed, psql) tanpa membatalkan tag.
const UMUR_MAKS_DETIK = 300;

// Cache data Next.js tersimpan di disk (.next/cache) dan bertahan saat server dimulai ulang. Hash URL basis data ikut
// menjadi kunci cache agar server yang diarahkan ke basis data lain tidak menyajikan registri basis data sebelumnya.
function identitasBasisData(): string {
  return createHash("sha256")
    .update(process.env.DATABASE_URL ?? "")
    .digest("hex")
    .slice(0, 16);
}

function ambilRegistri() {
  return unstable_cache(
    async () => ({ diambilPada: new Date().toISOString(), keys: (await daftarKunciPublik()).map(kunciPublikDto) }),
    ["registri-kunci-publik", identitasBasisData()],
    { tags: [TAG_REGISTRI_KUNCI], revalidate: UMUR_MAKS_DETIK },
  )();
}

/** Registri beserta waktu ia dibaca dari basis data (`diambilPada`), dari cache bila masih berlaku. */
export function registriKunciPublik() {
  return ambilRegistri();
}

/**
 * Dipanggil sesudah setiap perubahan kunci. Profil `{ expire: 0 }`: permintaan berikutnya menunggu data baru dan tidak
 * pernah menerima registri lama. Dengan `"max"` verifikator pertama sesudah pencabutan masih melihat kunci itu AKTIF.
 */
export function batalkanRegistriKunci() {
  revalidateTag(TAG_REGISTRI_KUNCI, { expire: 0 });
}

/**
 * Penerbitan dan koreksi membuat kunci baru secara diam-diam bila penerbit belum punya kunci aktif (pertama kali, atau
 * sesudah kuncinya dicabut). Bila kunci penanda belum ada di registri yang tersimpan, registri dibatalkan; bila sudah
 * ada, cache tetap dipakai.
 */
export async function pastikanKunciTerdaftar(kid: string) {
  const { keys } = await ambilRegistri();
  if (!keys.some((k) => k.kid === kid)) batalkanRegistriKunci();
}
