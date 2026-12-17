-- CreateEnum
CREATE TYPE "Peran" AS ENUM ('PENERBIT', 'PENERIMA');

-- CreateEnum
CREATE TYPE "KategoriKegiatan" AS ENUM ('SEMINAR', 'LOMBA', 'PELATIHAN', 'KEPANITIAAN', 'LAINNYA');

-- CreateEnum
CREATE TYPE "PeranSertifikat" AS ENUM ('PESERTA', 'PEMBICARA', 'PANITIA', 'PEMENANG');

-- CreateEnum
CREATE TYPE "StatusSertifikat" AS ENUM ('TERBIT', 'DICABUT');

-- CreateEnum
CREATE TYPE "StatusKunci" AS ENUM ('AKTIF', 'NONAKTIF', 'DICABUT');

-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "role" "Peran" NOT NULL DEFAULT 'PENERIMA',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kegiatan" (
    "id" UUID NOT NULL,
    "nama" VARCHAR(120) NOT NULL,
    "deskripsi" VARCHAR(1000),
    "kategori" "KategoriKegiatan" NOT NULL,
    "lokasi" VARCHAR(120) NOT NULL,
    "tanggalMulai" DATE NOT NULL,
    "tanggalSelesai" DATE,
    "penerbitId" TEXT NOT NULL,
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diperbaruiPada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kegiatan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sertifikat" (
    "id" UUID NOT NULL,
    "kode" VARCHAR(24) NOT NULL,
    "kegiatanId" UUID NOT NULL,
    "namaPenerima" VARCHAR(100) NOT NULL,
    "peran" "PeranSertifikat" NOT NULL,
    "emailTerenkripsi" TEXT NOT NULL,
    "emailIndeks" CHAR(64) NOT NULL,
    "status" "StatusSertifikat" NOT NULL DEFAULT 'TERBIT',
    "alasanCabut" VARCHAR(200),
    "dicabutPada" TIMESTAMP(3),
    "diterbitkanPada" TIMESTAMP(3) NOT NULL,
    "payload" TEXT NOT NULL,
    "tandaTangan" VARCHAR(100) NOT NULL,
    "sidikJari" CHAR(64) NOT NULL,
    "kunciId" VARCHAR(40) NOT NULL,
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diperbaruiPada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sertifikat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kunci_tanda" (
    "id" VARCHAR(40) NOT NULL,
    "pemilikId" TEXT NOT NULL,
    "kunciPublik" VARCHAR(64) NOT NULL,
    "kunciPrivatTerbungkus" TEXT NOT NULL,
    "status" "StatusKunci" NOT NULL DEFAULT 'AKTIF',
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dinonaktifkanPada" TIMESTAMP(3),
    "dicabutPada" TIMESTAMP(3),
    "dicabutSejak" TIMESTAMP(3),
    "alasanCabut" VARCHAR(200),

    CONSTRAINT "kunci_tanda_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "session_userId_idx" ON "session"("userId");

-- CreateIndex
CREATE INDEX "account_userId_idx" ON "account"("userId");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- CreateIndex
CREATE INDEX "kegiatan_penerbitId_idx" ON "kegiatan"("penerbitId");

-- CreateIndex
CREATE UNIQUE INDEX "sertifikat_kode_key" ON "sertifikat"("kode");

-- CreateIndex
CREATE INDEX "sertifikat_kegiatanId_idx" ON "sertifikat"("kegiatanId");

-- CreateIndex
CREATE INDEX "sertifikat_emailIndeks_idx" ON "sertifikat"("emailIndeks");

-- CreateIndex
CREATE INDEX "sertifikat_kunciId_idx" ON "sertifikat"("kunciId");

-- CreateIndex
CREATE INDEX "kunci_tanda_pemilikId_status_idx" ON "kunci_tanda"("pemilikId", "status");

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kegiatan" ADD CONSTRAINT "kegiatan_penerbitId_fkey" FOREIGN KEY ("penerbitId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sertifikat" ADD CONSTRAINT "sertifikat_kegiatanId_fkey" FOREIGN KEY ("kegiatanId") REFERENCES "kegiatan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sertifikat" ADD CONSTRAINT "sertifikat_kunciId_fkey" FOREIGN KEY ("kunciId") REFERENCES "kunci_tanda"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kunci_tanda" ADD CONSTRAINT "kunci_tanda_pemilikId_fkey" FOREIGN KEY ("pemilikId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Ditambahkan manual: satu penerbit hanya boleh memiliki satu kunci tanda tangan AKTIF.
-- Prisma belum dapat menyatakan indeks unik parsial di schema.prisma, jadi indeks ini
-- ditulis langsung dan ikut setiap `prisma migrate deploy`.
CREATE UNIQUE INDEX "kunci_tanda_satu_aktif_per_pemilik" ON "kunci_tanda" ("pemilikId") WHERE "status" = 'AKTIF';
