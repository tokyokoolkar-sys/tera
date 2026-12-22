import { execFileSync } from "node:child_process";
import path from "node:path";
import { Client } from "pg";
import { envE2E } from "./lingkungan";

// Sekali sebelum seluruh uji E2E: migrasi, kosongkan, lalu isi basis data uji dengan seed sintetis
// yang sama dengan pengembangan (prisma/seed.ts). envE2E() menolak basis data yang tidak berakhiran _test.

export default async function globalSetup() {
  const env = { ...process.env, ...envE2E() };
  // CLI dijalankan langsung lewat Node (tanpa shell) agar argumen tidak pernah diinterpretasi shell.
  execFileSync(process.execPath, [path.resolve("node_modules/prisma/build/index.js"), "migrate", "deploy"], {
    env,
    stdio: "pipe",
  });

  const klien = new Client({ connectionString: env.DATABASE_URL });
  await klien.connect();
  try {
    await klien.query(
      'TRUNCATE TABLE "sertifikat", "kunci_tanda", "kegiatan", "session", "account", "verification", "user" CASCADE',
    );
  } finally {
    await klien.end();
  }

  execFileSync(
    process.execPath,
    [path.resolve("node_modules/tsx/dist/cli.mjs"), "--conditions=react-server", "prisma/seed.ts"],
    { env, stdio: "pipe" },
  );
}
