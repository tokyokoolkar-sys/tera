import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { ringkasanPenerbit } from "@/lib/layanan/kegiatan";
import { cabutSertifikat, daftarSertifikat, sertifikatTerbaru, terbitkanSertifikat } from "@/lib/layanan/sertifikat";
import { buatKegiatanUji, buatPengguna, CITRA } from "./bantuan";

// Data dasbor (Modul 14). Ringkasan dan daftar "terbaru" diubah demi performa (satu groupBy menggantikan dua
// count, LIMIT di basis data menggantikan slice di halaman); uji ini mengunci hasilnya agar sama seperti sebelumnya.

/** Menerbitkan n sertifikat lalu memberi waktu terbit yang berbeda dan berurutan, agar urutan tidak bergantung pada
 *  milidetik yang kebetulan sama. Tanda tangan tidak diperiksa di daftar, jadi mengubah waktu di sini aman. */
async function terbitkanBerurutan(penerbit: Awaited<ReturnType<typeof buatPengguna>>, kegiatanId: string, n: number) {
  const hasil: string[] = [];
  for (let i = 0; i < n; i++) {
    const s = await terbitkanSertifikat(penerbit, kegiatanId, { ...CITRA, namaPenerima: `Peserta ${i}` });
    await db.sertifikat.update({
      where: { id: s.id },
      data: { diterbitkanPada: new Date(Date.UTC(2026, 9, 1, 8, 0, i)) },
    });
    hasil.push(s.id);
  }
  return hasil;
}

describe("ringkasan dasbor penerbit", () => {
  it("menghitung kegiatan, sertifikat terbit, dan dicabut hanya milik penerbit itu", async () => {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    const bunga = await buatPengguna("Bunga Lestari", "PENERBIT");
    const kegiatanA = await buatKegiatanUji(andi, "Seminar A");
    await buatKegiatanUji(andi, "Seminar B");
    const kegiatanB = await buatKegiatanUji(bunga, "Seminar Bunga");
    const [pertama] = await terbitkanBerurutan(andi, kegiatanA.id, 3);
    await terbitkanBerurutan(bunga, kegiatanB.id, 2);
    await cabutSertifikat(andi, pertama, "Salah nama");

    const r = await ringkasanPenerbit(andi.id);
    expect(r).toMatchObject({ kegiatan: 2, terbit: 2, dicabut: 1 });
    expect(r.kunciAktif).toEqual(expect.any(String));

    const kosong = await ringkasanPenerbit((await buatPengguna("Eko Baru", "PENERBIT")).id);
    expect(kosong).toEqual({ kegiatan: 0, terbit: 0, dicabut: 0, kunciAktif: null });
  });
});

describe("sertifikat terbaru di dasbor", () => {
  it("penerbit: n teratas sama dengan n pertama daftar lengkap, terbaru dulu, hanya miliknya", async () => {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    const bunga = await buatPengguna("Bunga Lestari", "PENERBIT");
    const ids = await terbitkanBerurutan(andi, (await buatKegiatanUji(andi)).id, 5);
    await terbitkanBerurutan(bunga, (await buatKegiatanUji(bunga)).id, 2);

    const terbaru = await sertifikatTerbaru(andi, 3);
    expect(terbaru.map((s) => s.id)).toEqual([ids[4], ids[3], ids[2]]);
    expect(terbaru.map((s) => s.id)).toEqual((await daftarSertifikat(andi)).slice(0, 3).map((s) => s.id));
    expect(terbaru[0].kegiatan.penerbit.name).toBe("Andi Pratama");
  });

  it("sertifikat menyimpan penerbit kegiatannya; salinan yang keliru menyembunyikan baris, tidak membocorkannya", async () => {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    const bunga = await buatPengguna("Bunga Lestari", "PENERBIT");
    const [id] = await terbitkanBerurutan(andi, (await buatKegiatanUji(andi)).id, 1);
    expect((await db.sertifikat.findUniqueOrThrow({ where: { id } })).penerbitId).toBe(andi.id);

    // Simulasi kesalahan data: salinan penerbitId menunjuk Bunga, padahal kegiatannya milik Andi.
    await db.sertifikat.update({ where: { id }, data: { penerbitId: bunga.id } });
    expect(await sertifikatTerbaru(bunga, 10)).toHaveLength(0);
    expect(await daftarSertifikat(bunga)).toHaveLength(0);
    expect(await sertifikatTerbaru(andi, 10)).toHaveLength(0);
  });

  it("penerima: hanya sertifikat untuk emailnya; email belum terverifikasi tidak melihat apa pun", async () => {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    await terbitkanBerurutan(andi, (await buatKegiatanUji(andi)).id, 2);
    const citra = await buatPengguna("Citra Dewi", "PENERIMA", { email: CITRA.emailPenerima });
    const tamu = await buatPengguna("Citra Palsu", "PENERIMA", { email: "citra.lain@tera.test", terverifikasi: false });

    expect(await sertifikatTerbaru(citra, 10)).toHaveLength(2);
    expect(await sertifikatTerbaru(tamu, 10)).toHaveLength(0);
  });
});
