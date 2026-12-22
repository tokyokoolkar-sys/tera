import { afterAll, beforeEach } from "vitest";
import { pembatasMasuk } from "@/lib/batas-masuk";
import { db } from "@/lib/db";
import { aturPengirimUji } from "@/lib/surel";
import { kosongkanCacheTiruan } from "../stubs/next-cache";
import { kosongkanKotakSurel, pengirimPalsu } from "./surel-palsu";
import { pastikanBasisDataUji } from "./global-setup";

pastikanBasisDataUji(process.env.DATABASE_URL);

// Email ditangkap di memori, tidak pernah dikirim ke layanan sungguhan saat uji.
aturPengirimUji(pengirimPalsu);

// Setiap uji mulai dari basis data kosong agar tidak bergantung pada urutan.
beforeEach(async () => {
  kosongkanKotakSurel();
  kosongkanCacheTiruan();
  pembatasMasuk.kosongkan();
  await db.$executeRawUnsafe(
    'TRUNCATE TABLE "sertifikat", "kunci_tanda", "kegiatan", "session", "account", "verification", "user" CASCADE',
  );
});

afterAll(async () => {
  await db.$disconnect();
});
