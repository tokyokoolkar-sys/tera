// Modul 11, OWASP A01 (Broken Access Control / IDOR): penerbit lain mengubah kegiatan milik Andi
// lewat PATCH /api/v1/kegiatan/{id}. Pada cabang lab yang filter kepemilikannya dilepas, uji
// pertama gagal (status 200 dan nama berubah); di main harus 404 tanpa perubahan data.
// Bukti kedua keadaan: docs/praktikum/modul-11.md bagian 2.

import { describe, expect, it } from "vitest";
import * as kegiatanId from "@/app/api/v1/kegiatan/[id]/route";
import * as kegiatanSertifikat from "@/app/api/v1/kegiatan/[id]/sertifikat/route";
import * as kegiatan from "@/app/api/v1/kegiatan/route";
import { db } from "@/lib/db";
import { CITRA } from "./bantuan";
import { masukSebagai, panggil } from "./http";

const KEGIATAN = {
  nama: "Lokakarya Keamanan Web",
  kategori: "PELATIHAN",
  lokasi: "Laboratorium Komputer 2",
  tanggalMulai: "2026-12-10",
};

async function kegiatanMilikAndi() {
  const andi = await masukSebagai("Andi Pratama", "PENERBIT");
  const dibuat = await panggil(kegiatan.POST, { jalur: "/api/v1/kegiatan", metode: "POST", cookie: andi.cookie, body: KEGIATAN });
  expect(dibuat.status).toBe(201);
  return { andi, id: dibuat.isi.id as string };
}

describe("IDOR: PATCH /api/v1/kegiatan/{id}", () => {
  it("Bunga (penerbit lain) mengubah kegiatan milik Andi → 404 dan nama tidak berubah", async () => {
    const { id } = await kegiatanMilikAndi();
    const bunga = await masukSebagai("Bunga Lestari", "PENERBIT");
    const r = await panggil(kegiatanId.PATCH, {
      jalur: `/api/v1/kegiatan/${id}`,
      metode: "PATCH",
      cookie: bunga.cookie,
      body: { nama: "Diambil alih Bunga" },
      params: { id },
    });
    expect(r.status).toBe(404);
    expect(r.header.get("content-type")).toBe("application/problem+json");
    expect((await db.kegiatan.findUniqueOrThrow({ where: { id } })).nama).toBe(KEGIATAN.nama);
  });

  it("Andi mengubah kegiatannya sendiri → 200 dan nama berubah", async () => {
    const { andi, id } = await kegiatanMilikAndi();
    const r = await panggil(kegiatanId.PATCH, {
      jalur: `/api/v1/kegiatan/${id}`,
      metode: "PATCH",
      cookie: andi.cookie,
      body: { nama: "Lokakarya Keamanan Web (revisi)" },
      params: { id },
    });
    expect(r.status).toBe(200);
    expect((await db.kegiatan.findUniqueOrThrow({ where: { id } })).nama).toBe("Lokakarya Keamanan Web (revisi)");
  });
});

// Modul 12: rute ini belum tercakup uji sama sekali (laporan cakupan, baris 12-14).
describe("IDOR: GET /api/v1/kegiatan/{id}/sertifikat", () => {
  it("Bunga membaca daftar sertifikat di kegiatan Andi → 404 tanpa data; Andi → 200 dengan sertifikatnya", async () => {
    const { andi, id } = await kegiatanMilikAndi();
    const terbit = await panggil(kegiatanSertifikat.POST, {
      jalur: `/api/v1/kegiatan/${id}/sertifikat`,
      metode: "POST",
      cookie: andi.cookie,
      body: CITRA,
      params: { id },
    });
    expect(terbit.status).toBe(201);

    const bunga = await masukSebagai("Bunga Lestari", "PENERBIT");
    const ditolak = await panggil(kegiatanSertifikat.GET, {
      jalur: `/api/v1/kegiatan/${id}/sertifikat`,
      cookie: bunga.cookie,
      params: { id },
    });
    expect(ditolak.status).toBe(404);
    expect(ditolak.isi.type).toMatch(/#tidak-ditemukan$/);
    expect(ditolak.isi).not.toHaveProperty("data");

    const milikSendiri = await panggil(kegiatanSertifikat.GET, {
      jalur: `/api/v1/kegiatan/${id}/sertifikat`,
      cookie: andi.cookie,
      params: { id },
    });
    expect(milikSendiri.status).toBe(200);
    expect(milikSendiri.isi.data.map((s: { namaPenerima: string }) => s.namaPenerima)).toEqual(["Citra Dewi"]);
  });
});
