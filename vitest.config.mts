import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "dotenv";
import { defineConfig } from "vitest/config";

// Uji integrasi membaca .env.test (lokal) atau variabel lingkungan CI. Nilainya tidak pernah
// dicetak; tests/integrasi/global-setup.ts menolak berjalan bila nama basis data tidak berakhiran _test.
const envUji = {
  ...(existsSync(".env.test") ? parse(readFileSync(".env.test")) : {}),
  TERA_UJI: "1",
  // Uji tidak boleh bergantung pada jaringan; pemeriksaan kata sandi bocor diuji dengan fetch tiruan.
  TERA_HIBP: "nonaktif",
};

const alias = {
  "@": path.resolve(import.meta.dirname, "src"),
  "server-only": path.resolve(import.meta.dirname, "tests/stubs/server-only.ts"),
  // Route Handler dipanggil tanpa server Next.js; cache data diganti tiruan di memori (lihat berkasnya).
  "next/cache": path.resolve(import.meta.dirname, "tests/stubs/next-cache.ts"),
};

export default defineConfig({
  resolve: { alias },
  test: {
    coverage: {
      provider: "v8",
      include: ["src/lib/**/*.ts", "src/app/api/**/*.ts"],
      exclude: ["src/generated/**"],
      reporter: ["text", "html", "json-summary"],
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        extends: true,
        test: {
          name: "integrasi",
          include: ["tests/integrasi/**/*.test.ts"],
          environment: "node",
          env: envUji,
          globalSetup: ["tests/integrasi/global-setup.ts"],
          setupFiles: ["tests/integrasi/setup.ts"],
          // Setiap berkas mengosongkan tabel yang sama; menjalankannya bersamaan akan saling merusak.
          fileParallelism: false,
          testTimeout: 20_000,
          hookTimeout: 30_000,
        },
      },
    ],
  },
});
