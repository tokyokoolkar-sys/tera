import "server-only";
import { dekripsi, enkripsi } from "@/lib/kripto/aead";
import { hmacSha256Hex, normalkanEmail } from "@/lib/kripto/hash";
import { kunciIndukLingkungan, turunkanSubkunci } from "@/lib/kripto/kunci-induk";

// Perlindungan email penerima saat tersimpan.
// - Ciphertext AES-256-GCM dengan AAD yang memuat id sertifikat: ciphertext dari baris lain
//   tidak dapat ditukar ke baris ini tanpa ketahuan.
// - Indeks buta HMAC-SHA256 untuk mencari sertifikat milik seorang penerima tanpa mendekripsi
//   seluruh tabel. Kunci HMAC berbeda dari kunci enkripsi (keduanya turunan HKDF).

function aadEmail(sertifikatId: string): string {
  return `tera:sertifikat:${sertifikatId}:emailPenerima:v1`;
}

export function enkripsiEmail(sertifikatId: string, email: string): string {
  const kunci = turunkanSubkunci(kunciIndukLingkungan(), "enkripsiEmail");
  return enkripsi(kunci, Buffer.from(normalkanEmail(email), "utf8"), aadEmail(sertifikatId));
}

export function dekripsiEmail(sertifikatId: string, tersimpan: string): string {
  const kunci = turunkanSubkunci(kunciIndukLingkungan(), "enkripsiEmail");
  return dekripsi(kunci, tersimpan, aadEmail(sertifikatId)).toString("utf8");
}

export function indeksEmail(email: string): string {
  return hmacSha256Hex(turunkanSubkunci(kunciIndukLingkungan(), "indeksEmail"), normalkanEmail(email));
}

export function kek(): Buffer {
  return turunkanSubkunci(kunciIndukLingkungan(), "pembungkusKunci");
}
