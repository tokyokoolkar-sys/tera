import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { dariBase64Url, keBase64Url } from "./kodek";

// AES-256-GCM (NIST SP 800-38D): kunci 256 bit, nonce 96 bit acak per enkripsi, tag 128 bit.
// Format tersimpan: "v1.<nonce base64url>.<ciphertext‖tag base64url>".
// AAD tidak disimpan; pemanggil wajib memberikan AAD yang sama saat dekripsi, sehingga
// ciphertext yang dipindahkan ke baris atau kolom lain ditolak.

const VERSI = "v1";
const PANJANG_NONCE = 12;
const PANJANG_TAG = 16;
const PANJANG_KUNCI = 32;

export class GalatDekripsi extends Error {
  constructor(alasan: string) {
    super(`Dekripsi ditolak: ${alasan}`);
    this.name = "GalatDekripsi";
  }
}

export function enkripsi(kunci: Buffer, teksAsli: Buffer, aad: string): string {
  periksaKunci(kunci);
  const nonce = randomBytes(PANJANG_NONCE);
  const cipher = createCipheriv("aes-256-gcm", kunci, nonce, { authTagLength: PANJANG_TAG });
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const badan = Buffer.concat([cipher.update(teksAsli), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${VERSI}.${keBase64Url(nonce)}.${keBase64Url(Buffer.concat([badan, tag]))}`;
}

/** Gagal tertutup: setiap ketidaksesuaian format, kunci, tag, atau AAD melempar GalatDekripsi. */
export function dekripsi(kunci: Buffer, tersimpan: string, aad: string): Buffer {
  periksaKunci(kunci);
  const bagian = tersimpan.split(".");
  if (bagian.length !== 3 || bagian[0] !== VERSI) {
    throw new GalatDekripsi("format atau versi tidak dikenal");
  }
  let nonce: Buffer;
  let badanDanTag: Buffer;
  try {
    nonce = dariBase64Url(bagian[1]);
    badanDanTag = dariBase64Url(bagian[2]);
  } catch {
    throw new GalatDekripsi("pengodean base64url rusak");
  }
  if (nonce.length !== PANJANG_NONCE) {
    throw new GalatDekripsi(`nonce harus ${PANJANG_NONCE} byte`);
  }
  if (badanDanTag.length < PANJANG_TAG) {
    throw new GalatDekripsi("ciphertext lebih pendek dari tag");
  }
  const badan = badanDanTag.subarray(0, badanDanTag.length - PANJANG_TAG);
  const tag = badanDanTag.subarray(badanDanTag.length - PANJANG_TAG);
  // authTagLength dipatok agar tag yang dipotong (mis. 4 byte) tidak diterima.
  const decipher = createDecipheriv("aes-256-gcm", kunci, nonce, { authTagLength: PANJANG_TAG });
  decipher.setAAD(Buffer.from(aad, "utf8"));
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(badan), decipher.final()]);
  } catch {
    throw new GalatDekripsi("tag autentikasi tidak cocok (data, kunci, atau AAD berbeda)");
  }
}

function periksaKunci(kunci: Buffer): void {
  if (kunci.length !== PANJANG_KUNCI) {
    throw new Error(`Kunci AES-256-GCM harus ${PANJANG_KUNCI} byte, diterima ${kunci.length}`);
  }
}
