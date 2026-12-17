import { describe, expect, it } from "vitest";
import { sumberVerifikasi } from "@/lib/data/sumber-verifikasi";
import { db } from "@/lib/db";
import { GalatDekripsi } from "@/lib/kripto/aead";
import { cabutKunci, kunciAktifUntukTanda, rotasiKunci } from "@/lib/layanan/kunci";
import { dekripsiEmail, indeksEmail } from "@/lib/layanan/rahasia";
import {
  ambilSertifikat,
  berkasSertifikat,
  cabutSertifikat,
  daftarSertifikat,
  koreksiSertifikat,
  terbitkanSertifikat,
} from "@/lib/layanan/sertifikat";
import { periksaBerkas, periksaKode } from "@/lib/sertifikat/periksa";
import { buatKegiatanUji, buatPengguna, CITRA } from "./bantuan";

async function siapkan() {
  const andi = await buatPengguna("Andi Pratama", "PENERBIT");
  const kegiatan = await buatKegiatanUji(andi);
  const sertifikat = await terbitkanSertifikat(andi, kegiatan.id, CITRA);
  return { andi, kegiatan, sertifikat };
}

describe("penerbitan dan verifikasi", () => {
  it("sertifikat yang baru terbit diperiksa SAH lewat kode dan lewat berkas", async () => {
    const { andi, sertifikat } = await siapkan();
    expect((await periksaKode(sumberVerifikasi, sertifikat.kode)).status).toBe("SAH");
    const { berkas } = await berkasSertifikat(andi, sertifikat.id);
    expect((await periksaBerkas(sumberVerifikasi, JSON.stringify(berkas))).status).toBe("SAH");
  });

  it("email tersimpan sebagai ciphertext, bukan teks asli, dan dapat didekripsi kembali", async () => {
    const { sertifikat } = await siapkan();
    const baris = await db.sertifikat.findUniqueOrThrow({ where: { id: sertifikat.id } });
    expect(baris.emailTerenkripsi).toMatch(/^v1\./);
    expect(baris.emailTerenkripsi).not.toContain("citra");
    expect(baris.emailIndeks).toBe(indeksEmail("CITRA@tera.test"));
    expect(dekripsiEmail(baris.id, baris.emailTerenkripsi)).toBe("citra@tera.test");
  });

  it("berkas tidak memuat email penerima", async () => {
    const { andi, sertifikat } = await siapkan();
    const { berkas } = await berkasSertifikat(andi, sertifikat.id);
    expect(JSON.stringify(berkas)).not.toContain("@");
  });

  it("ciphertext email yang dipindah ke baris lain gagal didekripsi (AAD mengikat id)", async () => {
    const { andi, kegiatan, sertifikat } = await siapkan();
    const lain = await terbitkanSertifikat(andi, kegiatan.id, { ...CITRA, emailPenerima: "eko@tera.test" });
    const asal = await db.sertifikat.findUniqueOrThrow({ where: { id: sertifikat.id } });
    expect(() => dekripsiEmail(lain.id, asal.emailTerenkripsi)).toThrow(GalatDekripsi);
  });
});

describe("pemalsuan", () => {
  it("nama yang diubah langsung di basis data → PALSU", async () => {
    const { sertifikat } = await siapkan();
    await db.sertifikat.update({ where: { id: sertifikat.id }, data: { namaPenerima: "Mallory" } });
    expect((await periksaKode(sumberVerifikasi, sertifikat.kode)).status).toBe("PALSU");
  });

  it("payload tersimpan yang diubah tanpa tanda tangan baru → PALSU", async () => {
    const { sertifikat } = await siapkan();
    const baris = await db.sertifikat.findUniqueOrThrow({ where: { id: sertifikat.id } });
    await db.sertifikat.update({
      where: { id: sertifikat.id },
      data: { payload: baris.payload.replace("PESERTA", "PEMENANG"), peran: "PEMENANG" },
    });
    expect((await periksaKode(sumberVerifikasi, sertifikat.kode)).status).toBe("PALSU");
  });

  it("berkas yang satu karakternya diubah → PALSU", async () => {
    const { andi, sertifikat } = await siapkan();
    const { berkas } = await berkasSertifikat(andi, sertifikat.id);
    const ubah = { ...berkas, payload: berkas.payload.replace("Citra Dewi", "Citra Dewa") };
    expect((await periksaBerkas(sumberVerifikasi, JSON.stringify(ubah))).status).toBe("PALSU");
  });
});

describe("koreksi dan pencabutan", () => {
  it("koreksi menandatangani ulang: berkas lama TIDAK_SAH, kode tetap SAH dengan nama baru", async () => {
    const { andi, sertifikat } = await siapkan();
    const lama = (await berkasSertifikat(andi, sertifikat.id)).berkas;
    await koreksiSertifikat(andi, sertifikat.id, { namaPenerima: "Citra Dewi Lestari" });

    const hasilLama = await periksaBerkas(sumberVerifikasi, JSON.stringify(lama));
    expect(hasilLama.status).toBe("TIDAK_SAH");
    const hasilKode = await periksaKode(sumberVerifikasi, sertifikat.kode);
    expect(hasilKode.status).toBe("SAH");
    expect(hasilKode.status === "SAH" && hasilKode.payload.penerima.nama).toBe("Citra Dewi Lestari");
  });

  it("sertifikat dicabut → DICABUT beserta alasan; mencabut dua kali → KONFLIK", async () => {
    const { andi, sertifikat } = await siapkan();
    await cabutSertifikat(andi, sertifikat.id, "Salah peran");
    const hasil = await periksaKode(sumberVerifikasi, sertifikat.kode);
    expect(hasil.status).toBe("DICABUT");
    expect(hasil.status === "DICABUT" && hasil.alasan).toBe("Salah peran");
    await expect(cabutSertifikat(andi, sertifikat.id, "Lagi")).rejects.toMatchObject({ jenis: "KONFLIK" });
  });
});

describe("siklus hidup kunci", () => {
  it("setelah rotasi, sertifikat lama tetap SAH dan sertifikat baru memakai kid baru", async () => {
    const { andi, kegiatan, sertifikat } = await siapkan();
    const baru = await rotasiKunci(andi.id);
    const sesudah = await terbitkanSertifikat(andi, kegiatan.id, { ...CITRA, emailPenerima: "eko@tera.test" });

    expect(sesudah.kunciId).toBe(baru.id);
    expect(sesudah.kunciId).not.toBe(sertifikat.kunciId);
    expect((await periksaKode(sumberVerifikasi, sertifikat.kode)).status).toBe("SAH");
    expect((await periksaKode(sumberVerifikasi, sesudah.kode)).status).toBe("SAH");
    const status = await db.kunciTanda.findMany({ where: { pemilikId: andi.id }, select: { status: true } });
    expect(status.map((k) => k.status).sort()).toEqual(["AKTIF", "NONAKTIF"]);
  });

  it("kunci dicabut sejak sebelum terbit → TIDAK_SAH; terbit sebelum waktu bocor → SAH dengan catatan", async () => {
    const { andi, kegiatan, sertifikat: awal } = await siapkan();
    await new Promise((r) => setTimeout(r, 20));
    const batas = new Date();
    await new Promise((r) => setTimeout(r, 20));
    const akhir = await terbitkanSertifikat(andi, kegiatan.id, { ...CITRA, emailPenerima: "eko@tera.test" });

    await cabutKunci(andi.id, awal.kunciId, { alasan: "Laptop panitia hilang", sejak: batas.toISOString() });

    const hasilAwal = await periksaKode(sumberVerifikasi, awal.kode);
    expect(hasilAwal.status).toBe("SAH");
    expect(hasilAwal.status === "SAH" && hasilAwal.catatanKunci).toBeTruthy();
    expect((await periksaKode(sumberVerifikasi, akhir.kode)).status).toBe("TIDAK_SAH");
  });

  it("manfaat penanganan kompromi (sebelum → sesudah): sertifikat penyusup tak terbedakan sebelum pencabutan, TIDAK_SAH sesudahnya; yang sah tetap SAH dan penerbit dapat lanjut dengan kunci baru", async () => {
    const { andi, kegiatan, sertifikat: sah } = await siapkan();
    await new Promise((r) => setTimeout(r, 20));
    const waktuBocor = new Date();
    await new Promise((r) => setTimeout(r, 20));
    // Penyusup memakai akun/kunci Andi yang bocor untuk menerbitkan sertifikat palsu.
    const penyusup = await terbitkanSertifikat(andi, kegiatan.id, {
      namaPenerima: "Penyusup",
      emailPenerima: "penyusup@tera.test",
      peran: "PEMENANG",
    });

    // SEBELUM fitur dipakai: pemeriksa tidak dapat membedakan keduanya.
    expect((await periksaKode(sumberVerifikasi, sah.kode)).status).toBe("SAH");
    expect((await periksaKode(sumberVerifikasi, penyusup.kode)).status).toBe("SAH");

    await cabutKunci(andi.id, sah.kunciId, { alasan: "Akun panitia dibobol", sejak: waktuBocor.toISOString() });

    // SESUDAH: hanya sertifikat dalam jendela kompromi yang gugur.
    const hasilSah = await periksaKode(sumberVerifikasi, sah.kode);
    expect(hasilSah.status).toBe("SAH");
    expect(hasilSah.status === "SAH" && hasilSah.catatanKunci).toMatch(/sudah dicabut/);
    const hasilPenyusup = await periksaKode(sumberVerifikasi, penyusup.kode);
    expect(hasilPenyusup.status).toBe("TIDAK_SAH");
    expect("alasan" in hasilPenyusup && hasilPenyusup.alasan).toMatch(/bocor sejak/);

    // Penerbitan berikutnya otomatis memakai kunci baru dan sah.
    const baru = await terbitkanSertifikat(andi, kegiatan.id, { ...CITRA, emailPenerima: "fajar@tera.test" });
    expect(baru.kunciId).not.toBe(sah.kunciId);
    expect((await periksaKode(sumberVerifikasi, baru.kode)).status).toBe("SAH");
  });

  it("pemulihan: sertifikat sah yang terbit dalam jendela kompromi ditandatangani ulang tanpa mengubah isi → SAH dengan kunci baru", async () => {
    const { andi, kegiatan, sertifikat: awal } = await siapkan();
    await new Promise((r) => setTimeout(r, 20));
    const waktuBocor = new Date();
    await new Promise((r) => setTimeout(r, 20));
    const dalamJendela = await terbitkanSertifikat(andi, kegiatan.id, { ...CITRA, emailPenerima: "gita@tera.test" });
    await cabutKunci(andi.id, awal.kunciId, { alasan: "Akun panitia dibobol", sejak: waktuBocor.toISOString() });
    expect((await periksaKode(sumberVerifikasi, dalamJendela.kode)).status).toBe("TIDAK_SAH");

    const pulih = await koreksiSertifikat(andi, dalamJendela.id, {});
    expect(pulih.kunciId).not.toBe(awal.kunciId);
    expect(pulih.namaPenerima).toBe(dalamJendela.namaPenerima);
    expect((await periksaKode(sumberVerifikasi, dalamJendela.kode)).status).toBe("SAH");
  });

  it("kunci yang sudah dicabut tidak dapat dicabut lagi (KONFLIK) dan waktu bocor di masa depan ditolak", async () => {
    const { andi, sertifikat } = await siapkan();
    const besok = new Date(Date.now() + 86_400_000).toISOString();
    await expect(cabutKunci(andi.id, sertifikat.kunciId, { alasan: "Uji masa depan", sejak: besok })).rejects.toMatchObject({
      jenis: "VALIDASI",
    });
    await cabutKunci(andi.id, sertifikat.kunciId, { alasan: "Bocor" });
    await expect(cabutKunci(andi.id, sertifikat.kunciId, { alasan: "Bocor lagi" })).rejects.toMatchObject({
      jenis: "KONFLIK",
    });
  });

  it("indeks unik parsial: satu penerbit tidak dapat memiliki dua kunci AKTIF", async () => {
    const { sertifikat } = await siapkan();
    const kunci = await db.kunciTanda.findUniqueOrThrow({ where: { id: sertifikat.kunciId } });
    await expect(
      db.kunciTanda.create({ data: { ...kunci, id: "kt_aaaaaaaaaaaaaaaa", dibuatPada: new Date() } }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("penerbitan pertama yang bersamaan tetap menghasilkan satu kunci aktif", async () => {
    const bunga = await buatPengguna("Bunga Lestari", "PENERBIT");
    const hasil = await Promise.all(Array.from({ length: 5 }, () => kunciAktifUntukTanda(bunga.id)));
    expect(new Set(hasil.map((k) => k.id)).size).toBe(1);
    expect(await db.kunciTanda.count({ where: { pemilikId: bunga.id, status: "AKTIF" } })).toBe(1);
  });

  it("kunci privat tersimpan terbungkus dan terikat pada pemiliknya", async () => {
    const { sertifikat } = await siapkan();
    const kunci = await db.kunciTanda.findUniqueOrThrow({ where: { id: sertifikat.kunciId } });
    expect(kunci.kunciPrivatTerbungkus).toMatch(/^v1\./);
    // Baris kunci yang dipindah ke pemilik lain tidak dapat dibuka (AAD memuat pemilikId).
    const mallory = await buatPengguna("Mallory", "PENERBIT");
    await db.kunciTanda.update({ where: { id: kunci.id }, data: { pemilikId: mallory.id } });
    await expect(kunciAktifUntukTanda(mallory.id)).rejects.toThrow(GalatDekripsi);
  });
});

describe("kepemilikan", () => {
  it("penerbit lain tidak dapat melihat, mengoreksi, atau mencabut sertifikat Andi (TIDAK_DITEMUKAN)", async () => {
    const { sertifikat } = await siapkan();
    const bunga = await buatPengguna("Bunga Lestari", "PENERBIT");
    await expect(ambilSertifikat(bunga, sertifikat.id)).rejects.toMatchObject({ jenis: "TIDAK_DITEMUKAN" });
    await expect(koreksiSertifikat(bunga, sertifikat.id, { namaPenerima: "Bunga" })).rejects.toMatchObject({
      jenis: "TIDAK_DITEMUKAN",
    });
    await expect(cabutSertifikat(bunga, sertifikat.id, "Bukan milik saya")).rejects.toMatchObject({
      jenis: "TIDAK_DITEMUKAN",
    });
    expect(await daftarSertifikat(bunga)).toHaveLength(0);
  });

  it("penerima hanya melihat sertifikat untuk emailnya, dan hanya bila email terverifikasi", async () => {
    const { andi, kegiatan } = await siapkan();
    await terbitkanSertifikat(andi, kegiatan.id, { ...CITRA, namaPenerima: "Dedi Kurniawan", emailPenerima: "dedi@tera.test" });
    const citra = await buatPengguna("Citra Dewi", "PENERIMA", { email: "citra@tera.test" });
    const palsu = await buatPengguna("Citra Palsu", "PENERIMA", { email: "citra2@tera.test", terverifikasi: false });
    const belum = { ...palsu, email: "citra@tera.test" };

    const milikCitra = await daftarSertifikat(citra);
    expect(milikCitra.map((s) => s.namaPenerima)).toEqual(["Citra Dewi"]);
    expect(await daftarSertifikat(belum)).toHaveLength(0);
  });

  it("id yang bukan UUID diperlakukan sebagai TIDAK_DITEMUKAN, bukan galat basis data", async () => {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    await expect(ambilSertifikat(andi, "abc' OR 1=1 --")).rejects.toMatchObject({ jenis: "TIDAK_DITEMUKAN" });
  });
});
