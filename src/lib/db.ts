import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma/client";

// Satu PrismaClient per proses. Saat pengembangan, modul dimuat ulang oleh HMR; instans
// disimpan di globalThis agar tidak membuka pool koneksi baru setiap kali berkas berubah.

const globalUntukPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * TERA_LOG_PRISMA=1 mencetak setiap kueri SQL beserta durasinya ke konsol server, untuk penelusuran galat
 * saat pengembangan. Diabaikan di produksi: log kueri dapat memuat nilai parameter dan memperlambat respons.
 */
function levelLog(): Prisma.LogLevel[] {
  const rinci = process.env.TERA_LOG_PRISMA === "1" && process.env.NODE_ENV !== "production";
  return rinci ? ["query", "info", "warn", "error"] : ["warn", "error"];
}

function buatKlien(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL belum diatur");
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }), log: levelLog() });
}

export const db = globalUntukPrisma.prisma ?? buatKlien();

if (process.env.NODE_ENV !== "production") {
  globalUntukPrisma.prisma = db;
}
