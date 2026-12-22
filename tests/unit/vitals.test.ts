import { describe, expect, it } from "vitest";
import { POLA_RUTE, polaRute } from "@/lib/vitals";

describe("polaRute (jalur peramban → pola rute untuk laporan web-vital)", () => {
  it("rute statis dipetakan apa adanya, garis miring akhir diabaikan", () => {
    expect(polaRute("/")).toBe("/");
    expect(polaRute("/dasbor")).toBe("/dasbor");
    expect(polaRute("/dasbor/")).toBe("/dasbor");
    expect(polaRute("/dasbor/kegiatan/baru")).toBe("/dasbor/kegiatan/baru");
  });

  it("segmen dinamis diganti nama parameternya: kode dan id tidak ikut terkirim", () => {
    expect(polaRute("/verifikasi/TERA-ABCD-EFGH-JKMN-PQRS")).toBe("/verifikasi/[kode]");
    expect(polaRute("/dasbor/kegiatan/3f6c1a2e-0000-4000-8000-000000000000")).toBe("/dasbor/kegiatan/[id]");
    expect(polaRute("/dasbor/kegiatan/3f6c1a2e-0000-4000-8000-000000000000/ubah")).toBe("/dasbor/kegiatan/[id]/ubah");
    expect(polaRute("/dasbor/sertifikat/abc")).toBe("/dasbor/sertifikat/[id]");
  });

  it("jalur yang tidak dikenal menjadi 'lainnya', termasuk segmen tambahan di bawah rute dinamis", () => {
    expect(polaRute("/tidak-ada")).toBe("lainnya");
    expect(polaRute("/verifikasi/TERA-ABCD/lebih")).toBe("lainnya");
    expect(polaRute("/dasbor/kegiatan/x/hapus")).toBe("lainnya");
  });

  it("setiap hasil termasuk daftar POLA_RUTE yang diterima server", () => {
    for (const j of ["/", "/masuk", "/verifikasi/x", "/dasbor/kegiatan/x/ubah", "/zzz"]) {
      expect(POLA_RUTE).toContain(polaRute(j));
    }
  });
});
