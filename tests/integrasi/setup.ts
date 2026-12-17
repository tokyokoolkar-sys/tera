import { afterAll, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { pastikanBasisDataUji } from "./global-setup";

pastikanBasisDataUji(process.env.DATABASE_URL);

// Setiap uji mulai dari basis data kosong agar tidak bergantung pada urutan.
beforeEach(async () => {
  await db.$executeRawUnsafe(
    'TRUNCATE TABLE "sertifikat", "kunci_tanda", "kegiatan", "session", "account", "verification", "user" CASCADE',
  );
});

afterAll(async () => {
  await db.$disconnect();
});
