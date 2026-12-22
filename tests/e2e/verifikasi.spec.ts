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
