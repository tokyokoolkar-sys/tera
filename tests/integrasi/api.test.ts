// Uji endpoint REST /api/v1 (Tugas 3 Bagian A) dan uji keamanan akses (Bagian B).
// Nama uji ditulis "skenario → hasil yang diharapkan"; hasil aktual dan status dicatat oleh
// reporter Vitest (lihat docs/evaluasi/laporan-uji.md).

import { describe, expect, it, vi } from "vitest";
import * as kegiatanId from "@/app/api/v1/kegiatan/[id]/route";
import * as sertifikatKegiatan from "@/app/api/v1/kegiatan/[id]/sertifikat/route";
import * as kegiatan from "@/app/api/v1/kegiatan/route";
import * as cabutKunci from "@/app/api/v1/kunci/[kid]/cabut/route";
import * as rotasi from "@/app/api/v1/kunci/rotasi/route";
import * as kunci from "@/app/api/v1/kunci/route";
import * as cabutSertifikat from "@/app/api/v1/sertifikat/[id]/cabut/route";
import * as notifikasi from "@/app/api/v1/sertifikat/[id]/notifikasi/route";
import * as sertifikatId from "@/app/api/v1/sertifikat/[id]/route";
import * as sertifikat from "@/app/api/v1/sertifikat/route";
import * as verifikasiKode from "@/app/api/v1/verifikasi/[kode]/route";
import * as verifikasi from "@/app/api/v1/verifikasi/route";
import * as health from "@/app/api/health/route";
import { db } from "@/lib/db";
import { lupakanPembatalanTag, pembatalanTercatat, teksFungsiDicache } from "../stubs/next-cache";
import { ASAL, masukSebagai, panggil } from "./http";
import { gagalkanKirimanBerikut, kotakSurel } from "./surel-palsu";

const KEGIATAN = {
  nama: "Seminar Keamanan Siber 2026",
  kategori: "SEMINAR",
  lokasi: "Auditorium Kampus",
  tanggalMulai: "2026-10-14",
};
const CITRA = { namaPenerima: "Citra Dewi", emailPenerima: "citra@tera.test", peran: "PESERTA" };

function harapkanMasalah(r: { status: number; header: Headers; isi: Record<string, unknown> }, status: number, jenis: string) {
  expect(r.status).toBe(status);
  expect(r.header.get("content-type")).toBe("application/problem+json");
  expect(r.isi).toMatchObject({ status, type: expect.stringMatching(new RegExp(`#${jenis}$`)), title: expect.any(String) });
  // Tidak ada jejak tumpukan atau detail internal pada respons galat.
  expect(JSON.stringify(r.isi)).not.toMatch(/at \w+ \(|prisma|stack/i);
}

async function penerbitDenganKegiatan(nama = "Andi Pratama") {
  const p = await masukSebagai(nama, "PENERBIT");
  const k = await panggil(kegiatan.POST, { jalur: "/api/v1/kegiatan", metode: "POST", cookie: p.cookie, body: KEGIATAN });
  return { ...p, kegiatanId: k.isi.id as string };
}

async function terbitkan(cookie: string, idKegiatan: string, data = CITRA) {
  return panggil(sertifikatKegiatan.POST, {
    jalur: `/api/v1/kegiatan/${idKegiatan}/sertifikat`,
    metode: "POST",
    cookie,
    body: data,
    params: { id: idKegiatan },
  });
}

describe("A. Kegiatan: GET/POST /api/v1/kegiatan, GET/PATCH/DELETE /api/v1/kegiatan/{id}", () => {
  it("POST kegiatan sah sebagai penerbit → 201, header Location, data tersimpan", async () => {
    const andi = await masukSebagai("Andi Pratama", "PENERBIT");
    const r = await panggil(kegiatan.POST, { jalur: "/api/v1/kegiatan", metode: "POST", cookie: andi.cookie, body: KEGIATAN });
    expect(r.status).toBe(201);
    expect(r.header.get("location")).toBe(`/api/v1/kegiatan/${r.isi.id}`);
    expect(r.isi).toMatchObject({ ...KEGIATAN, tanggalSelesai: null, jumlahSertifikat: 0 });
  });

  it("GET daftar kegiatan → 200 dan hanya berisi kegiatan milik penerbit itu", async () => {
    const andi = await penerbitDenganKegiatan("Andi Pratama");
    await penerbitDenganKegiatan("Bunga Lestari");
    const r = await panggil(kegiatan.GET, { jalur: "/api/v1/kegiatan", cookie: andi.cookie });
    expect(r.status).toBe(200);
    expect(r.isi.data.map((k: { id: string }) => k.id)).toEqual([andi.kegiatanId]);
  });

  it("POST tanpa field wajib → 422 Problem Details dengan daftar galat per field", async () => {
    const andi = await masukSebagai("Andi Pratama", "PENERBIT");
    const r = await panggil(kegiatan.POST, { jalur: "/api/v1/kegiatan", metode: "POST", cookie: andi.cookie, body: { nama: "abc" } });
    harapkanMasalah(r, 422, "validasi");
    const field = r.isi.errors.map((g: { field: string }) => g.field);
    expect(field).toEqual(expect.arrayContaining(["nama", "kategori", "lokasi", "tanggalMulai"]));
  });

  it("POST menyisipkan penerbitId (mass assignment) → 422, field ditolak", async () => {
    const andi = await masukSebagai("Andi Pratama", "PENERBIT");
    const r = await panggil(kegiatan.POST, {
      jalur: "/api/v1/kegiatan",
      metode: "POST",
      cookie: andi.cookie,
      body: { ...KEGIATAN, penerbitId: "orang-lain" },
    });
    harapkanMasalah(r, 422, "validasi");
    expect(r.isi.errors).toContainEqual({ field: "penerbitId", pesan: expect.stringMatching(/tidak dikenal/) });
    expect(await db.kegiatan.count()).toBe(0);
  });

  it("POST body bukan JSON → 400; jenis media salah → 415; body > 16 KB → 413", async () => {
    const andi = await masukSebagai("Andi Pratama", "PENERBIT");
    const dasar = { jalur: "/api/v1/kegiatan", metode: "POST", cookie: andi.cookie };
    harapkanMasalah(await panggil(kegiatan.POST, { ...dasar, bodyMentah: "{rusak" }), 400, "permintaan-tidak-sah");
    harapkanMasalah(await panggil(kegiatan.POST, { ...dasar, bodyMentah: "nama=x", jenis: "text/plain" }), 415, "media-tidak-didukung");
    harapkanMasalah(
      await panggil(kegiatan.POST, { ...dasar, body: { ...KEGIATAN, deskripsi: "x".repeat(17_000) } }),
      413,
      "terlalu-besar",
    );
  });

  it("PATCH sebagian → 200; tanggal selesai sebelum mulai → 422", async () => {
    const andi = await penerbitDenganKegiatan();
    const params = { id: andi.kegiatanId };
    const jalur = `/api/v1/kegiatan/${andi.kegiatanId}`;
    const ok = await panggil(kegiatanId.PATCH, { jalur, metode: "PATCH", cookie: andi.cookie, body: { lokasi: "Ruang 2.01" }, params });
    expect(ok.status).toBe(200);
    expect(ok.isi.lokasi).toBe("Ruang 2.01");
    const salah = await panggil(kegiatanId.PATCH, {
      jalur,
      metode: "PATCH",
      cookie: andi.cookie,
      body: { tanggalSelesai: "2026-01-01" },
      params,
    });
    harapkanMasalah(salah, 422, "validasi");
  });

  it("DELETE kegiatan yang masih punya sertifikat → 409; setelah kosong → 204", async () => {
    const andi = await penerbitDenganKegiatan();
    const params = { id: andi.kegiatanId };
    const jalur = `/api/v1/kegiatan/${andi.kegiatanId}`;
    const s = await terbitkan(andi.cookie, andi.kegiatanId);
    harapkanMasalah(await panggil(kegiatanId.DELETE, { jalur, metode: "DELETE", cookie: andi.cookie, params }), 409, "konflik");

    await panggil(sertifikatId.DELETE, {
      jalur: `/api/v1/sertifikat/${s.isi.id}`,
      metode: "DELETE",
      cookie: andi.cookie,
      params: { id: s.isi.id },
    });
    const r = await panggil(kegiatanId.DELETE, { jalur, metode: "DELETE", cookie: andi.cookie, params });
    expect(r.status).toBe(204);
    expect(await db.kegiatan.count()).toBe(0);
  });
});

describe("A. Sertifikat dan layanan email eksternal", () => {
  it("POST sertifikat → 201, tanda tangan tersimpan, email pemberitahuan terkirim ke penerima", async () => {
    const andi = await penerbitDenganKegiatan();
    const r = await terbitkan(andi.cookie, andi.kegiatanId);
    expect(r.status).toBe(201);
    expect(r.isi).toMatchObject({ kode: expect.stringMatching(/^TERA-/), status: "TERBIT", notifikasi: { status: "TERKIRIM" } });
    // Kotak surel juga berisi email verifikasi pendaftaran Andi; ambil pemberitahuan saja.
    const terbit = kotakSurel.filter((p) => p.kategori === "sertifikat-terbit");
    expect(terbit).toHaveLength(1);
    expect(terbit[0].ke.email).toBe("citra@tera.test");
    expect(terbit[0].teks).toContain(r.isi.kode);
  });

  it("layanan email gagal (429) → sertifikat tetap 201, notifikasi GAGAL dengan alasan yang dapat dipahami", async () => {
    const andi = await penerbitDenganKegiatan();
    gagalkanKirimanBerikut({ ok: false, sementara: true, alasan: "Batas kiriman layanan email tercapai" });
    const r = await terbitkan(andi.cookie, andi.kegiatanId);
    expect(r.status).toBe(201);
    expect(r.isi.notifikasi).toMatchObject({ status: "GAGAL", galat: "Batas kiriman layanan email tercapai" });
    expect(await db.sertifikat.count()).toBe(1);
  });

  it("kirim ulang notifikasi: layanan gagal → 502 Problem Details; layanan pulih → 200 TERKIRIM", async () => {
    const andi = await penerbitDenganKegiatan();
    const s = await terbitkan(andi.cookie, andi.kegiatanId);
    const opsi = { jalur: `/api/v1/sertifikat/${s.isi.id}/notifikasi`, metode: "POST", cookie: andi.cookie, params: { id: s.isi.id } };
    gagalkanKirimanBerikut({ ok: false, sementara: true, alasan: "Layanan email sedang bermasalah" });
    harapkanMasalah(await panggil(notifikasi.POST, opsi), 502, "layanan-eksternal");
    const pulih = await panggil(notifikasi.POST, opsi);
    expect(pulih.status).toBe(200);
    expect(pulih.isi.notifikasi.status).toBe("TERKIRIM");
  });

  it("GET detail sertifikat oleh penerbit → 200 dengan email terdekripsi, payload, dan tanda tangan", async () => {
    const andi = await penerbitDenganKegiatan();
    const s = await terbitkan(andi.cookie, andi.kegiatanId);
    const r = await panggil(sertifikatId.GET, { jalur: `/api/v1/sertifikat/${s.isi.id}`, cookie: andi.cookie, params: { id: s.isi.id } });
    expect(r.status).toBe(200);
    expect(r.isi).toMatchObject({ emailPenerima: "citra@tera.test", tandaTangan: expect.any(String) });
    expect(JSON.stringify(r.isi)).not.toMatch(/emailTerenkripsi|emailIndeks/);
  });

  it("PATCH koreksi → 200 dan tanda tangan berubah; cabut → 200 lalu cabut lagi → 409", async () => {
    const andi = await penerbitDenganKegiatan();
    const s = await terbitkan(andi.cookie, andi.kegiatanId);
    const params = { id: s.isi.id };
    const sebelum = await db.sertifikat.findUniqueOrThrow({ where: { id: s.isi.id } });
    const k = await panggil(sertifikatId.PATCH, {
      jalur: `/api/v1/sertifikat/${s.isi.id}`,
      metode: "PATCH",
      cookie: andi.cookie,
      body: { namaPenerima: "Citra Dewi Lestari" },
      params,
    });
    expect(k.status).toBe(200);
    const sesudah = await db.sertifikat.findUniqueOrThrow({ where: { id: s.isi.id } });
    expect(sesudah.tandaTangan).not.toBe(sebelum.tandaTangan);

    const cabut = { jalur: `/api/v1/sertifikat/${s.isi.id}/cabut`, metode: "POST", cookie: andi.cookie, body: { alasan: "Salah peran" }, params };
    expect((await panggil(cabutSertifikat.POST, cabut)).isi.status).toBe("DICABUT");
    harapkanMasalah(await panggil(cabutSertifikat.POST, cabut), 409, "konflik");
  });
});

describe("A. Verifikasi publik dan registri kunci", () => {
  it("GET /verifikasi/{kode} tanpa sesi → 200 SAH beserta sidik jari kunci", async () => {
    const andi = await penerbitDenganKegiatan();
    const s = await terbitkan(andi.cookie, andi.kegiatanId);
    const r = await panggil(verifikasiKode.GET, { jalur: `/api/v1/verifikasi/${s.isi.kode}`, params: { kode: s.isi.kode } });
    expect(r.status).toBe(200);
    expect(r.isi).toMatchObject({
      status: "SAH",
      sertifikat: { kode: s.isi.kode, penerima: { nama: "Citra Dewi" } },
      kunci: { kid: s.isi.kid, sidikJari: expect.stringMatching(/^([0-9A-F]{4} ){15}[0-9A-F]{4}$/) },
    });
  });

  it("kode tidak terdaftar → 404; format kode salah → 400 (keduanya Problem Details)", async () => {
    const kode = "TERA-0000-0000-0000-0000";
    harapkanMasalah(await panggil(verifikasiKode.GET, { jalur: `/api/v1/verifikasi/${kode}`, params: { kode } }), 404, "tidak-ditemukan");
    harapkanMasalah(await panggil(verifikasiKode.GET, { jalur: "/api/v1/verifikasi/abc", params: { kode: "abc" } }), 400, "permintaan-tidak-sah");
  });

  it("POST /verifikasi dengan berkas asli → SAH; berkas yang diubah → PALSU; bukan JSON → 400", async () => {
    const andi = await penerbitDenganKegiatan();
    const s = await terbitkan(andi.cookie, andi.kegiatanId);
    const baris = await db.sertifikat.findUniqueOrThrow({ where: { id: s.isi.id } });
    const berkas = { format: "tera-sertifikat", versi: 1, payload: baris.payload, tandaTangan: baris.tandaTangan };
    const opsi = { jalur: "/api/v1/verifikasi", metode: "POST" };
    expect((await panggil(verifikasi.POST, { ...opsi, body: berkas })).isi.status).toBe("SAH");
    const ubah = { ...berkas, payload: berkas.payload.replace("PESERTA", "PEMENANG") };
    expect((await panggil(verifikasi.POST, { ...opsi, body: ubah })).isi.status).toBe("PALSU");
    harapkanMasalah(await panggil(verifikasi.POST, { ...opsi, bodyMentah: "bukan json" }), 400, "permintaan-tidak-sah");
  });

  it("GET /kunci (publik) → JWK OKP Ed25519 tanpa materi kunci privat", async () => {
    const andi = await penerbitDenganKegiatan();
    await terbitkan(andi.cookie, andi.kegiatanId);
    const r = await panggil(kunci.GET, { jalur: "/api/v1/kunci" });
    expect(r.status).toBe(200);
    expect(r.isi.keys[0]).toMatchObject({ kty: "OKP", crv: "Ed25519", alg: "EdDSA", use: "sig", status: "AKTIF" });
    expect(JSON.stringify(r.isi)).not.toMatch(/terbungkus|kunciPrivat|"d":/);
  });

  it("rotasi → 201 kunci baru; cabut kunci dengan waktu bocor masa depan → 422; cabut sah → 200; ulang → 409", async () => {
    const andi = await penerbitDenganKegiatan();
    const s = await terbitkan(andi.cookie, andi.kegiatanId);
    const baru = await panggil(rotasi.POST, { jalur: "/api/v1/kunci/rotasi", metode: "POST", cookie: andi.cookie });
    expect(baru.status).toBe(201);
    expect(baru.isi.kid).not.toBe(s.isi.kid);

    const kid = s.isi.kid as string;
    const jalur = `/api/v1/kunci/${kid}/cabut`;
    const besok = new Date(Date.now() + 86_400_000).toISOString();
    const opsi = { jalur, metode: "POST", cookie: andi.cookie, params: { kid } };
    harapkanMasalah(await panggil(cabutKunci.POST, { ...opsi, body: { alasan: "Uji masa depan", sejak: besok } }), 422, "validasi");
    expect((await panggil(cabutKunci.POST, { ...opsi, body: { alasan: "Laptop hilang" } })).isi.status).toBe("DICABUT");
    harapkanMasalah(await panggil(cabutKunci.POST, { ...opsi, body: { alasan: "Laptop hilang" } }), 409, "konflik");
  });

  it("GET /api/health → 200 dengan basis data terjangkau", async () => {
    const r = await health.GET();
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ status: "ok", basisData: "ok" });
    expect(r.headers.get("cache-control")).toBe("no-store");
  });

  it("GET /api/health → 503 dalam 2 detik bila basis data tidak menjawab sama sekali", async () => {
    // Host basis data hilang dari jaringan: kueri tidak pernah selesai maupun gagal (teramati di job container CI,
    // probe HEALTHCHECK habis waktu). Pemeriksaan kesehatan harus tetap menjawab 503, bukan menggantung.
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const kueri = vi.spyOn(db, "$queryRaw").mockImplementationOnce((() => new Promise(() => {})) as never);
    try {
      const jawaban = health.GET();
      await vi.advanceTimersByTimeAsync(2000);
      const r = await jawaban;
      expect(r.status).toBe(503);
      expect(await r.json()).toEqual({ status: "galat", basisData: "tidak-terjangkau" });
      expect(r.headers.get("cache-control")).toBe("no-store");
    } finally {
      kueri.mockRestore();
      vi.useRealTimers();
    }
  });

  it("GET /api/health → 503 bila kueri basis data gagal", async () => {
    const kueri = vi.spyOn(db, "$queryRaw").mockRejectedValueOnce(new Error("koneksi ditolak"));
    try {
      const r = await health.GET();
      expect(r.status).toBe(503);
      expect(await r.json()).toEqual({ status: "galat", basisData: "tidak-terjangkau" });
    } finally {
      kueri.mockRestore();
    }
  });
});

describe("A. Cache registri kunci publik (unstable_cache, tag registri-kunci)", () => {
  type Registri = { diambilPada: string; keys: { kid: string; status: string; dicabutSejak: string | null }[] };
  const ambilRegistri = async () => (await panggil(kunci.GET, { jalur: "/api/v1/kunci" })).isi as Registri;
  // diambilPada berpresisi milidetik; jeda singkat memastikan pengambilan baru punya waktu yang berbeda.
  const jeda = () => new Promise((r) => setTimeout(r, 5));

  it("dua GET berurutan → isi dan diambilPada sama; rotasi → kid baru langsung tampil dengan diambilPada baru", async () => {
    const andi = await penerbitDenganKegiatan();
    const s = await terbitkan(andi.cookie, andi.kegiatanId);
    const pertama = await ambilRegistri();
    await jeda();
    expect(pertama.diambilPada).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(await ambilRegistri()).toEqual(pertama);

    const baru = await panggil(rotasi.POST, { jalur: "/api/v1/kunci/rotasi", metode: "POST", cookie: andi.cookie });
    const sesudah = await ambilRegistri();
    expect(sesudah.diambilPada).not.toBe(pertama.diambilPada);
    expect(sesudah.keys.map((k) => [k.kid, k.status])).toEqual(
      expect.arrayContaining([
        [baru.isi.kid, "AKTIF"],
        [s.isi.kid, "NONAKTIF"],
      ]),
    );
    expect(pembatalanTercatat).toContainEqual({ tag: "registri-kunci", profil: { expire: 0 } });
  });

  it("cabut kunci → GET berikutnya langsung menampilkan DICABUT, bukan registri lama", async () => {
    const andi = await penerbitDenganKegiatan();
    const s = await terbitkan(andi.cookie, andi.kegiatanId);
    expect((await ambilRegistri()).keys[0]).toMatchObject({ kid: s.isi.kid, status: "AKTIF" });
    const kid = s.isi.kid as string;
    await panggil(cabutKunci.POST, {
      jalur: `/api/v1/kunci/${kid}/cabut`,
      metode: "POST",
      cookie: andi.cookie,
      params: { kid },
      body: { alasan: "Laptop hilang" },
    });
    expect((await ambilRegistri()).keys[0]).toMatchObject({ kid, status: "DICABUT", dicabutSejak: expect.any(String) });
  });

  it("penerbitan pertama membuat kunci diam-diam → kunci itu langsung ada di registri yang sudah tersimpan", async () => {
    const andi = await penerbitDenganKegiatan();
    expect((await ambilRegistri()).keys).toEqual([]);
    await jeda();
    const s = await terbitkan(andi.cookie, andi.kegiatanId);
    expect((await ambilRegistri()).keys.map((k) => k.kid)).toEqual([s.isi.kid]);
  });

  it("koreksi sesudah kunci dicabut membuat kunci baru → kunci itu langsung ada di registri", async () => {
    const andi = await penerbitDenganKegiatan();
    const s = await terbitkan(andi.cookie, andi.kegiatanId);
    const kid = s.isi.kid as string;
    const opsiCabut = { jalur: `/api/v1/kunci/${kid}/cabut`, metode: "POST", cookie: andi.cookie, params: { kid } };
    await panggil(cabutKunci.POST, { ...opsiCabut, body: { alasan: "Laptop hilang" } });
    expect((await ambilRegistri()).keys.some((k) => k.status === "AKTIF")).toBe(false);
    await jeda();
    const koreksi = await panggil(sertifikatId.PATCH, {
      jalur: `/api/v1/sertifikat/${s.isi.id}`,
      metode: "PATCH",
      cookie: andi.cookie,
      params: { id: s.isi.id },
      body: { namaPenerima: "Citra Dewi Lestari" },
    });
    expect(koreksi.isi.kid).not.toBe(kid);
    expect((await ambilRegistri()).keys).toContainEqual(expect.objectContaining({ kid: koreksi.isi.kid, status: "AKTIF" }));
  });

  it("penerbitan dengan kunci yang sudah terdaftar tidak membatalkan cache", async () => {
    const andi = await penerbitDenganKegiatan();
    await terbitkan(andi.cookie, andi.kegiatanId);
    const sebelum = await ambilRegistri();
    const jumlahPembatalan = pembatalanTercatat.length;
    await terbitkan(andi.cookie, andi.kegiatanId, { ...CITRA, namaPenerima: "Dedi Kurniawan", emailPenerima: "dedi@tera.test" });
    expect(pembatalanTercatat).toHaveLength(jumlahPembatalan);
    expect(await ambilRegistri()).toEqual(sebelum);
  });

  it("fungsi yang di-cache berteks sama di setiap bundel → Route Handler dan Server Action membaca entri yang sama", async () => {
    // Next.js memakai fn.toString() sebagai bagian kunci cache. Pada build produksi, hasil minify fungsi yang sama
    // berbeda antara bundel Route Handler dan bundel Server Action (diamati: `.map(f.t)` dan `.map(f.f)`), sehingga
    // pemeriksaan sesudah penerbitan lewat dasbor membaca entri lain dari GET /api/v1/kunci.
    await ambilRegistri();
    expect([...teksFungsiDicache]).toEqual(["function () { [native code] }"]);
  });

  it("restart server sesudah kunci dicabut → registri tidak memakai entri dari proses sebelumnya", async () => {
    const andi = await penerbitDenganKegiatan();
    const s = await terbitkan(andi.cookie, andi.kegiatanId);
    const kid = s.isi.kid as string;
    expect((await ambilRegistri()).keys[0]).toMatchObject({ kid, status: "AKTIF" });
    const opsiCabut = { jalur: `/api/v1/kunci/${kid}/cabut`, metode: "POST", cookie: andi.cookie, params: { kid } };
    await panggil(cabutKunci.POST, { ...opsiCabut, body: { alasan: "Laptop hilang" } });
    // Restart tanpa GET di antaranya: entri di .next/cache tetap ada, catatan pembatalan tag (memori) hilang, dan
    // proses baru punya identitas baru.
    lupakanPembatalanTag();
    delete (globalThis as Record<symbol, unknown>)[Symbol.for("tera.identitasProses")];
    expect((await ambilRegistri()).keys[0]).toMatchObject({ kid, status: "DICABUT" });
  });
});

describe("B. Pengujian keamanan akses", () => {
  it("tanpa sesi: GET /kegiatan, POST /kegiatan, GET /sertifikat, POST /kunci/rotasi → 401", async () => {
    harapkanMasalah(await panggil(kegiatan.GET, { jalur: "/api/v1/kegiatan" }), 401, "tidak-terautentikasi");
    harapkanMasalah(await panggil(kegiatan.POST, { jalur: "/api/v1/kegiatan", metode: "POST", body: KEGIATAN }), 401, "tidak-terautentikasi");
    harapkanMasalah(await panggil(sertifikat.GET, { jalur: "/api/v1/sertifikat" }), 401, "tidak-terautentikasi");
    harapkanMasalah(await panggil(rotasi.POST, { jalur: "/api/v1/kunci/rotasi", metode: "POST" }), 401, "tidak-terautentikasi");
    expect(await db.kegiatan.count()).toBe(0);
  });

  it("cookie sesi palsu → 401 (sesi diperiksa di basis data, bukan hanya keberadaan cookie)", async () => {
    const r = await panggil(kegiatan.GET, { jalur: "/api/v1/kegiatan", cookie: "better-auth.session_token=palsu.tandatangan" });
    harapkanMasalah(r, 401, "tidak-terautentikasi");
  });

  it("peran tidak sesuai: penerima membuat kegiatan, menerbitkan, merotasi kunci → 403", async () => {
    const andi = await penerbitDenganKegiatan();
    const citra = await masukSebagai("Citra Dewi", "PENERIMA", { email: "citra@tera.test" });
    harapkanMasalah(
      await panggil(kegiatan.POST, { jalur: "/api/v1/kegiatan", metode: "POST", cookie: citra.cookie, body: KEGIATAN }),
      403,
      "dilarang",
    );
    harapkanMasalah(await terbitkan(citra.cookie, andi.kegiatanId), 403, "dilarang");
    harapkanMasalah(await panggil(rotasi.POST, { jalur: "/api/v1/kunci/rotasi", metode: "POST", cookie: citra.cookie }), 403, "dilarang");
    expect(await db.sertifikat.count()).toBe(0);
  });

  it("objek milik penerbit lain: baca, ubah, hapus kegiatan dan terbitkan di kegiatan itu → 404 tanpa perubahan", async () => {
    const andi = await masukSebagai("Andi Pratama", "PENERBIT");
    const bunga = await penerbitDenganKegiatan("Bunga Lestari");
    const params = { id: bunga.kegiatanId };
    const jalur = `/api/v1/kegiatan/${bunga.kegiatanId}`;
    harapkanMasalah(await panggil(kegiatanId.GET, { jalur, cookie: andi.cookie, params }), 404, "tidak-ditemukan");
    harapkanMasalah(
      await panggil(kegiatanId.PATCH, { jalur, metode: "PATCH", cookie: andi.cookie, body: { nama: "Diambil alih" }, params }),
      404,
      "tidak-ditemukan",
    );
    harapkanMasalah(await panggil(kegiatanId.DELETE, { jalur, metode: "DELETE", cookie: andi.cookie, params }), 404, "tidak-ditemukan");
    harapkanMasalah(await terbitkan(andi.cookie, bunga.kegiatanId), 404, "tidak-ditemukan");
    expect((await db.kegiatan.findUniqueOrThrow({ where: { id: bunga.kegiatanId } })).nama).toBe(KEGIATAN.nama);
  });

  it("objek milik pengguna lain: penerima membaca sertifikat orang lain → 404; mencabut kunci penerbit lain → 404", async () => {
    const andi = await penerbitDenganKegiatan();
    const bunga = await masukSebagai("Bunga Lestari", "PENERBIT");
    const s = await terbitkan(andi.cookie, andi.kegiatanId, { ...CITRA, namaPenerima: "Dedi Kurniawan", emailPenerima: "dedi@tera.test" });
    const citra = await masukSebagai("Citra Dewi", "PENERIMA", { email: "citra@tera.test" });

    harapkanMasalah(
      await panggil(sertifikatId.GET, { jalur: `/api/v1/sertifikat/${s.isi.id}`, cookie: citra.cookie, params: { id: s.isi.id } }),
      404,
      "tidak-ditemukan",
    );
    expect((await panggil(sertifikat.GET, { jalur: "/api/v1/sertifikat", cookie: citra.cookie })).isi.data).toEqual([]);
    const kid = s.isi.kid as string;
    harapkanMasalah(
      await panggil(cabutKunci.POST, {
        jalur: `/api/v1/kunci/${kid}/cabut`,
        metode: "POST",
        cookie: bunga.cookie,
        body: { alasan: "Bukan kunci saya" },
        params: { kid },
      }),
      404,
      "tidak-ditemukan",
    );
    expect((await db.kunciTanda.findUniqueOrThrow({ where: { id: kid } })).status).toBe("AKTIF");
  });

  it("penerima melihat sertifikatnya tanpa status pemberitahuan email penerbit (notifikasi)", async () => {
    const andi = await penerbitDenganKegiatan();
    const s = await terbitkan(andi.cookie, andi.kegiatanId);
    const citra = await masukSebagai("Citra Dewi", "PENERIMA", { email: "citra@tera.test" });

    const daftar = await panggil(sertifikat.GET, { jalur: "/api/v1/sertifikat", cookie: citra.cookie });
    expect(daftar.isi.data).toHaveLength(1);
    expect(daftar.isi.data[0]).not.toHaveProperty("notifikasi");
    const detail = await panggil(sertifikatId.GET, { jalur: `/api/v1/sertifikat/${s.isi.id}`, cookie: citra.cookie, params: { id: s.isi.id } });
    expect(detail.status).toBe(200);
    expect(detail.isi).not.toHaveProperty("notifikasi");
    // Penerbit yang sama tetap melihatnya.
    const milikAndi = await panggil(sertifikat.GET, { jalur: "/api/v1/sertifikat", cookie: andi.cookie });
    expect(milikAndi.isi.data[0]).toHaveProperty("notifikasi.status", "TERKIRIM");
  });

  it("penerima dengan email belum terverifikasi tidak melihat sertifikat untuk emailnya", async () => {
    const andi = await penerbitDenganKegiatan();
    await terbitkan(andi.cookie, andi.kegiatanId);
    const palsu = await masukSebagai("Citra Palsu", "PENERIMA", { email: "citra@tera.test", terverifikasi: false });
    expect((await panggil(sertifikat.GET, { jalur: "/api/v1/sertifikat", cookie: palsu.cookie })).isi.data).toEqual([]);
  });

  it("permintaan yang mengubah data dari asal (Origin) lain → 403, walau sesi sah (CSRF)", async () => {
    const andi = await masukSebagai("Andi Pratama", "PENERBIT");
    const r = await panggil(kegiatan.POST, {
      jalur: "/api/v1/kegiatan",
      metode: "POST",
      cookie: andi.cookie,
      origin: "https://situs-jahat.example",
      body: KEGIATAN,
    });
    harapkanMasalah(r, 403, "asal-ditolak");
    const sah = await panggil(kegiatan.POST, { jalur: "/api/v1/kegiatan", metode: "POST", cookie: andi.cookie, origin: ASAL, body: KEGIATAN });
    expect(sah.status).toBe(201);
  });

  it("id bukan UUID (mis. injeksi SQL) → 404, bukan 500", async () => {
    const andi = await masukSebagai("Andi Pratama", "PENERBIT");
    const id = "1' OR '1'='1";
    const r = await panggil(kegiatanId.GET, { jalur: `/api/v1/kegiatan/${encodeURIComponent(id)}`, cookie: andi.cookie, params: { id } });
    harapkanMasalah(r, 404, "tidak-ditemukan");
  });
});
