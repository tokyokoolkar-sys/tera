import { expect, test as setup } from "@playwright/test";
import { AKUN_E2E, berkasSesi, kataSandiSeed, type KunciAkun } from "./lingkungan";

// Masuk lewat formulir /masuk sungguhan (bukan memanggil API langsung), lalu menyimpan cookie sesi.

for (const kunci of Object.keys(AKUN_E2E) as KunciAkun[]) {
  const akun = AKUN_E2E[kunci];
  setup(`masuk sebagai ${akun.nama}`, async ({ page }) => {
    await page.goto("/masuk");
    await page.getByLabel("Email").fill(akun.email);
    await page.getByLabel("Kata sandi").fill(kataSandiSeed());
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page).toHaveURL(/\/dasbor$/);
    await expect(page.getByText(akun.nama).first()).toBeVisible();
    await page.context().storageState({ path: berkasSesi(kunci) });
  });
}
