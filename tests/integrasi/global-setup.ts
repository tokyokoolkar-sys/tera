import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "dotenv";

// Sekali sebelum seluruh uji integrasi: pastikan basis data uji, lalu terapkan migrasi.

export function pastikanBasisDataUji(url: string | undefined): string {
  if (!url) throw new Error("DATABASE_URL untuk uji belum diatur (salin .env.test.example menjadi .env.test)");
  const nama = new URL(url).pathname.replace(/^\//, "");
  if (!nama.endsWith("_test")) {
    // Pagar terhadap TRUNCATE di basis data pengembangan atau produksi.
    throw new Error(`Uji integrasi menolak berjalan: nama basis data "${nama}" tidak berakhiran _test`);
  }
  return url;
}

export default function setup() {
  const envBerkas = existsSync(".env.test") ? parse(readFileSync(".env.test")) : {};
  const url = pastikanBasisDataUji(envBerkas.DATABASE_URL ?? process.env.DATABASE_URL);
  // CLI Prisma dijalankan langsung lewat Node (tanpa shell) agar argumen tidak pernah diinterpretasi shell.
  execFileSync(process.execPath, [path.resolve("node_modules/prisma/build/index.js"), "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: "pipe",
  });
}
