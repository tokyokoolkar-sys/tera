// Log peristiwa keamanan dalam satu baris JSON agar mudah disaring (OWASP A09).
// Sengaja TIDAK dicatat: kata sandi, token sesi, cookie, isi email, kunci, dan payload sertifikat.
// Identitas dicatat sebagai id pengguna, bukan email.

export type Peristiwa =
  | "login_gagal"
  | "login_dikunci"
  | "akses_ditolak"
  | "daftar_ditolak"
  | "kunci_dirotasi"
  | "kunci_dicabut"
  | "sertifikat_dicabut"
  | "sertifikat_dihapus"
  | "surel_gagal"
  | "layanan_eksternal_tidak_tersedia"
  | "galat_server";

/**
 * Satu baris JSON per laporan web-vital (Modul 14), terpisah dari peristiwa keamanan di atas. Isinya hanya nama
 * metrik, nilai, rating, pola rute, dan jenis navigasi; tidak ada IP, user agent, cookie, atau jalur asli.
 */
export function catatMetrik(data: { nama: string; nilai: number; rating: string; rute: string; navigasi?: string }) {
  if (process.env.TERA_UJI === "1" && process.env.TERA_LOG_UJI !== "1") return;
  console.info(JSON.stringify({ waktu: new Date().toISOString(), peristiwa: "web_vital", ...data }));
}

export function catat(peristiwa: Peristiwa, data: Record<string, string | number | boolean | null | undefined> = {}) {
  if (process.env.TERA_UJI === "1" && process.env.TERA_LOG_UJI !== "1") return;
  const baris = JSON.stringify({ waktu: new Date().toISOString(), peristiwa, ...data });
  if (peristiwa === "galat_server") console.error(baris);
  else console.warn(baris);
}
