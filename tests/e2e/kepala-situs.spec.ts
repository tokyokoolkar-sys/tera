import { expect, type Page, test } from "@playwright/test";
import { AKUN_E2E, kataSandiSeed } from "./lingkungan";

// Kepala situs membaca sesi di klien agar halaman publik tetap statis. Modul 14: klien Better Auth tidak lagi
// ikut di setiap halaman; kepala situs membaca /api/auth/get-session langsung dan kode keluar baru dimuat
// (import dinamis) saat tombol "Keluar" diklik. Uji ini mengunci perilaku kepala situs dan pemuatan malas itu.
//
// Masuk dilakukan di konteks baru (bukan storageState bersama): keluar menghapus sesi di server, dan sesi
// bersama dipakai uji lain.

test.use({ storageState: { cookies: [], origins: [] } });

/** Mengumpulkan isi setiap skrip yang diunduh halaman sejak fungsi ini dipanggil. */
function rekamSkrip(page: Page) {
  const isi: Promise<{ url: string; teks: string }>[] = [];
  page.on("response", (r) => {
    if (r.request().resourceType() === "script") isi.push(r.text().then((teks) => ({ url: r.url(), teks })));
  });
  return () => Promise.all(isi);
}

const memuatBetterAuth = (teks: string) => teks.includes("better-auth");

test("halaman publik tanpa sesi tidak mengunduh klien Better Auth", async ({ page }) => {
  const skrip = rekamSkrip(page);
  await page.goto("/");
  await expect(page.getByRole("banner").getByRole("link", { name: "Masuk" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  const semua = await skrip();
  expect(semua.length).toBeGreaterThan(0);
  expect(semua.filter((s) => memuatBetterAuth(s.teks)).map((s) => s.url)).toEqual([]);
});

test("masuk mengganti kepala situs tanpa muat ulang; Keluar memuat kodenya saat diklik lalu mengakhiri sesi", async ({
  page,
}) => {
  const akun = AKUN_E2E.dedi;
  await page.goto("/masuk");
  await page.getByLabel("Email").fill(akun.email);
  await page.getByLabel("Kata sandi").fill(kataSandiSeed());
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/\/dasbor$/);

  const kepala = page.getByRole("banner");
  const tombolKeluar = kepala.getByRole("button", { name: `Keluar (${akun.nama.split(" ")[0]})` });
  await expect(tombolKeluar).toBeVisible();
  await expect(kepala.getByRole("link", { name: "Dasbor" })).toBeVisible();

  // Halaman /masuk memuat klien Better Auth untuk formulirnya, dan navigasi klien ke /dasbor mewarisi modul
  // yang sudah termuat. Muat penuh halaman lain agar pemuatan malas dapat diamati dari awal.
  const skripMuatPenuh = rekamSkrip(page);
  await page.goto("/verifikasi");
  await expect(tombolKeluar).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect((await skripMuatPenuh()).filter((s) => memuatBetterAuth(s.teks)).map((s) => s.url)).toEqual([]);

  const skripSaatKeluar = rekamSkrip(page);
  await tombolKeluar.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(kepala.getByRole("link", { name: "Masuk" })).toBeVisible();
  // Kode keluar (klien Better Auth) diunduh setelah klik, bukan saat halaman dibuka.
  expect((await skripSaatKeluar()).some((s) => memuatBetterAuth(s.teks))).toBe(true);

  // Sesi benar-benar berakhir di server, bukan hanya di tampilan.
  await page.goto("/dasbor");
  await expect(page).toHaveURL(/\/masuk\?kembali=%2Fdasbor$/);
});
