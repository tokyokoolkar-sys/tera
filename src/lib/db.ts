import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Satu PrismaClient per proses. Saat pengembangan, modul dimuat ulang oleh HMR; instans
// disimpan di globalThis agar tidak membuka pool koneksi baru setiap kali berkas berubah.

const globalUntukPrisma = globalThis as unknown as { prisma?: PrismaClient };

function buatKlien(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL belum diatur");
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

export const db = globalUntukPrisma.prisma ?? buatKlien();

if (process.env.NODE_ENV !== "production") {
  globalUntukPrisma.prisma = db;
}
