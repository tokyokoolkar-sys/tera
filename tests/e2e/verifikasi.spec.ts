import { expect, test } from "@playwright/test";
import { berkasSesi, URL_E2E } from "./lingkungan";

// Verifikasi publik oleh tamu: kode tidak terdaftar dan sertifikat yang sudah dicabut (dari seed).

test("kode yang formatnya benar tetapi tidak terdaftar → pesan tidak terdaftar", async ({ page }) => {
  await page.goto("/verifikasi");
  await page.getByLabel("Kode sertifikat").fill("TERA-AAAA-BBBB-CCCC-DDDD");
  await page.getByRole("button", { name: "Periksa keaslian" }).click();
  await expect(page).toHaveURL(/\/verifikasi\/TERA-AAAA-BBBB-CCCC-DDDD$/);
  await expect(page.getByRole("heading", { level: 1, name: "Kode ini tidak terdaftar di Tera." })).toBeVisible();
});

test("sertifikat yang dicabut penerbit → asli tetapi dicabut", async ({ page, playwright }) => {
  const andi = await playwright.request.newContext({ baseURL: URL_E2E, storageState: berkasSesi("andi") });
  const { data } = (await (await andi.get("/api/v1/sertifikat")).json()) as { data: { kode: string; status: string }[] };
  const dicabut = data.find((s) => s.status === "DICABUT");
  expect(dicabut, "seed memuat satu sertifikat yang dicabut").toBeDefined();

  await page.goto(`/verifikasi/${dicabut!.kode}`);
  await expect(page.getByRole("heading", { level: 1, name: "Sertifikat ini asli, tetapi sudah dicabut oleh penerbitnya." })).toBeVisible();
});

test("hasil verifikasi dialirkan: kerangka loading.tsx terkirim lebih dulu, lalu diganti hasil", async ({ page, request }) => {
  const respons = await request.get("/verifikasi/TERA-AAAA-BBBB-CCCC-DDDD");
  expect(respons.status()).toBe(200);
  const html = await respons.text();
  const kerangka = html.indexOf("Memeriksa tanda tangan dan status sertifikat");
  const hasil = html.indexOf("Kode ini tidak terdaftar di Tera.");
  expect(kerangka, "kerangka loading.tsx ada di HTML").toBeGreaterThan(-1);
  expect(hasil, "hasil menyusul di aliran yang sama, setelah kerangka").toBeGreaterThan(kerangka);

  await page.goto("/verifikasi/TERA-AAAA-BBBB-CCCC-DDDD");
  await expect(page.getByRole("heading", { level: 1, name: "Kode ini tidak terdaftar di Tera." })).toBeVisible();
  await expect(page.getByText("Memeriksa tanda tangan dan status sertifikat")).toHaveCount(0);
});

test("pengodean persen rusak di segmen dinamis → 400, bukan 500 polos dari Next.js", async ({ request }) => {
  // Next.js 16.5 mencoba menjawab 400 tetapi merender /_error (Pages Router) yang tidak ada, sehingga hasilnya 500.
  for (const jalur of ["/verifikasi/TERA-%ZZ", "/verifikasi/%E0%A4%A", "/dasbor/kegiatan/%ZZ", "/api/auth/%ZZ"]) {
    const respons = await request.get(jalur, { maxRedirects: 0 });
    expect(respons.status(), jalur).toBe(400);
  }
  const api = await request.get("/api/v1/verifikasi/TERA-%ZZ");
  expect(api.status()).toBe(400);
  expect(api.headers()["content-type"]).toContain("application/problem+json");
  expect(((await api.json()) as { type: string }).type).toMatch(/#permintaan-tidak-sah$/);
});

test("URL yang tidak cocok dengan rute mana pun → 404 dengan halaman Tera", async ({ page }) => {
  const respons = await page.goto("/tidak-ada");
  expect(respons?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "Halaman tidak ditemukan." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Periksa sertifikat" })).toHaveAttribute("href", "/verifikasi");
});
