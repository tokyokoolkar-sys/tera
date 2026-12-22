// Paginasi kursor pada daftar API (Modul 8): ?batas=1..100 (bawaan 50) dan ?setelah=<id baris terakhir>.
// Halaman berikutnya diumumkan di body (`berikutnya`) dan di header Link rel="next" (RFC 8288).

import { describe, expect, it } from "vitest";
import * as kegiatanId from "@/app/api/v1/kegiatan/[id]/route";
import * as sertifikatKegiatan from "@/app/api/v1/kegiatan/[id]/sertifikat/route";
import * as kegiatan from "@/app/api/v1/kegiatan/route";
import * as sertifikat from "@/app/api/v1/sertifikat/route";
import { masukSebagai, panggil } from "./http";

type Daftar = { data: { id: string; nama?: string; namaPenerima?: string }[]; berikutnya: string | null };
type Halaman = { status: number; isi: Daftar; link: string | null };
type HandlerGet<P> = Parameters<typeof panggil<P>>[0];

async function bacaDaftar<P>(handler: HandlerGet<P>, jalur: string, cookie: string, params?: P): Promise<Halaman> {
  const r = await panggil(handler, { jalur, cookie, params });
  return { status: r.status, isi: r.isi as Daftar, link: r.header.get("link") };
}

/** Mengikuti header Link rel="next" sampai habis; mengembalikan setiap halaman. */
async function ikutiSemua<P>(handler: HandlerGet<P>, jalur: string, cookie: string, params?: P): Promise<Halaman[]> {
  const halaman: Halaman[] = [];
  let berikut: string | null = jalur;
  while (berikut && halaman.length < 10) {
    const h: Halaman = await bacaDaftar(handler, berikut, cookie, params);
    halaman.push(h);
    berikut = h.link?.match(/^<([^>]+)>; rel="next"$/)?.[1] ?? null;
  }
  return halaman;
}

async function buatKegiatan(cookie: string, jumlah: number) {
  for (let i = 1; i <= jumlah; i++) {
    const tanggalMulai = `2026-10-${String(i).padStart(2, "0")}`;
    const r = await panggil(kegiatan.POST, {
      jalur: "/api/v1/kegiatan",
      metode: "POST",
      cookie,
      body: { nama: `Kegiatan ${i}`, kategori: "SEMINAR", lokasi: "Ruang 1", tanggalMulai },
    });
    expect(r.status).toBe(201);
  }
  return (await bacaDaftar(kegiatan.GET, "/api/v1/kegiatan", cookie)).isi.data;
}

async function terbitkan(cookie: string, kegiatanId: string, nama: string) {
  const r = await panggil(sertifikatKegiatan.POST, {
    jalur: `/api/v1/kegiatan/${kegiatanId}/sertifikat`,
    metode: "POST",
    cookie,
    params: { id: kegiatanId },
    body: { namaPenerima: nama, emailPenerima: `${nama.split(" ")[0].toLowerCase()}@tera.test`, peran: "PESERTA" },
  });
  expect(r.status).toBe(201);
}

describe("paginasi kursor", () => {
  it("lima kegiatan, batas=2 → tiga halaman lewat Link rel=next, tanpa duplikat atau yang terlewat", async () => {
    const andi = await masukSebagai("Andi Pratama", "PENERBIT");
    await buatKegiatan(andi.cookie, 5);
    const semua = (await bacaDaftar(kegiatan.GET, "/api/v1/kegiatan", andi.cookie)).isi;
    expect(semua.data).toHaveLength(5);
    expect(semua.berikutnya).toBeNull();

    const halaman = await ikutiSemua(kegiatan.GET, "/api/v1/kegiatan?batas=2", andi.cookie);
    expect(halaman.map((h) => h.isi.data.length)).toEqual([2, 2, 1]);
    expect(halaman.every((h) => h.status === 200)).toBe(true);
    const terakhir = halaman[0].isi.data[1].id;
    expect(halaman[0].isi.berikutnya).toBe(terakhir);
    expect(halaman[0].link).toBe(`</api/v1/kegiatan?batas=2&setelah=${terakhir}>; rel="next"`);
    expect(halaman[2].isi.berikutnya).toBeNull();
    expect(halaman[2].link).toBeNull();
    // Urutan sama dengan daftar tanpa paginasi: tanggal mulai terbaru lebih dulu.
    expect(halaman.flatMap((h) => h.isi.data.map((k) => k.id))).toEqual(semua.data.map((k) => k.id));
    expect(semua.data.map((k) => k.nama)).toEqual([5, 4, 3, 2, 1].map((i) => `Kegiatan ${i}`));
  });

  it.each([
    ["0", "Batas minimal 1"],
    ["101", "Batas maksimal 100"],
    ["abc", "Batas harus berupa angka"],
    ["2.5", "Batas harus bilangan bulat"],
  ])("batas=%s → 422 dengan galat pada field batas", async (batas, pesan) => {
    const andi = await masukSebagai("Andi Pratama", "PENERBIT");
    const r = await panggil(kegiatan.GET, { jalur: `/api/v1/kegiatan?batas=${batas}`, cookie: andi.cookie });
    expect(r.status).toBe(422);
    expect(r.header.get("content-type")).toBe("application/problem+json");
    expect(r.isi).toMatchObject({ status: 422, errors: [{ field: "batas", pesan }] });
  });

  it("setelah bukan UUID, UUID acak, atau id kegiatan penerbit lain → 422 pada field setelah", async () => {
    const andi = await masukSebagai("Andi Pratama", "PENERBIT");
    const bunga = await masukSebagai("Bunga Lestari", "PENERBIT");
    const [milikBunga] = await buatKegiatan(bunga.cookie, 1);

    for (const setelah of ["bukan-uuid", "3f6c1a2e-0000-4000-8000-000000000000", milikBunga.id]) {
      const r = await panggil(kegiatan.GET, { jalur: `/api/v1/kegiatan?setelah=${setelah}`, cookie: andi.cookie });
      expect(r.status, setelah).toBe(422);
      expect(r.isi).toMatchObject({ errors: [{ field: "setelah" }] });
    }
  });

  it("sertifikat: ?cari dipertahankan di Link; kursor dari pencarian lain ditolak", async () => {
    const andi = await masukSebagai("Andi Pratama", "PENERBIT");
    const [k] = await buatKegiatan(andi.cookie, 1);
    for (const nama of ["Citra Dewi", "Dewi Anggraini", "Rina Dewi", "Eko Saputra"]) {
      await terbitkan(andi.cookie, k.id, nama);
    }

    const halaman = await ikutiSemua(sertifikat.GET, "/api/v1/sertifikat?cari=dewi&batas=2", andi.cookie);
    expect(halaman.map((h) => h.isi.data.length)).toEqual([2, 1]);
    expect(halaman[0].link).toMatch(/^<\/api\/v1\/sertifikat\?cari=dewi&batas=2&setelah=[0-9a-f-]{36}>; rel="next"$/);
    const nama = halaman.flatMap((h) => h.isi.data.map((s) => s.namaPenerima));
    expect(nama.sort()).toEqual(["Citra Dewi", "Dewi Anggraini", "Rina Dewi"]);

    const [eko] = (await bacaDaftar(sertifikat.GET, "/api/v1/sertifikat?cari=eko", andi.cookie)).isi.data;
    const silang = await bacaDaftar(sertifikat.GET, `/api/v1/sertifikat?cari=dewi&setelah=${eko.id}`, andi.cookie);
    expect(silang.status).toBe(422);
  });

  it("sertifikat satu kegiatan: batas=1 → satu per halaman sampai habis", async () => {
    const andi = await masukSebagai("Andi Pratama", "PENERBIT");
    const [k] = await buatKegiatan(andi.cookie, 1);
    for (const nama of ["Citra Dewi", "Eko Saputra"]) await terbitkan(andi.cookie, k.id, nama);

    const jalur = `/api/v1/kegiatan/${k.id}/sertifikat?batas=1`;
    const halaman = await ikutiSemua(sertifikatKegiatan.GET, jalur, andi.cookie, { id: k.id });
    expect(halaman.map((h) => h.isi.data.length)).toEqual([1, 1]);
    expect(halaman[1].isi.berikutnya).toBeNull();
  });
});

describe("paginasi kursor: urutan seri dan perubahan di antara dua halaman", () => {
  const id = (h: Halaman) => h.isi.data.map((k) => k.id);

  async function tambah(cookie: string, nama: string, tanggalMulai: string) {
    const body = { nama, kategori: "SEMINAR", lokasi: "Ruang 1", tanggalMulai };
    const r = await panggil(kegiatan.POST, { jalur: "/api/v1/kegiatan", metode: "POST", cookie, body });
    expect(r.status).toBe(201);
  }

  async function hapus(cookie: string, idKegiatan: string) {
    const jalur = `/api/v1/kegiatan/${idKegiatan}`;
    const r = await panggil(kegiatanId.DELETE, { jalur, metode: "DELETE", cookie, params: { id: idKegiatan } });
    expect(r.status).toBe(204);
  }

  it("tanggal mulai sama, batas=1 → empat halaman; id memecah seri tanpa duplikat", async () => {
    const andi = await masukSebagai("Andi Pratama", "PENERBIT");
    for (let i = 1; i <= 4; i++) await tambah(andi.cookie, `Kegiatan Kembar ${i}`, "2026-10-01");
    const semua = id(await bacaDaftar(kegiatan.GET, "/api/v1/kegiatan", andi.cookie));

    const halaman = await ikutiSemua(kegiatan.GET, "/api/v1/kegiatan?batas=1", andi.cookie);
    expect(halaman.map((h) => h.isi.data.length)).toEqual([1, 1, 1, 1]);
    // Di dalam seri, urutan menurun menurut id (urutan byte UUID sama dengan urutan teks heksadesimal huruf kecil).
    expect(halaman.flatMap(id)).toEqual([...semua].sort().reverse());
  });

  it("baris sebelum kursor dihapus lalu baris baru ditambah → halaman 2 tetap baris sesudah kursor", async () => {
    const andi = await masukSebagai("Andi Pratama", "PENERBIT");
    const awal = await buatKegiatan(andi.cookie, 5); // Kegiatan 5, 4, 3, 2, 1
    const h1 = await bacaDaftar(kegiatan.GET, "/api/v1/kegiatan?batas=2", andi.cookie);
    expect(id(h1)).toEqual([awal[0].id, awal[1].id]);
    const lanjut = `/api/v1/kegiatan?batas=2&setelah=${h1.isi.berikutnya}`;

    // OFFSET 2 sesudah penghapusan ini akan memberi Kegiatan 2 dan 1: Kegiatan 3 terlewat.
    await hapus(andi.cookie, awal[0].id);
    expect(id(await bacaDaftar(kegiatan.GET, lanjut, andi.cookie))).toEqual([awal[2].id, awal[3].id]);

    // OFFSET 2 sesudah penambahan ini akan memberi Kegiatan 4 lagi: terulang.
    await tambah(andi.cookie, "Kegiatan Terbaru", "2026-11-01");
    expect(id(await bacaDaftar(kegiatan.GET, lanjut, andi.cookie))).toEqual([awal[2].id, awal[3].id]);
  });

  it("baris kursor sendiri dihapus → 422 pada field setelah; klien mulai lagi dari halaman pertama", async () => {
    const andi = await masukSebagai("Andi Pratama", "PENERBIT");
    await buatKegiatan(andi.cookie, 3);
    const h1 = await bacaDaftar(kegiatan.GET, "/api/v1/kegiatan?batas=2", andi.cookie);
    const kursor = h1.isi.berikutnya ?? "";
    await hapus(andi.cookie, kursor);

    const r = await panggil(kegiatan.GET, { jalur: `/api/v1/kegiatan?batas=2&setelah=${kursor}`, cookie: andi.cookie });
    expect(r.status).toBe(422);
    expect(r.isi).toMatchObject({ errors: [{ field: "setelah" }] });
    expect(id(await bacaDaftar(kegiatan.GET, "/api/v1/kegiatan?batas=2", andi.cookie))).toHaveLength(2);
  });
});
