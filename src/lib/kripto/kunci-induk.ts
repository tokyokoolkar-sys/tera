import { hkdfSync } from "node:crypto";

// Satu kunci induk (TERA_MASTER_KEY, 32 byte acak) di environment. Setiap tujuan memakai
// subkunci tersendiri hasil HKDF-SHA256 (RFC 5869) dengan label `info` berbeda, sehingga
// kunci enkripsi email, kunci indeks, dan KEK tidak pernah sama walau berasal dari satu rahasia.

export const TUJUAN = {
  enkripsiEmail: "tera/aead/email-penerima/v1",
  indeksEmail: "tera/hmac/indeks-email/v1",
  pembungkusKunci: "tera/kek/kunci-tanda/v1",
} as const;

export type Tujuan = keyof typeof TUJUAN;

const GARAM = Buffer.from("tera-hkdf-garam-v1", "utf8");

/** Mem-parse kunci induk dari base64 (standar). Menolak panjang selain 32 byte. */
export function parseKunciInduk(teks: string | undefined): Buffer {
  if (!teks) {
    throw new Error("TERA_MASTER_KEY belum diatur");
  }
  const bersih = teks.trim();
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(bersih)) {
    throw new Error("TERA_MASTER_KEY harus base64");
  }
  const kunci = Buffer.from(bersih, "base64");
  if (kunci.length !== 32) {
    throw new Error(`TERA_MASTER_KEY harus 32 byte, diterima ${kunci.length} byte`);
  }
  return kunci;
}

export function turunkanSubkunci(kunciInduk: Buffer, tujuan: Tujuan): Buffer {
  return Buffer.from(hkdfSync("sha256", kunciInduk, GARAM, TUJUAN[tujuan], 32));
}

let cache: Buffer | undefined;

/** Kunci induk dari environment, dibaca sekali per proses. */
export function kunciIndukLingkungan(): Buffer {
  cache ??= parseKunciInduk(process.env.TERA_MASTER_KEY);
  return cache;
}
