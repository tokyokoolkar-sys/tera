import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { ambilKegiatan, daftarKegiatan, hapusKegiatan, ubahKegiatan } from "@/lib/layanan/kegiatan";
import { terbitkanSertifikat } from "@/lib/layanan/sertifikat";
import { buatKegiatanUji, buatPengguna, CITRA } from "./bantuan";

describe("CRUD kegiatan", () => {
  it("membuat, membaca, mengubah, lalu menghapus kegiatan tanpa sertifikat", async () => {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    const k = await buatKegiatanUji(andi);
    expect((await ambilKegiatan(andi.id, k.id)).nama).toBe("Seminar Keamanan Siber 2026");

    const ubah = await ubahKegiatan(andi.id, k.id, { lokasi: "Ruang 2.01" });
    expect(ubah.lokasi).toBe("Ruang 2.01");
    expect(ubah.nama).toBe("Seminar Keamanan Siber 2026");

    await hapusKegiatan(andi.id, k.id);
    expect(await daftarKegiatan(andi.id)).toHaveLength(0);
  });

  it("mode penuh mengosongkan field opsional yang tidak diisi", async () => {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    const k = await buatKegiatanUji(andi);
    await ubahKegiatan(andi.id, k.id, { deskripsi: "Ada isi", tanggalSelesai: "2026-10-15" });
    const penuh = await ubahKegiatan(
      andi.id,
      k.id,
      { nama: k.nama, kategori: "SEMINAR", lokasi: k.lokasi, tanggalMulai: "2026-10-14" },
      "penuh",
    );
    expect(penuh.deskripsi).toBeNull();
    expect(penuh.tanggalSelesai).toBeNull();
  });

  it("tanggal selesai sebelum tanggal mulai yang tersimpan ditolak saat PATCH sebagian", async () => {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    const k = await buatKegiatanUji(andi);
    await expect(ubahKegiatan(andi.id, k.id, { tanggalSelesai: "2026-10-01" })).rejects.toMatchObject({
      jenis: "VALIDASI",
      field: { tanggalSelesai: expect.any(String) },
    });
  });

  it("kegiatan yang masih memiliki sertifikat tidak dapat dihapus (KONFLIK)", async () => {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    const k = await buatKegiatanUji(andi);
    await terbitkanSertifikat(andi, k.id, CITRA);
    await expect(hapusKegiatan(andi.id, k.id)).rejects.toMatchObject({ jenis: "KONFLIK" });
    expect(await db.kegiatan.count()).toBe(1);
  });

  it("penerbit lain mendapat TIDAK_DITEMUKAN untuk membaca, mengubah, dan menghapus", async () => {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    const bunga = await buatPengguna("Bunga Lestari", "PENERBIT");
    const k = await buatKegiatanUji(bunga, "Pelatihan Next.js Dasar");
    await expect(ambilKegiatan(andi.id, k.id)).rejects.toMatchObject({ jenis: "TIDAK_DITEMUKAN" });
    await expect(ubahKegiatan(andi.id, k.id, { nama: "Diambil alih" })).rejects.toMatchObject({
      jenis: "TIDAK_DITEMUKAN",
    });
    await expect(hapusKegiatan(andi.id, k.id)).rejects.toMatchObject({ jenis: "TIDAK_DITEMUKAN" });
    await expect(terbitkanSertifikat(andi, k.id, CITRA)).rejects.toMatchObject({ jenis: "TIDAK_DITEMUKAN" });
    expect((await ambilKegiatan(bunga.id, k.id)).nama).toBe("Pelatihan Next.js Dasar");
  });
});
