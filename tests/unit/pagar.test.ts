import { describe, expect, it } from "vitest";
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
