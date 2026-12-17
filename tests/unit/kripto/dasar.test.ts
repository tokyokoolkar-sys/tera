import { describe, expect, it } from "vitest";
import { buatKid, buatKodeSertifikat } from "@/lib/kripto/acak";
import { POLA_KODE_SERTIFIKAT, normalkanKode } from "@/lib/kode";
import { hmacSha256Hex, normalkanEmail, sha256Hex } from "@/lib/kripto/hash";
import { kanonis, parseKanonis } from "@/lib/kripto/kanonik";
import { dariBase64Url, keBase32Crockford } from "@/lib/kripto/kodek";
import { parseKunciInduk, turunkanSubkunci } from "@/lib/kripto/kunci-induk";

describe("kanonis", () => {
  it("mengurutkan kunci sehingga urutan masukan tidak memengaruhi hasil", () => {
    const a = kanonis({ b: "2", a: "1", c: { z: "x", y: "w" } });
    const b = kanonis({ c: { y: "w", z: "x" }, a: "1", b: "2" });
    expect(a).toBe('{"a":"1","b":"2","c":{"y":"w","z":"x"}}');
    expect(b).toBe(a);
  });

  it("meng-escape string seperti JSON standar", () => {
    expect(kanonis({ nama: 'Siti "Ani"\n' })).toBe('{"nama":"Siti \\"Ani\\"\\n"}');
  });

  it.each([
    ["angka", 1],
    ["boolean", true],
    ["null", null],
    ["larik", ["a"]],
  ])("menolak %s agar tidak ada dua representasi untuk satu nilai", (_label, nilai) => {
    expect(() => kanonis({ x: nilai } as never)).toThrow(TypeError);
  });

  it("parseKanonis menolak JSON sah yang tidak kanonis (spasi atau urutan kunci)", () => {
    expect(() => parseKanonis('{"b":"1","a":"2"}')).toThrow("tidak dalam bentuk kanonis");
    expect(() => parseKanonis('{"a": "1"}')).toThrow("tidak dalam bentuk kanonis");
    expect(() => parseKanonis("{bukan json")).toThrow("bukan JSON");
    expect(parseKanonis('{"a":"1"}')).toEqual({ a: "1" });
  });
});

describe("pembangkitan acak", () => {
  it("kode sertifikat berformat TERA-XXXX-XXXX-XXXX-XXXX dan tidak berulang pada 5.000 percobaan", () => {
    const kode = new Set(Array.from({ length: 5000 }, buatKodeSertifikat));
    expect(kode.size).toBe(5000);
    for (const k of kode) expect(k).toMatch(POLA_KODE_SERTIFIKAT);
  });

  it("kid berformat kt_ + 16 karakter base32 huruf kecil", () => {
    expect(buatKid()).toMatch(/^kt_[0-9a-hjkmnp-tv-z]{16}$/);
  });

  it("menormalkan kode ketikan: huruf kecil, spasi, O→0, I/L→1", () => {
    expect(normalkanKode(" tera-o1il-abcd-efgh-jkmn ")).toBe("TERA-0111-ABCD-EFGH-JKMN");
  });

  it("base32 Crockford sesuai vektor yang dihitung manual", () => {
    expect(keBase32Crockford(Buffer.from([0xff, 0xff, 0xff, 0xff, 0xff]))).toBe("ZZZZZZZZ");
    expect(keBase32Crockford(Buffer.from([0, 0, 0, 0, 0]))).toBe("00000000");
  });

  it("base64url menolak karakter asing dan bentuk tidak kanonis", () => {
    expect(() => dariBase64Url("ab+c")).toThrow();
    expect(() => dariBase64Url("ab==")).toThrow();
  });
});

describe("hash dan HMAC", () => {
  it("SHA-256 cocok dengan vektor uji FIPS 180-4 untuk 'abc'", () => {
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("HMAC-SHA256 cocok dengan RFC 4231 test case 2", () => {
    expect(hmacSha256Hex(Buffer.from("Jefe"), "what do ya want for nothing?")).toBe(
      "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843",
    );
  });

  it("normalisasi email membuat variasi huruf besar dan spasi menghasilkan indeks yang sama", () => {
    const kunci = Buffer.alloc(32, 7);
    expect(hmacSha256Hex(kunci, normalkanEmail(" Citra@Tera.TEST "))).toBe(
      hmacSha256Hex(kunci, "citra@tera.test"),
    );
  });
});

describe("kunci induk", () => {
  const induk = Buffer.alloc(32, 1).toString("base64");

  it("menolak kunci yang kosong, bukan base64, atau bukan 32 byte", () => {
    expect(() => parseKunciInduk(undefined)).toThrow("belum diatur");
    expect(() => parseKunciInduk("bukan base64!")).toThrow("harus base64");
    expect(() => parseKunciInduk(Buffer.alloc(16).toString("base64"))).toThrow("harus 32 byte");
  });

  it("subkunci tiap tujuan berbeda satu sama lain dan berbeda dari kunci induk", () => {
    const k = parseKunciInduk(induk);
    const sub = [
      turunkanSubkunci(k, "enkripsiEmail"),
      turunkanSubkunci(k, "indeksEmail"),
      turunkanSubkunci(k, "pembungkusKunci"),
    ].map((b) => b.toString("hex"));
    expect(new Set([...sub, k.toString("hex")]).size).toBe(4);
    expect(turunkanSubkunci(k, "enkripsiEmail").toString("hex")).toBe(sub[0]);
  });
});
