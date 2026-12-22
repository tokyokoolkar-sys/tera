// Modul 11, OWASP A05 (Injection): pencarian nama penerima di GET /api/v1/sertifikat?cari=.
// Pada cabang lab, pencarian disusun dengan $queryRawUnsafe dan template literal sehingga payload
// "' OR '1'='1" membocorkan sertifikat penerbit lain. Di main, kata kunci dikirim Prisma sebagai
// parameter terikat: payload itu hanya dicari sebagai teks dan tidak menemukan apa pun.

import { describe, expect, it } from "vitest";
import * as sertifikatKegiatan from "@/app/api/v1/kegiatan/[id]/sertifikat/route";
import * as kegiatan from "@/app/api/v1/kegiatan/route";
import * as sertifikat from "@/app/api/v1/sertifikat/route";
import { masukSebagai, panggil } from "./http";

const KEGIATAN = { nama: "Seminar Keamanan Siber 2026", kategori: "SEMINAR", lokasi: "Auditorium Kampus", tanggalMulai: "2026-10-14" };

async function penerbitDenganPenerima(nama: string, penerima: { nama: string; email: string }[]) {
  const p = await masukSebagai(nama, "PENERBIT");
  const k = await panggil(kegiatan.POST, { jalur: "/api/v1/kegiatan", metode: "POST", cookie: p.cookie, body: KEGIATAN });
  const id = k.isi.id as string;
  for (const orang of penerima) {
    const r = await panggil(sertifikatKegiatan.POST, {
      jalur: `/api/v1/kegiatan/${id}/sertifikat`,
      metode: "POST",
      cookie: p.cookie,
      body: { namaPenerima: orang.nama, emailPenerima: orang.email, peran: "PESERTA" },
      params: { id },
    });
    expect(r.status).toBe(201);
  }
  return p;
}

async function cari(cookie: string, kata: string) {
  return panggil(sertifikat.GET, { jalur: `/api/v1/sertifikat?cari=${encodeURIComponent(kata)}`, cookie });
}

const nama = (r: { isi: { data: { namaPenerima: string }[] } }) => r.isi.data.map((s) => s.namaPenerima).sort();

describe("Pencarian sertifikat: GET /api/v1/sertifikat?cari=", () => {
  it("menyaring nama penerima tanpa peka huruf besar-kecil, hanya di sertifikat milik penerbit itu", async () => {
    const andi = await penerbitDenganPenerima("Andi Pratama", [
      { nama: "Citra Dewi", email: "citra@tera.test" },
      { nama: "Eko Saputra", email: "eko@tera.test" },
    ]);
    const bunga = await penerbitDenganPenerima("Bunga Lestari", [{ nama: "Gita Maharani", email: "gita@tera.test" }]);
    expect(nama(await cari(andi.cookie, "citra"))).toEqual(["Citra Dewi"]);
    expect(nama(await cari(bunga.cookie, "Gita"))).toEqual(["Gita Maharani"]);
    expect(nama(await cari(bunga.cookie, "Citra"))).toEqual([]);
    // Kata kunci kosong berarti tanpa saringan.
    expect(nama(await cari(andi.cookie, "   "))).toEqual(["Citra Dewi", "Eko Saputra"]);
  });

  it.each([
    ["' OR '1'='1"],
    ["%' OR 1=1 --"],
    ["x'; DROP TABLE sertifikat; --"],
    ["' UNION SELECT id, kode FROM sertifikat --"],
  ])("payload injeksi %s → 200 dan tidak membocorkan sertifikat penerbit lain", async (payload) => {
    await penerbitDenganPenerima("Andi Pratama", [{ nama: "Citra Dewi", email: "citra@tera.test" }]);
    const bunga = await penerbitDenganPenerima("Bunga Lestari", [{ nama: "Gita Maharani", email: "gita@tera.test" }]);
    const r = await cari(bunga.cookie, payload);
    expect(r.status).toBe(200);
    expect(nama(r)).toEqual([]);
    // Tabel masih utuh dan milik Bunga tetap terbaca.
    expect(nama(await cari(bunga.cookie, ""))).toEqual(["Gita Maharani"]);
  });

  it("kata kunci lebih dari 100 karakter → 422 Problem Details dengan galat pada field cari", async () => {
    const andi = await masukSebagai("Andi Pratama", "PENERBIT");
    const r = await cari(andi.cookie, "a".repeat(101));
    expect(r.status).toBe(422);
    expect(r.isi.errors).toEqual([{ field: "cari", pesan: "Kata kunci maksimal 100 karakter" }]);
  });
});
