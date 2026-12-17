import { randomBytes, sign } from "node:crypto";
import { describe, expect, it } from "vitest";
import { GalatDekripsi } from "@/lib/kripto/aead";
import { dariBase64Url, keBase64Url } from "@/lib/kripto/kodek";
import {
  aadKunci,
  bukaKunciPrivat,
  bungkusKunciPrivat,
  buatPasanganKunci,
  tandatangani,
  verifikasiTanda,
} from "@/lib/kripto/tanda";

const payload = '{"kode":"TERA-ABCD-EFGH-JKMN-PQRS","penerima":{"nama":"Citra Dewi"}}';

describe("tanda tangan Ed25519", () => {
  const { kunciPublik, kunciPrivat } = buatPasanganKunci();
  const tanda = tandatangani(kunciPrivat, payload);

  it("tanda tangan 64 byte diverifikasi dengan kunci publik pasangannya", () => {
    expect(dariBase64Url(tanda).length).toBe(64);
    expect(dariBase64Url(kunciPublik).length).toBe(32);
    expect(verifikasiTanda(kunciPublik, payload, tanda)).toBe(true);
  });

  it("Ed25519 deterministik: payload sama menghasilkan tanda tangan sama (tidak butuh nonce acak)", () => {
    expect(tandatangani(kunciPrivat, payload)).toBe(tanda);
  });

  it("sapuan bit: membalik bit mana pun pada tanda tangan membuat verifikasi gagal", () => {
    const asli = dariBase64Url(tanda);
    for (let i = 0; i < asli.length * 8; i++) {
      const rusak = Buffer.from(asli);
      rusak[i >> 3] ^= 1 << (i & 7);
      expect(verifikasiTanda(kunciPublik, payload, keBase64Url(rusak))).toBe(false);
    }
  });

  it("mengubah satu karakter payload (nama penerima) membuat verifikasi gagal", () => {
    expect(verifikasiTanda(kunciPublik, payload.replace("Citra", "Cintra"), tanda)).toBe(false);
  });

  it("kunci publik penerbit lain menolak tanda tangan", () => {
    expect(verifikasiTanda(buatPasanganKunci().kunciPublik, payload, tanda)).toBe(false);
  });

  it("pemisah domain: tanda tangan atas payload mentah (tanpa awalan Tera) ditolak", () => {
    const tanpaDomain = keBase64Url(sign(null, Buffer.from(payload), kunciPrivat));
    expect(verifikasiTanda(kunciPublik, payload, tanpaDomain)).toBe(false);
  });

  it.each([
    ["tanda tangan kosong", kunciPublik, ""],
    ["tanda tangan 63 byte", kunciPublik, keBase64Url(randomBytes(63))],
    ["tanda tangan bukan base64url", kunciPublik, "***"],
    ["kunci publik 31 byte", keBase64Url(randomBytes(31)), tanda],
  ])("masukan cacat (%s) menghasilkan false tanpa melempar", (_label, kp, t) => {
    expect(verifikasiTanda(kp, payload, t)).toBe(false);
  });
});

describe("pembungkusan kunci privat (AES-256-GCM dengan KEK)", () => {
  const kek = randomBytes(32);
  const { kunciPublik, kunciPrivat } = buatPasanganKunci();
  const aad = aadKunci("kt_abcdefghjkmnpqrs", "penerbit-andi");

  it("kunci yang dibuka kembali menghasilkan tanda tangan yang sah", () => {
    const terbungkus = bungkusKunciPrivat(kek, kunciPrivat, aad);
    const dibuka = bukaKunciPrivat(kek, terbungkus, aad);
    expect(verifikasiTanda(kunciPublik, payload, tandatangani(dibuka, payload))).toBe(true);
  });

  it("KEK yang salah ditolak (gagal tertutup)", () => {
    const terbungkus = bungkusKunciPrivat(kek, kunciPrivat, aad);
    expect(() => bukaKunciPrivat(randomBytes(32), terbungkus, aad)).toThrow(GalatDekripsi);
  });

  it("kunci terbungkus milik kid atau pemilik lain ditolak karena AAD berbeda", () => {
    const terbungkus = bungkusKunciPrivat(kek, kunciPrivat, aad);
    expect(() => bukaKunciPrivat(kek, terbungkus, aadKunci("kt_abcdefghjkmnpqrs", "penerbit-bunga"))).toThrow(
      GalatDekripsi,
    );
  });
});
