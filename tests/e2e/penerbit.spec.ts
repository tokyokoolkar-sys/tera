import { expect, test } from "@playwright/test";
import { berkasSesi } from "./lingkungan";

// Alur utama penerbit lewat antarmuka: buat kegiatan → terbitkan sertifikat (tanda tangan Ed25519)
// → tamu memverifikasi kode yang baru terbit di halaman publik.

test.use({ storageState: berkasSesi("andi") });

test("Andi membuat kegiatan, menerbitkan sertifikat, lalu tamu memverifikasinya", async ({ page, browser }) => {
  const nama = `Lokakarya Uji E2E ${Date.now()}`;

  await page.goto("/dasbor/kegiatan/baru");
  await page.getByLabel("Nama kegiatan").fill(nama);
  await page.getByLabel("Kategori").selectOption("PELATIHAN");
  await page.getByLabel("Lokasi").fill("Ruang 2.3");
  await page.getByLabel("Tanggal mulai").fill("2026-12-28");
  await page.getByRole("button", { name: "Simpan kegiatan" }).click();

  await expect(page).toHaveURL(/\/dasbor\/kegiatan\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: nama })).toBeVisible();

  await page.getByLabel("Nama penerima").fill("Eka Saputra");
  await page.getByLabel("Email penerima").fill("eka@tera.test");
  await page.getByLabel("Peran").selectOption("PESERTA");
  await page.getByRole("button", { name: "Terbitkan sertifikat" }).click();

  const status = page.getByRole("status");
  await expect(status).toContainText("untuk Eka Saputra telah terbit.");
  const kode = (await status.textContent())?.match(/TERA(-[0-9A-Z]{4}){4}/)?.[0];
  expect(kode, "pesan terbit memuat kode sertifikat").toBeTruthy();

  // Tamu: konteks baru tanpa cookie.
  const tamu = await browser.newContext();
  const halaman = await tamu.newPage();
  await halaman.goto("/verifikasi");
  await halaman.getByLabel("Kode sertifikat").fill(kode!.toLowerCase());
  await halaman.getByRole("button", { name: "Periksa keaslian" }).click();
  await expect(halaman).toHaveURL(new RegExp(`/verifikasi/${kode}$`));
  await expect(halaman.getByRole("heading", { level: 1, name: "Sertifikat ini asli dan masih berlaku." })).toBeVisible();
  await expect(halaman.getByText(nama)).toBeVisible();
  await tamu.close();
});
