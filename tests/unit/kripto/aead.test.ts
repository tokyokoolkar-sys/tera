import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { GalatDekripsi, dekripsi, enkripsi } from "@/lib/kripto/aead";
import { dariBase64Url, keBase64Url } from "@/lib/kripto/kodek";

const kunci = randomBytes(32);
const aad = "tera:sertifikat:0b8f6f1e-7d3c-4a51-9f00-2f6a5b1c9d10:emailPenerima:v1";
const pesan = Buffer.from("citra@tera.test");

/** Membalik satu bit pada bagian ciphertext‖tag dari format tersimpan. */
function balikBit(tersimpan: string, indeksBit: number): string {
  const [versi, nonce, badan] = tersimpan.split(".");
  const byte = dariBase64Url(badan);
  byte[indeksBit >> 3] ^= 1 << (indeksBit & 7);
  return `${versi}.${nonce}.${keBase64Url(byte)}`;
}

describe("AES-256-GCM", () => {
  it("dekripsi dengan kunci dan AAD yang sama mengembalikan teks asli", () => {
    expect(dekripsi(kunci, enkripsi(kunci, pesan, aad), aad).toString()).toBe("citra@tera.test");
  });

  it("ciphertext tidak memuat teks asli dan berformat v1.<nonce>.<ct‖tag>", () => {
    const hasil = enkripsi(kunci, pesan, aad);
    expect(hasil).toMatch(/^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$/);
    expect(hasil).not.toContain("citra");
    expect(dariBase64Url(hasil.split(".")[2]).length).toBe(pesan.length + 16);
  });

  it("nonce tidak berulang pada 10.000 enkripsi dengan kunci yang sama", () => {
    const nonce = new Set(Array.from({ length: 10_000 }, () => enkripsi(kunci, pesan, aad).split(".")[1]));
    expect(nonce.size).toBe(10_000);
  });

  it("sapuan bit: membalik bit mana pun pada ciphertext atau tag selalu ditolak", () => {
    const tersimpan = enkripsi(kunci, pesan, aad);
    const jumlahBit = dariBase64Url(tersimpan.split(".")[2]).length * 8;
    let ditolak = 0;
    for (let i = 0; i < jumlahBit; i++) {
      try {
        dekripsi(kunci, balikBit(tersimpan, i), aad);
      } catch (galat) {
        if (galat instanceof GalatDekripsi) ditolak++;
      }
    }
    expect(ditolak).toBe(jumlahBit);
  });

  it("kunci yang salah ditolak", () => {
    const tersimpan = enkripsi(kunci, pesan, aad);
    expect(() => dekripsi(randomBytes(32), tersimpan, aad)).toThrow(GalatDekripsi);
  });

  it("AAD berbeda ditolak: ciphertext baris lain tidak dapat dipindahkan ke baris ini", () => {
    const tersimpan = enkripsi(kunci, pesan, aad);
    const aadLain = aad.replace("0b8f6f1e", "11111111");
    expect(() => dekripsi(kunci, tersimpan, aadLain)).toThrow("tag autentikasi tidak cocok");
  });

  it("tag yang dipotong menjadi 4 byte ditolak (authTagLength dipatok 16)", () => {
    const [versi, nonce, badan] = enkripsi(kunci, pesan, aad).split(".");
    const dipotong = dariBase64Url(badan).subarray(0, pesan.length + 4);
    expect(() => dekripsi(kunci, `${versi}.${nonce}.${keBase64Url(dipotong)}`, aad)).toThrow(GalatDekripsi);
  });

  it.each([
    ["versi tidak dikenal", (s: string) => s.replace(/^v1/, "v2")],
    ["bagian kurang", (s: string) => s.split(".").slice(0, 2).join(".")],
    ["nonce 8 byte", (s: string) => s.replace(/^v1\.[^.]+/, `v1.${keBase64Url(randomBytes(8))}`)],
    ["base64url rusak", (s: string) => s.replace(/\.[^.]+$/, ".***")],
  ])("format rusak (%s) ditolak sebagai GalatDekripsi", (_label, rusak) => {
    expect(() => dekripsi(kunci, rusak(enkripsi(kunci, pesan, aad)), aad)).toThrow(GalatDekripsi);
  });

  it("kunci selain 32 byte ditolak sebelum enkripsi", () => {
    expect(() => enkripsi(randomBytes(16), pesan, aad)).toThrow("harus 32 byte");
  });
});
