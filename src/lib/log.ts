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

export function catat(peristiwa: Peristiwa, data: Record<string, string | number | boolean | null | undefined> = {}) {
  if (process.env.TERA_UJI === "1" && process.env.TERA_LOG_UJI !== "1") return;
  const baris = JSON.stringify({ waktu: new Date().toISOString(), peristiwa, ...data });
  if (peristiwa === "galat_server") console.error(baris);
  else console.warn(baris);
}
