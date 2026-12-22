-- Modul 14: salinan kegiatan.penerbitId di sertifikat, dengan indeks (penerbitId, diterbitkanPada DESC),
-- agar dasbor penerbit membaca 10 sertifikat terbaru langsung dari indeks. EXPLAIN ANALYZE pada 100.250
-- sertifikat satu penerbit: 26,6 ms (seq scan + top-N heapsort) menjadi 0,057 ms (index scan, 10 baris).
-- Bukti: docs/praktikum/bukti/modul-14/.
--
-- Kolom ditambahkan nullable, diisi dari kegiatan, lalu dijadikan NOT NULL, agar migrasi berjalan pada tabel
-- yang sudah berisi data (SQL bawaan Prisma langsung NOT NULL tanpa nilai bawaan dan gagal di tabel berisi).

-- AlterTable
ALTER TABLE "sertifikat" ADD COLUMN "penerbitId" TEXT;

UPDATE "sertifikat" AS s
SET "penerbitId" = k."penerbitId"
FROM "kegiatan" AS k
WHERE k."id" = s."kegiatanId";

ALTER TABLE "sertifikat" ALTER COLUMN "penerbitId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "sertifikat_penerbitId_diterbitkanPada_idx" ON "sertifikat"("penerbitId", "diterbitkanPada" DESC);

-- AddForeignKey
ALTER TABLE "sertifikat" ADD CONSTRAINT "sertifikat_penerbitId_fkey" FOREIGN KEY ("penerbitId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
