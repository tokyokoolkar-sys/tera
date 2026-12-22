import { defineConfig, devices } from "@playwright/test";
import { envE2E, PORT_E2E, URL_E2E } from "./tests/e2e/lingkungan";

// Uji E2E terhadap build produksi (`npm run build` lebih dulu), di port 3100 dan basis data uji.
// Proyek "setup" masuk lewat formulir untuk setiap akun seed lalu menyimpan storageState;
// proyek "chromium" memakai berkas itu sehingga setiap uji tidak perlu masuk ulang.

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  // Uji berbagi satu basis data yang di-seed sekali; satu worker agar urutan perubahan dapat diduga.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: URL_E2E,
    locale: "id-ID",
    timezoneId: "Asia/Jakarta",
    // Jejak hanya disimpan bila gagal, di test-results/ (diabaikan git): jejak dapat memuat isi formulir masuk.
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /.*\.setup\.ts/, use: { channel: "chrome" } },
    {
      name: "chrome",
      // Chrome stabil yang terpasang (juga tersedia di runner GitHub Actions), bukan Chromium unduhan Playwright.
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
      dependencies: ["setup"],
      testIgnore: /.*\.setup\.ts/,
    },
  ],
  webServer: {
    command: `npx next start -p ${PORT_E2E}`,
    url: `${URL_E2E}/api/health`,
    env: envE2E(),
    // Tidak memakai server yang sudah berjalan: server lain di port ini bisa terhubung ke basis data pengembangan.
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
