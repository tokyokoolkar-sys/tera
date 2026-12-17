import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
  verify,
  type KeyObject,
} from "node:crypto";
import { dekripsi, enkripsi } from "./aead";
import { dariBase64Url, keBase64Url } from "./kodek";

// Tanda tangan Ed25519 (RFC 8032, FIPS 186-5) lewat node:crypto.
// Pesan yang ditandatangani diberi awalan pemisah domain agar tanda tangan Tera tidak dapat
// dipakai ulang sebagai tanda tangan untuk protokol lain yang memakai kunci yang sama.

export const DOMAIN_TANDA = "tera-sertifikat-v1\u0000";
const PANJANG_TANDA = 64;
const PANJANG_KUNCI_PUBLIK = 32;

export interface PasanganKunci {
  /** Kunci publik mentah 32 byte, base64url (sama dengan parameter `x` pada JWK OKP). */
  kunciPublik: string;
  kunciPrivat: KeyObject;
}

export function buatPasanganKunci(): PasanganKunci {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const jwk = publicKey.export({ format: "jwk" });
  return { kunciPublik: jwk.x!, kunciPrivat: privateKey };
}

function pesanBertanda(payload: string): Buffer {
  return Buffer.from(DOMAIN_TANDA + payload, "utf8");
}

export function tandatangani(kunciPrivat: KeyObject, payload: string): string {
  return keBase64Url(sign(null, pesanBertanda(payload), kunciPrivat));
}

/** Mengembalikan false untuk tanda tangan atau kunci yang cacat; tidak pernah melempar. */
export function verifikasiTanda(kunciPublik: string, payload: string, tandaTangan: string): boolean {
  try {
    const kunci = impor(kunciPublik);
    const tanda = dariBase64Url(tandaTangan);
    if (tanda.length !== PANJANG_TANDA) return false;
    return verify(null, pesanBertanda(payload), kunci, tanda);
  } catch {
    return false;
  }
}

function impor(kunciPublik: string): KeyObject {
  const mentah = dariBase64Url(kunciPublik);
  if (mentah.length !== PANJANG_KUNCI_PUBLIK) {
    throw new Error("Kunci publik Ed25519 harus 32 byte");
  }
  return createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: kunciPublik }, format: "jwk" });
}

/**
 * Sidik jari kunci publik: SHA-256 atas 32 byte kunci mentah, hex huruf besar dalam kelompok 4.
 * Penerbit dapat mengumumkannya di kanal resminya sendiri agar pemeriksa dapat mencocokkan
 * kunci di registri Tera secara out-of-band.
 */
export function sidikJariKunci(kunciPublik: string): string {
  const hex = createHash("sha256").update(dariBase64Url(kunciPublik)).digest("hex").toUpperCase();
  return hex.match(/.{4}/g)!.join(" ");
}

/** AAD pembungkus mengikat kunci privat ke kid dan pemiliknya. */
export function aadKunci(kid: string, pemilikId: string): string {
  return `tera:kunci-tanda:${kid}:${pemilikId}:v1`;
}

export function bungkusKunciPrivat(kek: Buffer, kunciPrivat: KeyObject, aad: string): string {
  const der = kunciPrivat.export({ type: "pkcs8", format: "der" });
  return enkripsi(kek, der, aad);
}

export function bukaKunciPrivat(kek: Buffer, terbungkus: string, aad: string): KeyObject {
  const der = dekripsi(kek, terbungkus, aad);
  const kunci = createPrivateKey({ key: der, format: "der", type: "pkcs8" });
  if (kunci.asymmetricKeyType !== "ed25519") {
    throw new Error("Kunci terbungkus bukan kunci Ed25519");
  }
  return kunci;
}
