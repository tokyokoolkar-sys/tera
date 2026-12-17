import "dotenv/config";
import { defineConfig } from "prisma/config";

// DATABASE_URL dibaca dari environment (.env lokal atau secret CI). Bila tidak ada, datasource
// dikosongkan agar `prisma generate` (postinstall) tetap berjalan pada klon baru atau tahap build
// Docker yang belum punya basis data; perintah migrate akan gagal dengan pesan yang jelas.
const url = process.env.DATABASE_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx --conditions=react-server prisma/seed.ts",
  },
  ...(url ? { datasource: { url } } : {}),
});
