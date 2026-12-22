import { expect, test } from "@playwright/test";

// Pelapor web-vital di peramban nyata. Uji integrasi hanya mengirim isi yang ditulis tangan; dua cacat pertama
// pelapor (navigationType "soft-navigation" ditolak 422, rute salah) hanya terlihat dari peramban. Uji ini menjaga
// yang pertama: setiap laporan, termasuk navigasi klien, harus diterima.

test("laporan web-vital dari muatan penuh dan navigasi klien semuanya diterima (204)", async ({ page }) => {
  const status: number[] = [];
  page.on("response", (r) => {
    if (new URL(r.url()).pathname === "/api/vitals") status.push(r.status());
  });

  await page.goto("/");
  // Input sebelum paint pertama membuat peramban tidak pernah mencatat LCP; tunggu FCP seperti pengguna nyata.
  await page.waitForFunction(() => performance.getEntriesByName("first-contentful-paint").length > 0);

  // Dua navigasi klien lewat tautan kepala situs; laporan FCP dan LCP navigasi klien terkirim di sini.
  await page.getByRole("banner").getByRole("link", { name: "Verifikasi" }).click();
  await expect(page).toHaveURL(/\/verifikasi$/);
  await page.waitForTimeout(1000);
  await page.getByRole("banner").getByRole("link", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/\/masuk$/);
  await expect.poll(() => status.length, { timeout: 5000 }).toBeGreaterThanOrEqual(4);

  expect(status.filter((s) => s !== 204), `status /api/vitals: ${status.join(", ")}`).toEqual([]);
});
