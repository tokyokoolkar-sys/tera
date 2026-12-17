# Changelog

Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/); versi mengikuti milestone mata kuliah.

> **Catatan jujur tentang riwayat.** Repositori ini dimulai ulang pada 18 Desember 2026 dengan produk baru
> (Tera). Milestone 1 sebelumnya dikerjakan di repositori lain. Tag di sini dibuat pada tanggal sebenarnya
> dan tidak dimundurkan; rentang waktu yang rapat antar-tag mencerminkan pengerjaan ulang tersebut.

## [0.2.0] — 2026-12-18

### Ditambahkan
- PostgreSQL 18 (Docker Compose, hanya terikat ke 127.0.0.1) dan Prisma ORM 7 dengan adapter `pg`.
- Migrasi awal, termasuk indeks unik parsial `kunci_tanda_satu_aktif_per_pemilik` (satu kunci AKTIF per penerbit).
- Akun dengan Better Auth: daftar (selalu PENERIMA), masuk, keluar; sesi di basis data, cookie httpOnly;
  validasi pendaftaran di server memakai skema Zod yang sama dengan formulir; pembatasan laju masuk/daftar.
- CRUD kegiatan dan sertifikat lewat Server Actions: validasi Zod di server, galat per field, kepemilikan
  diperiksa di setiap kueri (objek milik orang lain → 404).
- Email penerima disimpan sebagai ciphertext AES-256-GCM (AAD terikat id sertifikat) dengan indeks buta HMAC-SHA256.
- Kunci tanda tangan Ed25519 per penerbit, dibuat saat pertama dibutuhkan, kunci privat dibungkus KEK turunan HKDF.
- Koreksi sertifikat menandatangani ulang; berkas versi lama menjadi TIDAK_SAH.
- Unduh berkas `.tera.json` (tanpa email) untuk penerbit dan penerima.
- Seed data sintetis sesuai TP Modul 12; uji integrasi terhadap basis data `tera_test`.

### Diubah
- Verifikasi publik kini membaca PostgreSQL; data tiruan v0.1 (`src/lib/contoh.ts`) dihapus.
- Pesan "wajib diisi" dibedakan dari pesan "format salah" untuk kategori, tanggal mulai, dan peran.

## [0.1.0] — 2026-12-18

### Ditambahkan
- Antarmuka: beranda, verifikasi (kode dan berkas), hasil verifikasi, dasbor penerbit tiruan, masuk.
- Komponen reusable dan validasi sisi klien dengan Zod.
- Komponen kriptografi `node:crypto`: JSON kanonis, kode CSPRNG 80 bit, SHA-256, HMAC, AES-256-GCM, HKDF, Ed25519.
- Penilaian verifikasi murni (SAH, DICABUT, TIDAK_SAH, PALSU) dengan uji unit.
