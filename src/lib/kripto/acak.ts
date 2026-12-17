import { randomBytes } from "node:crypto";
import { keBase32Crockford } from "./kodek";

/** 80 bit acak (CSPRNG) → 16 karakter Crockford, ditampilkan sebagai TERA-XXXX-XXXX-XXXX-XXXX. */
export function buatKodeSertifikat(): string {
  const badan = keBase32Crockford(randomBytes(10));
  return `TERA-${badan.match(/.{4}/g)!.join("-")}`;
}

/** Pengenal kunci (kid): 80 bit acak, huruf kecil agar mudah dibedakan dari kode sertifikat. */
export function buatKid(): string {
  return `kt_${keBase32Crockford(randomBytes(10)).toLowerCase()}`;
}
