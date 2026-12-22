// POST /api/vitals: penerima laporan web-vital tanpa autentikasi (Modul 14). Yang diuji adalah batas-batas yang
// membuat jalur tulis publik ini aman dibuka: validasi ketat, batas ukuran, pemeriksaan Origin, dan batas global.

import { afterEach, describe, expect, it, vi } from "vitest";
import * as vitals from "@/app/api/vitals/route";
import { BATAS_LAPORAN_PER_MENIT, UKURAN_LAPORAN_MAKS } from "@/app/api/vitals/route";
import { panggil } from "./http";

const SAH = { nama: "LCP", nilai: 182.4, rating: "good", rute: "/verifikasi/[kode]", navigasi: "navigate" };

const kirim = (body: unknown, opsi: { jenis?: string; origin?: string; mentah?: string } = {}) =>
  panggil(vitals.POST, {
    jalur: "/api/vitals",
    metode: "POST",
    ...(opsi.mentah !== undefined ? { bodyMentah: opsi.mentah } : { body }),
    jenis: opsi.jenis,
    origin: opsi.origin,
  });

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete process.env.TERA_LOG_UJI;
});

describe("POST /api/vitals", () => {
  it("laporan sah → 204 dan satu baris log berisi field yang diizinkan saja", async () => {
    process.env.TERA_LOG_UJI = "1";
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const r = await kirim(SAH);
    expect(r.status).toBe(204);
    expect(r.header.get("cache-control")).toBe("no-store");
    expect(info).toHaveBeenCalledTimes(1);
    const baris = JSON.parse(String(info.mock.calls[0][0]));
    expect(Object.keys(baris).sort()).toEqual(["nama", "navigasi", "nilai", "peristiwa", "rating", "rute", "waktu"]);
    expect(baris).toMatchObject({ peristiwa: "web_vital", ...SAH });
  });

  it("metrik navigasi klien (navigationType soft-navigation) diterima", async () => {
    expect((await kirim({ ...SAH, nama: "INP", nilai: 32, navigasi: "soft-navigation" })).status).toBe(204);
  });

  it("jalur asli (memuat kode sertifikat) ditolak 422: hanya pola rute yang boleh masuk log", async () => {
    const r = await kirim({ ...SAH, rute: "/verifikasi/TERA-ABCD-EFGH-JKMN-PQRS" });
    expect(r.status).toBe(422);
  });

  it.each([
    ["field tak dikenal", { ...SAH, url: "https://contoh.test/x" }],
    ["nama metrik di luar daftar", { ...SAH, nama: "FID" }],
    ["nilai negatif", { ...SAH, nilai: -1 }],
    ["nilai di atas 10 menit", { ...SAH, nilai: 600_001 }],
    ["nilai berupa teks", { ...SAH, nilai: "182" }],
    ["rating di luar daftar", { ...SAH, rating: "bagus" }],
    ["rating hilang", { nama: "CLS", nilai: 0.01, rute: "/" }],
    ["jenis navigasi bukan token huruf kecil", { ...SAH, navigasi: "Navigate <script>" }],
    ["jenis navigasi terlalu panjang", { ...SAH, navigasi: "a".repeat(33) }],
  ])("%s → 422", async (_, body) => {
    expect((await kirim(body)).status).toBe(422);
  });

  it(`body di atas ${UKURAN_LAPORAN_MAKS} byte → 413`, async () => {
    const r = await kirim(null, { mentah: JSON.stringify({ ...SAH, isi: "x".repeat(UKURAN_LAPORAN_MAKS) }) });
    expect(r.status).toBe(413);
  });

  it("text/plain (sendBeacon dengan string biasa) → 415", async () => {
    const r = await kirim(null, { mentah: JSON.stringify(SAH), jenis: "text/plain;charset=UTF-8" });
    expect(r.status).toBe(415);
  });

  it("Origin situs lain → 403", async () => {
    const r = await kirim(SAH, { origin: "https://situs-lain.test" });
    expect(r.status).toBe(403);
    expect(r.isi.type).toMatch(/#asal-ditolak$/);
  });

  it(`batas global: laporan ke-${BATAS_LAPORAN_PER_MENIT + 1} dalam satu menit → 429 dengan Retry-After, menit berikutnya diterima lagi`, async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // Jendela baru yang tidak bersinggungan dengan uji lain di berkas ini.
    vi.setSystemTime(new Date("2031-01-01T00:00:00Z"));
    for (let i = 0; i < BATAS_LAPORAN_PER_MENIT; i++) expect((await kirim(SAH)).status).toBe(204);
    const lebih = await kirim(SAH);
    expect(lebih.status).toBe(429);
    expect(lebih.header.get("retry-after")).toBe("60");
    expect(lebih.isi.type).toMatch(/#terlalu-banyak$/);
    // Laporan tidak sah tidak menghabiskan jatah, tetapi juga tidak lolos: tetap 422.
    expect((await kirim({ ...SAH, nama: "FID" })).status).toBe(422);
    vi.setSystemTime(new Date("2031-01-01T00:01:00Z"));
    expect((await kirim(SAH)).status).toBe(204);
  });

  it("jam server mundur memulai jendela baru, bukan membuat batas tidak pernah berakhir", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2032-01-01T00:00:00Z"));
    for (let i = 0; i < BATAS_LAPORAN_PER_MENIT; i++) await kirim(SAH);
    expect((await kirim(SAH)).status).toBe(429);
    vi.setSystemTime(new Date("2031-12-31T23:59:00Z"));
    expect((await kirim(SAH)).status).toBe(204);
  });
});
