import { createHash, createHmac } from "node:crypto";

/** SHA-256 (FIPS 180-4) dalam hex huruf kecil. Dipakai sebagai sidik jari payload sertifikat. */
export function sha256Hex(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

/** HMAC-SHA256 (RFC 2104) dalam hex. Dipakai sebagai indeks buta email penerima. */
export function hmacSha256Hex(kunci: Buffer, data: string): string {
  return createHmac("sha256", kunci).update(data, "utf8").digest("hex");
}

/** Email dinormalkan sebelum di-hash agar "Citra@Tera.Test " dan "citra@tera.test" sama. */
export function normalkanEmail(email: string): string {
  return email.trim().toLowerCase();
}
