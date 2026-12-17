import { describe, expect, it } from "vitest";
import { buatPembatasMasuk } from "@/lib/batas-masuk";
import { dekodeSegmen, jalurKembaliAman } from "@/lib/navigasi";
import { pastikanBasisDataUji } from "../integrasi/global-setup";

describe("jalurKembaliAman (open redirect)", () => {
  it.each(["/dasbor", "/dasbor/kegiatan/0193f0b2-7d1e-7c3a-9d1e-1a2b3c4d5e6f", "/verifikasi?kode=TERA"])(
    "menerima jalur relatif %s",
    (jalur) => expect(jalurKembaliAman(jalur)).toBe(jalur),
  );

  it.each([
    ["//evil.example", "skema-relatif"],
    ["/\\evil.example", "garis miring terbalik"],
    ["https://evil.example", "URL absolut"],
    ["javascript:alert(1)", "skema javascript"],
    ["/\tevil", "karakter kendali"],
    ["", "kosong"],
    [null, "null"],
    ["/" + "a".repeat(250), "terlalu panjang"],
  ])("menolak %s (%s) dan kembali ke /dasbor", (jalur, alasan) => {
    expect(jalurKembaliAman(jalur), alasan).toBe("/dasbor");
  });
});

describe("pastikanBasisDataUji", () => {
  it("menerima basis data berakhiran _test", () => {
    expect(pastikanBasisDataUji("postgresql://u:p@localhost:5432/tera_test")).toMatch(/tera_test$/);
  });

  it.each(["postgresql://u:p@localhost:5432/tera", "postgresql://u:p@localhost:5432/tera_test_prod", undefined])(
    "menolak %s",
    (url) => expect(() => pastikanBasisDataUji(url)).toThrow(),
  );
});

describe("dekodeSegmen", () => {
  it("mendekode segmen yang sah dan mengembalikan nilai mentah untuk % yatim (bukan melempar)", () => {
    expect(dekodeSegmen("TERA%2D0000")).toBe("TERA-0000");
    expect(dekodeSegmen("%E0%A4%A")).toBe("%E0%A4%A");
    expect(dekodeSegmen("TERA-0000-0000-0000-0000")).toBe("TERA-0000-0000-0000-0000");
  });
});

describe("batas percobaan masuk per akun", () => {
  function siapkan(maksEntri?: number) {
    let jam = 0;
    const p = buatPembatasMasuk({ batas: 3, jendelaMs: 60_000, maksEntri, sekarang: () => jam });
    return { p, maju: (ms: number) => (jam += ms) };
  }

  it("3 percobaan dihitung lalu terkunci: percobaan ke-4 → sisa 60 detik dan tidak dihitung", () => {
    const { p } = siapkan();
    expect([p.mulai("citra@tera.test"), p.mulai("citra@tera.test"), p.mulai("citra@tera.test")]).toEqual([0, 0, 0]);
    expect(p.mulai("citra@tera.test")).toBe(60);
    expect(p.sisaKunci("citra@tera.test")).toBe(60);
  });

  it("percobaan yang dibatalkan (bukan kata sandi salah) tidak ikut menghitung", () => {
    const { p } = siapkan();
    for (let i = 0; i < 5; i++) {
      expect(p.mulai("citra@tera.test")).toBe(0);
      p.batalkan("citra@tera.test");
    }
    expect(p.sisaKunci("citra@tera.test")).toBe(0);
  });

  it("email dinormalkan (huruf besar dan spasi tidak membuat kunci baru)", () => {
    const { p } = siapkan();
    for (const e of ["Citra@Tera.test", " citra@tera.test", "CITRA@TERA.TEST"]) p.mulai(e);
    expect(p.sisaKunci("citra@tera.test")).toBeGreaterThan(0);
  });

  it("akun lain tidak ikut terkunci; berhasil masuk menghapus hitungan", () => {
    const { p } = siapkan();
    p.mulai("citra@tera.test");
    p.mulai("citra@tera.test");
    p.bersihkan("citra@tera.test");
    p.mulai("citra@tera.test");
    expect(p.sisaKunci("citra@tera.test")).toBe(0);
    expect(p.sisaKunci("dedi@tera.test")).toBe(0);
  });

  it("kunci lepas setelah jendela berakhir", () => {
    const { p, maju } = siapkan();
    for (let i = 0; i < 3; i++) p.mulai("citra@tera.test");
    maju(59_000);
    expect(p.sisaKunci("citra@tera.test")).toBe(1);
    maju(1_000);
    expect(p.sisaKunci("citra@tera.test")).toBe(0);
  });

  it("penyimpanan penuh oleh email acak tidak membuang kunci yang masih berlaku", () => {
    const { p } = siapkan(5);
    for (let i = 0; i < 3; i++) p.mulai("citra@tera.test");
    for (let i = 0; i < 50; i++) p.mulai(`acak${i}@tera.test`);
    expect(p.sisaKunci("citra@tera.test")).toBe(60);
  });
});
