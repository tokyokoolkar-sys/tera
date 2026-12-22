import { useSyncExternalStore } from "react";

// Status sesi untuk kepala situs, dibaca langsung dari endpoint Better Auth GET /api/auth/get-session.
//
// Sebelumnya kepala situs memakai authClient.useSession(), sehingga klien Better Auth (better-auth,
// @better-fetch/fetch, @better-auth/core, better-call, nanostores: 32 KiB sebelum kompresi, ±15 KiB gzip) ikut
// dimuat di SETIAP halaman, termasuk halaman verifikasi publik untuk pemeriksa tanpa akun (Modul 14). Kepala
// situs hanya butuh nama pengguna; klien Better Auth kini dimuat dengan import() saat tombol "Keluar" diklik.
//
// Karena tidak lagi berlangganan ke penyimpan sesi Better Auth, formulir masuk dan daftar memanggil
// muatUlangSesi() setelah berhasil, dan tombol keluar memanggil tandaiKeluar(). Sesi yang berakhir di server
// saat halaman terbuka baru terlihat di kepala situs setelah navigasi penuh atau muat ulang (risiko kecil: hanya
// tautan yang salah; akses data tetap diperiksa di server).

export type KeadaanSesi = { status: "memuat" } | { status: "siap"; nama: string | null };

const MEMUAT: KeadaanSesi = { status: "memuat" };
let keadaan: KeadaanSesi = MEMUAT;
let sudahDimulai = false;
let nomorTerakhir = 0;
const pendengar = new Set<() => void>();

function ubah(baru: KeadaanSesi) {
  keadaan = baru;
  for (const beri of pendengar) beri();
}

/** Membaca ulang sesi dari server. Bila dua pembacaan tumpang tindih, hanya jawaban terbaru yang dipakai. */
export async function muatUlangSesi(): Promise<void> {
  sudahDimulai = true;
  const nomor = ++nomorTerakhir;
  let nama: string | null = null;
  try {
    const res = await fetch("/api/auth/get-session", { cache: "no-store", credentials: "same-origin" });
    const data: unknown = res.ok ? await res.json() : null;
    const user = (data as { user?: { name?: unknown } } | null)?.user;
    nama = typeof user?.name === "string" ? user.name : null;
  } catch {
    nama = null;
  }
  if (nomor === nomorTerakhir) ubah({ status: "siap", nama });
}

/** Dipanggil setelah keluar berhasil: kepala situs langsung menampilkan tautan Masuk. */
export function tandaiKeluar() {
  nomorTerakhir++;
  ubah({ status: "siap", nama: null });
}

function langganan(beri: () => void) {
  pendengar.add(beri);
  if (!sudahDimulai) void muatUlangSesi();
  return () => {
    pendengar.delete(beri);
  };
}

/** Status sesi untuk tampilan. Di server dan saat hidrasi selalu "memuat", sama seperti useSession(). */
export function useSesi(): KeadaanSesi {
  return useSyncExternalStore(
    langganan,
    () => keadaan,
    () => MEMUAT,
  );
}
