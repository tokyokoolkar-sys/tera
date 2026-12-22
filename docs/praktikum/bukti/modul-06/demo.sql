\echo '== 1. RESTRICT: hapus kegiatan yang masih punya sertifikat, tanpa transaksi'
SELECT k.nama, count(s.id) AS sertifikat FROM kegiatan k LEFT JOIN sertifikat s ON s."kegiatanId" = k.id WHERE k.nama = 'Pelatihan Next.js Dasar' GROUP BY k.nama;
DELETE FROM kegiatan WHERE nama = 'Pelatihan Next.js Dasar';
SELECT count(*) AS kegiatan_masih_ada FROM kegiatan WHERE nama = 'Pelatihan Next.js Dasar';

\echo '== 2. Rotasi kunci Bunga TANPA transaksi: langkah 1 berhasil, langkah 2 gagal'
\echo '-- sebelum'
SELECT status, count(*) FROM kunci_tanda WHERE "pemilikId" = (SELECT id FROM "user" WHERE name = 'Bunga Lestari') GROUP BY status ORDER BY status;
UPDATE kunci_tanda SET status = 'NONAKTIF', "dinonaktifkanPada" = now() WHERE "pemilikId" = (SELECT id FROM "user" WHERE name = 'Bunga Lestari') AND status = 'AKTIF';
-- Langkah 2 dibuat gagal: kunciPrivatTerbungkus NOT NULL tidak diisi.
INSERT INTO kunci_tanda (id, "pemilikId", "kunciPublik") SELECT 'kt_demo_m06', id, 'x' FROM "user" WHERE name = 'Bunga Lestari';
\echo '-- sesudah: langkah 1 tertinggal, Bunga tidak punya kunci AKTIF'
SELECT status, count(*) FROM kunci_tanda WHERE "pemilikId" = (SELECT id FROM "user" WHERE name = 'Bunga Lestari') GROUP BY status ORDER BY status;
\echo '-- (pemulihan manual untuk percobaan berikutnya)'
UPDATE kunci_tanda SET status = 'AKTIF', "dinonaktifkanPada" = NULL WHERE "pemilikId" = (SELECT id FROM "user" WHERE name = 'Bunga Lestari');

\echo '== 3. Rotasi kunci Bunga DENGAN transaksi: langkah 2 gagal, seluruhnya dibatalkan'
\echo '-- sebelum'
SELECT status, count(*) FROM kunci_tanda WHERE "pemilikId" = (SELECT id FROM "user" WHERE name = 'Bunga Lestari') GROUP BY status ORDER BY status;
BEGIN;
UPDATE kunci_tanda SET status = 'NONAKTIF', "dinonaktifkanPada" = now() WHERE "pemilikId" = (SELECT id FROM "user" WHERE name = 'Bunga Lestari') AND status = 'AKTIF';
INSERT INTO kunci_tanda (id, "pemilikId", "kunciPublik") SELECT 'kt_demo_m06', id, 'x' FROM "user" WHERE name = 'Bunga Lestari';
SELECT 1;
ROLLBACK;
\echo '-- sesudah: kunci lama tetap AKTIF'
SELECT status, count(*) FROM kunci_tanda WHERE "pemilikId" = (SELECT id FROM "user" WHERE name = 'Bunga Lestari') GROUP BY status ORDER BY status;

\echo '== 4. Constraint unik parsial: kunci AKTIF kedua untuk penerbit yang sama'
INSERT INTO kunci_tanda (id, "pemilikId", "kunciPublik", "kunciPrivatTerbungkus") SELECT 'kt_demo_m06', id, 'x', 'x' FROM "user" WHERE name = 'Bunga Lestari';
