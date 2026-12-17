// Format kode sertifikat. Tanpa ketergantungan node:crypto agar dapat dipakai di komponen klien.

export const POLA_KODE_SERTIFIKAT = /^TERA-[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/;

/** Menormalkan kode ketikan pengguna: huruf besar, tanpa spasi, O→0 dan I/L→1 sesuai Crockford. */
export function normalkanKode(masukan: string): string {
  return masukan
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
}
