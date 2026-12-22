import { afterEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import * as tanda from "@/lib/kripto/tanda";
import { hapusKegiatan, ubahKegiatan } from "@/lib/layanan/kegiatan";
import { rotasiKunci } from "@/lib/layanan/kunci";
import { cabutSertifikat, hapusSertifikat, terbitkanSertifikat } from "@/lib/layanan/sertifikat";
import { buatKegiatanUji, buatPengguna, CITRA } from "./bantuan";

// Modul 6: constraint basis data sebagai penjaga terakhir, dan transaksi yang dibatalkan seluruhnya.
// Celah yang diuji ada di antara pemeriksaan kepemilikan (findFirst) dan penulisan; uji menyisipkan perubahan tepat
// di celah itu agar hasilnya pasti, bukan bergantung pada waktu.

vi.mock("@/lib/kripto/tanda", async (asli) => {
  const modul = await asli<typeof import("@/lib/kripto/tanda")>();
  return { ...modul, buatPasanganKunci: vi.fn(modul.buatPasanganKunci) };
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** findFirst berikutnya pada delegasi model menjalankan `sisipan` setelah membaca, sebelum layanan menulis. */
function sisipkanSetelahBaca(delegasi: { findFirst: (...a: never[]) => unknown }, sisipan: () => Promise<unknown>) {
  const asli = delegasi.findFirst.bind(delegasi);
  vi.spyOn(delegasi, "findFirst").mockImplementationOnce((async (...argumen: never[]) => {
    const hasil = await asli(...argumen);
    await sisipan();
    return hasil;
  }) as never);
}

describe("ON DELETE RESTRICT", () => {
  it("DELETE kegiatan yang masih punya sertifikat ditolak basis data (P2003); kedua baris utuh", async () => {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    const k = await buatKegiatanUji(andi);
    await terbitkanSertifikat(andi, k.id, CITRA, { beritahu: false });

    await expect(db.kegiatan.delete({ where: { id: k.id } })).rejects.toMatchObject({ code: "P2003" });
    expect(await db.kegiatan.count({ where: { id: k.id } })).toBe(1);
    expect(await db.sertifikat.count({ where: { kegiatanId: k.id } })).toBe(1);
  });

  it("sertifikat yang terbit setelah pemeriksaan jumlah: hapusKegiatan menjawab KONFLIK, bukan galat mentah", async () => {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    const k = await buatKegiatanUji(andi);
    // Pemeriksaan melihat 0 sertifikat; sertifikat terbit tepat sebelum DELETE (mis. dari tab lain).
    sisipkanSetelahBaca(db.kegiatan, () => terbitkanSertifikat(andi, k.id, CITRA, { beritahu: false }));

    await expect(hapusKegiatan(andi.id, k.id)).rejects.toMatchObject({ jenis: "KONFLIK" });
    expect(await db.kegiatan.count({ where: { id: k.id } })).toBe(1);
  });
});

describe("baris hilang di tengah jalan (P2025)", () => {
  it("kegiatan dihapus dari tab lain saat sertifikat diterbitkan → TIDAK_DITEMUKAN, bukan P2003 mentah", async () => {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    const k = await buatKegiatanUji(andi);
    // Pemeriksaan kepemilikan menemukan kegiatan; kegiatan (tanpa sertifikat) dihapus tepat sebelum INSERT.
    sisipkanSetelahBaca(db.kegiatan, () => db.kegiatan.delete({ where: { id: k.id } }));

    await expect(terbitkanSertifikat(andi, k.id, CITRA, { beritahu: false })).rejects.toMatchObject({
      jenis: "TIDAK_DITEMUKAN",
    });
    expect(await db.sertifikat.count({ where: { kegiatanId: k.id } })).toBe(0);
  });

  it("kegiatan dihapus dari tab lain saat formulir ubah dikirim → TIDAK_DITEMUKAN", async () => {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    const k = await buatKegiatanUji(andi);
    sisipkanSetelahBaca(db.kegiatan, () => db.kegiatan.delete({ where: { id: k.id } }));

    await expect(ubahKegiatan(andi.id, k.id, { lokasi: "Ruang 2.01" })).rejects.toMatchObject({
      jenis: "TIDAK_DITEMUKAN",
    });
  });

  it("sertifikat dihapus dua kali bersamaan → yang kedua TIDAK_DITEMUKAN; begitu juga cabut setelah dihapus", async () => {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    const k = await buatKegiatanUji(andi);
    const s = await terbitkanSertifikat(andi, k.id, CITRA, { beritahu: false });

    sisipkanSetelahBaca(db.sertifikat, () => db.sertifikat.delete({ where: { id: s.id } }));
    await expect(hapusSertifikat(andi, s.id)).rejects.toMatchObject({ jenis: "TIDAK_DITEMUKAN" });

    const s2 = await terbitkanSertifikat(andi, k.id, CITRA, { beritahu: false });
    sisipkanSetelahBaca(db.sertifikat, () => db.sertifikat.delete({ where: { id: s2.id } }));
    await expect(cabutSertifikat(andi, s2.id, "Salah terbit")).rejects.toMatchObject({ jenis: "TIDAK_DITEMUKAN" });
  });
});

describe("transaksi rotasi kunci", () => {
  async function penerbitDenganKunci() {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    const k = await buatKegiatanUji(andi);
    await terbitkanSertifikat(andi, k.id, CITRA, { beritahu: false }); // membuat kunci pertama
    const [lama] = await db.kunciTanda.findMany({ where: { pemilikId: andi.id } });
    return { andi, lama };
  }

  it("langkah kedua gagal → langkah pertama dibatalkan: kunci lama tetap AKTIF, tidak ada kunci baru", async () => {
    const { andi, lama } = await penerbitDenganKunci();
    expect(lama.status).toBe("AKTIF");
    vi.mocked(tanda.buatPasanganKunci).mockImplementationOnce(() => {
      throw new Error("pembangkitan kunci gagal (disengaja)");
    });

    await expect(rotasiKunci(andi.id)).rejects.toThrow("pembangkitan kunci gagal (disengaja)");
    const sesudah = await db.kunciTanda.findMany({ where: { pemilikId: andi.id } });
    expect(sesudah).toHaveLength(1);
    expect(sesudah[0]).toMatchObject({ id: lama.id, status: "AKTIF", dinonaktifkanPada: null });
  });

  it("rotasi bersamaan: setiap penolakan berupa KONFLIK dan tetap tepat satu kunci AKTIF", async () => {
    const { andi } = await penerbitDenganKunci();
    const hasil = await Promise.allSettled(Array.from({ length: 4 }, () => rotasiKunci(andi.id)));

    for (const h of hasil) {
      if (h.status === "rejected") expect(h.reason).toMatchObject({ jenis: "KONFLIK" });
    }
    expect(hasil.some((h) => h.status === "fulfilled")).toBe(true);
    expect(await db.kunciTanda.count({ where: { pemilikId: andi.id, status: "AKTIF" } })).toBe(1);
  });
});
