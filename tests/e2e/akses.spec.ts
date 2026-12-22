import { type APIRequest, type APIRequestContext, type APIResponse, expect, test } from "@playwright/test";
import { berkasSesi, type KunciAkun, URL_E2E } from "./lingkungan";

// Akses tidak sah lewat HTTP sungguhan ke build produksi. Setiap uji memeriksa status persis dan isi
// Problem Details (RFC 9457), lalu memastikan data tidak berubah bila permintaannya mengubah data.

const TIPE = "https://github.com/tokyokoolkar-sys/tera/blob/main/docs/api/masalah.md#";

async function klien(playwright: { request: APIRequest }, akun?: KunciAkun): Promise<APIRequestContext> {
  return playwright.request.newContext({
    baseURL: URL_E2E,
    ...(akun ? { storageState: berkasSesi(akun) } : {}),
  });
}

async function harapkanMasalah(respons: APIResponse, status: number, jenis: string, judul: string) {
  expect(respons.status()).toBe(status);
  expect(respons.headers()["content-type"]).toContain("application/problem+json");
  const isi = await respons.json();
  expect(isi).toMatchObject({ type: `${TIPE}${jenis}`, title: judul, status });
  // Tidak ada detail internal di respons galat.
  expect(JSON.stringify(isi)).not.toMatch(/prisma|stack|at \w+ \(/i);
  return isi;
}

const KEGIATAN_BARU = { nama: "Kegiatan Sisipan", kategori: "SEMINAR", lokasi: "Aula", tanggalMulai: "2026-12-30" };

async function kegiatanAndi(andi: APIRequestContext) {
  const daftar = await andi.get("/api/v1/kegiatan");
  expect(daftar.status()).toBe(200);
  const { data } = (await daftar.json()) as { data: { id: string; nama: string }[] };
  const lomba = data.find((k) => k.nama === "Lomba CTF Kampus");
  expect(lomba, "seed memuat kegiatan Lomba CTF Kampus milik Andi").toBeDefined();
  return lomba!;
}

test.describe("akses tidak sah (API)", () => {
  test("tamu tanpa sesi: GET /api/v1/kegiatan → 401 tidak-terautentikasi", async ({ playwright }) => {
    const tamu = await klien(playwright);
    await harapkanMasalah(await tamu.get("/api/v1/kegiatan"), 401, "tidak-terautentikasi", "Perlu masuk");
  });

  test("cookie sesi palsu → 401, bukan 500", async ({ playwright }) => {
    const palsu = await playwright.request.newContext({
      baseURL: URL_E2E,
      extraHTTPHeaders: { cookie: "better-auth.session_token=palsu.tandatanganpalsu" },
    });
    await harapkanMasalah(await palsu.get("/api/v1/kegiatan"), 401, "tidak-terautentikasi", "Perlu masuk");
  });

  test("PENERIMA (Citra) membuat kegiatan → 403 dilarang", async ({ playwright }) => {
    const citra = await klien(playwright, "citra");
    const isi = await harapkanMasalah(
      await citra.post("/api/v1/kegiatan", { data: KEGIATAN_BARU }),
      403,
      "dilarang",
      "Tidak berwenang",
    );
    expect(isi.detail).toBe("Hanya akun penerbit yang dapat melakukan tindakan ini.");
  });

  test("PENERBIT lain (Bunga) mengubah dan menghapus kegiatan Andi → 404, kegiatan utuh", async ({ playwright }) => {
    const andi = await klien(playwright, "andi");
    const bunga = await klien(playwright, "bunga");
    const lomba = await kegiatanAndi(andi);

    await harapkanMasalah(
      await bunga.patch(`/api/v1/kegiatan/${lomba.id}`, { data: { nama: "Diambil alih Bunga" } }),
      404,
      "tidak-ditemukan",
      "Tidak ditemukan",
    );
    await harapkanMasalah(await bunga.delete(`/api/v1/kegiatan/${lomba.id}`), 404, "tidak-ditemukan", "Tidak ditemukan");

    const sesudah = await andi.get(`/api/v1/kegiatan/${lomba.id}`);
    expect(sesudah.status()).toBe(200);
    expect((await sesudah.json()).nama).toBe("Lomba CTF Kampus");
  });

  test("PENERIMA lain (Dedi) membaca sertifikat Citra → 404; Citra sendiri → 200", async ({ playwright }) => {
    const citra = await klien(playwright, "citra");
    const dedi = await klien(playwright, "dedi");
    const daftar = await citra.get("/api/v1/sertifikat");
    expect(daftar.status()).toBe(200);
    const { data } = (await daftar.json()) as { data: { id: string; namaPenerima: string }[] };
    expect(data.length).toBeGreaterThan(0);
    const milikCitra = data[0];

    await harapkanMasalah(await dedi.get(`/api/v1/sertifikat/${milikCitra.id}`), 404, "tidak-ditemukan", "Tidak ditemukan");
    await harapkanMasalah(
      await dedi.get(`/api/v1/sertifikat/${milikCitra.id}/berkas`),
      404,
      "tidak-ditemukan",
      "Tidak ditemukan",
    );
    const sendiri = await citra.get(`/api/v1/sertifikat/${milikCitra.id}`);
    expect(sendiri.status()).toBe(200);
    expect((await sendiri.json()).namaPenerima).toBe(milikCitra.namaPenerima);
  });

  test("PENERBIT dengan sesi sah tetapi Origin lain → 403 asal-ditolak, tanpa kegiatan baru", async ({ playwright }) => {
    const andi = await klien(playwright, "andi");
    const sebelum = ((await (await andi.get("/api/v1/kegiatan")).json()) as { data: unknown[] }).data.length;
    await harapkanMasalah(
      await andi.post("/api/v1/kegiatan", {
        data: KEGIATAN_BARU,
        headers: { origin: "https://situs-jahat.example" },
      }),
      403,
      "asal-ditolak",
      "Asal permintaan ditolak",
    );
    const sesudah = ((await (await andi.get("/api/v1/kegiatan")).json()) as { data: unknown[] }).data.length;
    expect(sesudah).toBe(sebelum);
  });
});

test.describe("akses tidak sah (halaman)", () => {
  test("tamu membuka /dasbor → dialihkan ke /masuk dengan tujuan kembali", async ({ page }) => {
    await page.goto("/dasbor");
    await expect(page).toHaveURL(`${URL_E2E}/masuk?kembali=%2Fdasbor`);
    await expect(page.getByRole("button", { name: "Masuk" })).toBeVisible();
  });

  test.describe("sebagai PENERIMA", () => {
    test.use({ storageState: berkasSesi("citra") });

    test("Citra membuka /dasbor/kunci → dialihkan ke /dasbor dengan pesan peran", async ({ page }) => {
      await page.goto("/dasbor/kunci");
      await expect(page).toHaveURL(`${URL_E2E}/dasbor?pesan=peran`);
      await expect(page.getByText("Halaman itu hanya untuk akun penerbit.")).toBeVisible();
    });
  });

  test.describe("sebagai PENERBIT lain", () => {
    test.use({ storageState: berkasSesi("bunga") });

    test("Bunga membuka halaman kegiatan Andi → halaman 404", async ({ page, playwright }) => {
      const lomba = await kegiatanAndi(await klien(playwright, "andi"));
      const respons = await page.goto(`/dasbor/kegiatan/${lomba.id}`);
      expect(respons?.status()).toBe(404);
      await expect(page.getByText("Lomba CTF Kampus")).toHaveCount(0);
      // not-found.tsx: pesan yang sama untuk "tidak ada" dan "bukan milik Anda".
      await expect(page.getByRole("heading", { level: 1, name: "Halaman tidak ditemukan." })).toBeVisible();
    });
  });
});
