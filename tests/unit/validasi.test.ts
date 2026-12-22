import { describe, expect, it } from "vitest";
import { kegiatanBuatSchema, kegiatanUbahSchema } from "@/lib/validasi/kegiatan";
import { sertifikatBuatSchema } from "@/lib/validasi/sertifikat";

// Kasus uji 1–11 sama dengan tabel pada Tugas Pendahuluan Modul 12 nomor 2.

const sah = { namaPenerima: "Citra Dewi", emailPenerima: "citra@tera.test", peran: "PESERTA" };

function pesanUntuk(masukan: unknown, field: string): string[] {
  const hasil = sertifikatBuatSchema.safeParse(masukan);
  if (hasil.success) return [];
  return hasil.error.issues.filter((i) => i.path[0] === field).map((i) => i.message);
}

describe("sertifikatBuatSchema", () => {
  it("1. masukan sah diterima apa adanya", () => {
    expect(sertifikatBuatSchema.parse(sah)).toEqual(sah);
  });

  it("2. nama 3 karakter (batas bawah) diterima", () => {
    expect(sertifikatBuatSchema.safeParse({ ...sah, namaPenerima: "Ani" }).success).toBe(true);
  });

  it("3. nama 100 karakter (batas atas) diterima", () => {
    expect(sertifikatBuatSchema.safeParse({ ...sah, namaPenerima: "A".repeat(100) }).success).toBe(true);
  });

  it("4. nama 101 karakter ditolak pada field namaPenerima", () => {
    expect(pesanUntuk({ ...sah, namaPenerima: "A".repeat(101) }, "namaPenerima")).toEqual([
      "Nama maksimal 100 karakter",
    ]);
  });

  it("5. nama 2 karakter ditolak", () => {
    expect(pesanUntuk({ ...sah, namaPenerima: "Al" }, "namaPenerima")).toEqual(["Nama minimal 3 karakter"]);
  });

  it("6. spasi di tepi dibuang dan email dinormalkan ke huruf kecil", () => {
    expect(
      sertifikatBuatSchema.parse({ ...sah, namaPenerima: "   Citra Dewi   ", emailPenerima: "  CITRA@Tera.Test " }),
    ).toEqual(sah);
  });

  it("7. nama berisi tag HTML ditolak oleh pola huruf", () => {
    expect(pesanUntuk({ ...sah, namaPenerima: "<script>alert(1)</script>" }, "namaPenerima")[0]).toMatch(
      /^Nama hanya boleh berisi huruf/,
    );
  });

  it("8. email tanpa domain ditolak", () => {
    expect(pesanUntuk({ ...sah, emailPenerima: "citra@" }, "emailPenerima")).toEqual(["Format email tidak valid"]);
  });

  it("9. peran di luar enum ditolak", () => {
    expect(pesanUntuk({ ...sah, peran: "ADMIN" }, "peran")).toEqual(["Peran tidak dikenal"]);
  });

  it("10. field peran yang tidak dikirim ditolak", () => {
    const tanpaPeran = { namaPenerima: sah.namaPenerima, emailPenerima: sah.emailPenerima };
    expect(pesanUntuk(tanpaPeran, "peran").length).toBe(1);
  });

  it("11. kunci tambahan (kunciId) ditolak untuk mencegah mass assignment", () => {
    const hasil = sertifikatBuatSchema.safeParse({ ...sah, kunciId: "kunci-penyerang" });
    expect(hasil.success).toBe(false);
    expect(hasil.error?.issues[0].code).toBe("unrecognized_keys");
  });

  it("nama beraksen dan berapostrof (nama Indonesia/asing) diterima", () => {
    expect(sertifikatBuatSchema.safeParse({ ...sah, namaPenerima: "Ni Luh Ayu D'Souza-Pérez" }).success).toBe(true);
  });
});

describe("kegiatanBuatSchema", () => {
  const kegiatan = {
    nama: "Seminar Keamanan Siber 2026",
    kategori: "SEMINAR",
    lokasi: "Aula Utama",
    tanggalMulai: "2026-11-20",
  };

  it("masukan sah diterima dan deskripsi kosong menjadi undefined", () => {
    expect(kegiatanBuatSchema.parse({ ...kegiatan, deskripsi: "" })).toEqual(kegiatan);
  });

  it("kategori yang tidak dikenal ditolak", () => {
    const hasil = kegiatanBuatSchema.safeParse({ ...kegiatan, kategori: "KONSER" });
    expect(hasil.error?.issues[0]).toMatchObject({ path: ["kategori"], message: "Kategori tidak dikenal" });
  });

  it("tanggal selesai sebelum tanggal mulai ditolak pada field tanggalSelesai", () => {
    const hasil = kegiatanBuatSchema.safeParse({ ...kegiatan, tanggalSelesai: "2026-11-19" });
    expect(hasil.error?.issues[0].path).toEqual(["tanggalSelesai"]);
  });

  it("galat urutan tanggal tetap dilaporkan walau kolom lain juga salah", () => {
    const hasil = kegiatanBuatSchema.safeParse({
      nama: "Abcd",
      lokasi: undefined,
      tanggalMulai: "2026-12-30",
      tanggalSelesai: "2026-12-29",
    });
    const perKolom = Object.fromEntries((hasil.error?.issues ?? []).map((i) => [String(i.path[0]), i.message]));
    expect(perKolom).toEqual({
      nama: "Nama kegiatan minimal 5 karakter",
      kategori: "Kategori wajib dipilih",
      lokasi: "Lokasi wajib diisi",
      tanggalSelesai: "Tanggal selesai tidak boleh sebelum tanggal mulai",
    });
  });

  it("urutan tanggal tidak dibandingkan bila salah satu tanggal tidak sah", () => {
    const hasil = kegiatanBuatSchema.safeParse({ ...kegiatan, tanggalMulai: "2026-13-45", tanggalSelesai: "2026-01-01" });
    expect(hasil.error?.issues.map((i) => [i.path[0], i.message])).toEqual([
      ["tanggalMulai", "Tanggal harus berformat YYYY-MM-DD"],
    ]);
  });

  it("PATCH sebagian: urutan tetap diperiksa walau kolom lain salah", () => {
    const hasil = kegiatanUbahSchema.safeParse({ nama: "Abc", tanggalMulai: "2026-12-30", tanggalSelesai: "2026-12-01" });
    expect(hasil.error?.issues.map((i) => i.path[0])).toEqual(["nama", "tanggalSelesai"]);
  });

  it("tanggal tidak nyata (2026-02-30) ditolak", () => {
    expect(kegiatanBuatSchema.safeParse({ ...kegiatan, tanggalMulai: "2026-02-30" }).success).toBe(false);
  });

  it("pembaruan tanpa field apa pun ditolak", () => {
    expect(kegiatanUbahSchema.safeParse({}).success).toBe(false);
    expect(kegiatanUbahSchema.safeParse({ lokasi: "Gedung B" }).success).toBe(true);
  });
});
