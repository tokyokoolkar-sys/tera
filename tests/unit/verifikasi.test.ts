import { describe, expect, it } from "vitest";
import { buatKid, buatKodeSertifikat } from "@/lib/kripto/acak";
import { kanonis } from "@/lib/kripto/kanonik";
import { buatPasanganKunci, tandatangani } from "@/lib/kripto/tanda";
import { bacaPayload, susunPayload, type PayloadSertifikat } from "@/lib/sertifikat/payload";
import { nilaiSertifikat, type DataKunci, type DataSertifikat } from "@/lib/sertifikat/verifikasi";

const pasangan = buatPasanganKunci();
const kid = buatKid();
const terbit = new Date("2026-11-21T02:00:00.000Z");

const isi: Omit<PayloadSertifikat, "v"> = {
  kode: buatKodeSertifikat(),
  kid,
  diterbitkan: terbit.toISOString(),
  peran: "PESERTA",
  penerima: { nama: "Citra Dewi" },
  kegiatan: {
    id: "0193f5a2-7c4e-7a10-9b1d-2f6a5b1c9d10",
    nama: "Seminar Keamanan Siber 2026",
    kategori: "SEMINAR",
    tanggal: "2026-11-20",
  },
  penerbit: { id: "penerbit-andi", nama: "Andi Pratama" },
};
const payloadTeks = susunPayload(isi);
const tandaTangan = tandatangani(pasangan.kunciPrivat, payloadTeks);

const kunciAktif: DataKunci = { id: kid, kunciPublik: pasangan.kunciPublik, status: "AKTIF", dicabutSejak: null };
const catatan: DataSertifikat = {
  kode: isi.kode,
  payload: payloadTeks,
  tandaTangan,
  status: "TERBIT",
  alasanCabut: null,
  dicabutPada: null,
  namaPenerima: "Citra Dewi",
  peran: "PESERTA",
  kegiatanId: isi.kegiatan.id,
  kunciId: kid,
  diterbitkanPada: terbit,
};

function nilai(ubah: { payloadTeks?: string; tandaTangan?: string; kunci?: DataKunci | null; catatan?: DataSertifikat | null }) {
  const teks = ubah.payloadTeks ?? payloadTeks;
  const baca = bacaPayload(teks);
  if (!baca.ok) throw new Error(baca.alasan);
  return nilaiSertifikat({
    payloadTeks: teks,
    payload: baca.payload,
    tandaTangan: ubah.tandaTangan ?? tandaTangan,
    kunci: ubah.kunci === undefined ? kunciAktif : ubah.kunci,
    catatan: ubah.catatan === undefined ? catatan : ubah.catatan,
  });
}

describe("nilaiSertifikat", () => {
  it("sertifikat utuh dengan kunci aktif bernilai SAH", () => {
    expect(nilai({})).toMatchObject({ status: "SAH", catatanKunci: null });
  });

  it("nama penerima pada berkas diubah (payload tetap kanonis) → PALSU", () => {
    const diubah = kanonis({ ...JSON.parse(payloadTeks), penerima: { nama: "Cintra Dewi" } });
    expect(nilai({ payloadTeks: diubah })).toMatchObject({ status: "PALSU" });
  });

  it("kid tidak dikenal → PALSU", () => {
    expect(nilai({ kunci: null })).toMatchObject({ status: "PALSU", alasan: "Kunci penanda tangan tidak dikenal" });
  });

  it("ditandatangani kunci lain yang mengaku memakai kid ini → PALSU", () => {
    const palsu = tandatangani(buatPasanganKunci().kunciPrivat, payloadTeks);
    expect(nilai({ tandaTangan: palsu })).toMatchObject({ status: "PALSU" });
  });

  it("nama di basis data diubah orang dalam tanpa tanda tangan baru → PALSU", () => {
    expect(nilai({ catatan: { ...catatan, namaPenerima: "Mallory" } })).toMatchObject({ status: "PALSU" });
  });

  it("berkas versi lama (penerbit sudah mengoreksi dan menandatangani ulang) → TIDAK_SAH", () => {
    const koreksi = kanonis({ ...JSON.parse(payloadTeks), penerima: { nama: "Citra Dewi Lestari" } });
    const catatanBaru = {
      ...catatan,
      payload: koreksi,
      tandaTangan: tandatangani(pasangan.kunciPrivat, koreksi),
      namaPenerima: "Citra Dewi Lestari",
    };
    const hasil = nilai({ catatan: catatanBaru });
    expect(hasil.status).toBe("TIDAK_SAH");
    expect(hasil.status === "TIDAK_SAH" && hasil.alasan).toMatch(/versi lama/);
  });

  it("tanda tangan sah tetapi tidak tercatat (dihapus atau dibuat dengan kunci curian) → TIDAK_SAH", () => {
    expect(nilai({ catatan: null })).toMatchObject({ status: "TIDAK_SAH" });
  });

  it("kunci dicabut sejak sebelum sertifikat terbit → TIDAK_SAH", () => {
    const dicabut = { ...kunciAktif, status: "DICABUT" as const, dicabutSejak: new Date("2026-11-01T00:00:00Z") };
    expect(nilai({ kunci: dicabut })).toMatchObject({ status: "TIDAK_SAH" });
  });

  it("kunci dicabut setelah sertifikat terbit → tetap SAH dengan catatan", () => {
    const dicabut = { ...kunciAktif, status: "DICABUT" as const, dicabutSejak: new Date("2026-12-01T00:00:00Z") };
    const hasil = nilai({ kunci: dicabut });
    expect(hasil.status).toBe("SAH");
    expect(hasil.status === "SAH" && hasil.catatanKunci).toMatch(/sudah dicabut/);
  });

  it("kunci nonaktif hasil rotasi tetap memverifikasi sertifikat lama → SAH", () => {
    expect(nilai({ kunci: { ...kunciAktif, status: "NONAKTIF" } })).toMatchObject({ status: "SAH" });
  });

  it("sertifikat dicabut penerbit → DICABUT beserta alasannya", () => {
    const dicabut = { ...catatan, status: "DICABUT" as const, alasanCabut: "Nama ganda", dicabutPada: new Date() };
    expect(nilai({ catatan: dicabut })).toMatchObject({ status: "DICABUT", alasan: "Nama ganda" });
  });
});

describe("bacaPayload", () => {
  it("menolak payload yang tidak kanonis walau isinya sama", () => {
    const tidakKanonis = JSON.stringify(JSON.parse(payloadTeks), null, 2);
    expect(bacaPayload(tidakKanonis)).toMatchObject({ ok: false });
  });

  it("menolak versi lain dan kunci tambahan", () => {
    expect(bacaPayload(kanonis({ ...JSON.parse(payloadTeks), v: "tera/2" }))).toMatchObject({ ok: false });
    expect(bacaPayload(kanonis({ ...JSON.parse(payloadTeks), ekstra: "x" }))).toMatchObject({ ok: false });
  });
});
