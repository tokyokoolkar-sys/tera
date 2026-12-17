-- CreateEnum
CREATE TYPE "StatusNotifikasi" AS ENUM ('BELUM', 'TERKIRIM', 'GAGAL', 'NONAKTIF');

-- AlterTable
ALTER TABLE "sertifikat" ADD COLUMN     "notifikasiGalat" VARCHAR(200),
ADD COLUMN     "notifikasiPada" TIMESTAMP(3),
ADD COLUMN     "notifikasiStatus" "StatusNotifikasi" NOT NULL DEFAULT 'BELUM';
