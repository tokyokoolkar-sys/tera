import { describe, expect, it, vi } from "vitest";
import { buatKid, buatKodeSertifikat } from "@/lib/kripto/acak";
import { buatPasanganKunci, tandatangani } from "@/lib/kripto/tanda";
import { susunPayload } from "@/lib/sertifikat/payload";
import { periksaBerkas, periksaKode, UKURAN_BERKAS_MAKS, type SumberVerifikasi } from "@/lib/sertifikat/periksa";
import type { DataKunci, DataSertifikat } from "@/lib/sertifikat/verifikasi";

// Jalur masukan yang belum dipercaya pada verifikasi publik (kode dan berkas .tera.json).
// Basis data diganti sumber tiruan (vi.fn) agar uji tidak butuh PostgreSQL dan dapat memastikan
// berkas yang ditolak tidak pernah memicu kueri.

const pasangan = buatPasanganKunci();
const kid = buatKid();
const kode = buatKodeSertifikat();
const payloadTeks = susunPayload({
  kode,
  kid,
  diterbitkan: "2026-11-21T02:00:00.000Z",
  peran: "PESERTA",
  penerima: { nama: "Citra Dewi" },
  kegiatan: { id: "0193f5a2-7c4e-7a10-9b1d-2f6a5b1c9d10", nama: "Seminar Keamanan Siber 2026", kategori: "SEMINAR", tanggal: "2026-11-20" },
  penerbit: { id: "penerbit-andi", nama: "Andi Pratama" },
});
const tandaTangan = tandatangani(pasangan.kunciPrivat, payloadTeks);

const kunci: DataKunci = { id: kid, kunciPublik: pasangan.kunciPublik, status: "AKTIF", dicabutSejak: null };
const catatan: DataSertifikat = {
  kode,
  payload: payloadTeks,
  tandaTangan,
  status: "TERBIT",
  alasanCabut: null,
  dicabutPada: null,
  namaPenerima: "Citra Dewi",
  peran: "PESERTA",
  kegiatanId: "0193f5a2-7c4e-7a10-9b1d-2f6a5b1c9d10",
  kunciId: kid,
  diterbitkanPada: new Date("2026-11-21T02:00:00.000Z"),
};

function sumberTiruan(isi: { kunci?: DataKunci | null; catatan?: DataSertifikat | null } = {}): SumberVerifikasi {
  return {
    cariKunci: vi.fn(async () => (isi.kunci === undefined ? kunci : isi.kunci)),
    cariSertifikat: vi.fn(async () => (isi.catatan === undefined ? catatan : isi.catatan)),
  };
}

const berkas = (ubah: Record<string, unknown> = {}) =>
  JSON.stringify({ format: "tera-sertifikat", versi: 1, payload: payloadTeks, tandaTangan, ...ubah });

describe("periksaBerkas", () => {
  it("berkas utuh → SAH", async () => {
    expect((await periksaBerkas(sumberTiruan(), berkas())).status).toBe("SAH");
  });

  it("berkas lebih besar dari 8 KB → MASUKAN_TIDAK_SAH tanpa membaca basis data", async () => {
    const sumber = sumberTiruan();
    const hasil = await periksaBerkas(sumber, "x".repeat(UKURAN_BERKAS_MAKS + 1));
    expect(hasil).toEqual({ status: "MASUKAN_TIDAK_SAH", alasan: "Berkas terlalu besar untuk sertifikat Tera" });
    expect(sumber.cariKunci).not.toHaveBeenCalled();
    expect(sumber.cariSertifikat).not.toHaveBeenCalled();
  });

  it("bukan JSON → MASUKAN_TIDAK_SAH", async () => {
    expect(await periksaBerkas(sumberTiruan(), "{bukan json")).toEqual({
      status: "MASUKAN_TIDAK_SAH",
      alasan: "Berkas bukan JSON yang sah",
    });
  });

  it.each([
    ["format lain", { format: "sertifikat-lain" }],
    ["versi lain", { versi: 2 }],
    ["field tambahan", { kunciPrivat: "disisipkan" }],
    ["tanpa tanda tangan", { tandaTangan: "" }],
  ])("JSON sah tetapi %s → MASUKAN_TIDAK_SAH", async (_nama, ubah) => {
    const sumber = sumberTiruan();
    expect(await periksaBerkas(sumber, berkas(ubah))).toEqual({
      status: "MASUKAN_TIDAK_SAH",
      alasan: "Berkas bukan sertifikat Tera (.tera.json versi 1)",
    });
    expect(sumber.cariSertifikat).not.toHaveBeenCalled();
  });

  it("payload diberi spasi (isi sama, tidak kanonis) → PALSU tanpa membaca basis data", async () => {
    const sumber = sumberTiruan();
    const tidakKanonis = JSON.stringify(JSON.parse(payloadTeks), null, 2);
    const hasil = await periksaBerkas(sumber, berkas({ payload: tidakKanonis }));
    expect(hasil.status).toBe("PALSU");
    expect(sumber.cariKunci).not.toHaveBeenCalled();
  });
});

describe("periksaKode", () => {
  it("kode diketik huruf kecil dengan spasi → dinormalkan lalu SAH", async () => {
    const sumber = sumberTiruan();
    const hasil = await periksaKode(sumber, `  ${kode.toLowerCase()} `);
    expect(hasil.status).toBe("SAH");
    expect(sumber.cariSertifikat).toHaveBeenCalledWith(kode);
  });

  it("payload di basis data diubah menjadi tidak kanonis → PALSU, kunci tidak dicari", async () => {
    const rusak = { ...catatan, payload: `${payloadTeks} ` };
    const sumber = sumberTiruan({ catatan: rusak });
    expect(await periksaKode(sumber, kode)).toEqual({
      status: "PALSU",
      alasan: "Payload tersimpan rusak atau tidak kanonis",
    });
    expect(sumber.cariKunci).not.toHaveBeenCalled();
  });
});
