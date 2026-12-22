# Kebutuhan Tera

Daftar kebutuhan produk beserta ID-nya. ID ini dirujuk dari spesifikasi API ([`api/openapi.yaml`](api/openapi.yaml)),
Dokumen Teknis praktikum ([`praktikum/`](praktikum/)), dan tabel uji. Setiap baris menyebut tempat kebutuhan itu
diwujudkan dan uji yang memeriksanya.

Peran: **penerbit** (panitia atau lembaga yang menerbitkan sertifikat; akunnya dibuat pengelola), **penerima**
(pemilik sertifikat; mendaftar sendiri), dan **pemeriksa** (siapa pun, tanpa akun).

## Kebutuhan fungsional

| ID | Kebutuhan | Halaman | Endpoint | Uji |
|---|---|---|---|---|
| KF-01 | Penerbit mengelola kegiatan miliknya: buat, lihat, ubah, hapus. Kegiatan yang sudah punya sertifikat tidak dapat dihapus. | `/dasbor`, `/dasbor/kegiatan/baru`, `/dasbor/kegiatan/{id}`, `/dasbor/kegiatan/{id}/ubah` | `GET`, `POST /api/v1/kegiatan`; `GET`, `PATCH`, `DELETE /api/v1/kegiatan/{id}` | `kegiatan.test.ts`, `api.test.ts`, `halaman.test.ts`, `transaksi.test.ts`, E2E `penerbit.spec.ts` |
| KF-02 | Penerbit menerbitkan sertifikat bertanda tangan Ed25519 untuk penerima, dan penerima diberi tahu lewat email. | `/dasbor/kegiatan/{id}` | `GET`, `POST /api/v1/kegiatan/{id}/sertifikat`; `POST /api/v1/sertifikat/{id}/notifikasi` | `sertifikat.test.ts`, `api.test.ts` |
| KF-03 | Penerbit mengoreksi, mencabut, dan menghapus sertifikat yang ia terbitkan. | `/dasbor/sertifikat/{id}` | `PATCH`, `DELETE /api/v1/sertifikat/{id}`; `POST /api/v1/sertifikat/{id}/cabut` | `sertifikat.test.ts`, `api.test.ts`, `transaksi.test.ts` |
| KF-04 | Penerima melihat dan mengunduh sertifikat untuk emailnya, hanya setelah email itu terverifikasi. | `/dasbor`, `/dasbor/sertifikat/{id}` | `GET /api/v1/sertifikat`; `GET /api/v1/sertifikat/{id}`; `GET /api/v1/sertifikat/{id}/berkas` | `auth.test.ts`, `api.test.ts`, E2E `akses.spec.ts` |
| KF-05 | Siapa pun memeriksa keaslian sertifikat lewat kode atau berkas `.tera.json`, tanpa akun. | `/verifikasi`, `/verifikasi/{kode}` | `GET /api/v1/verifikasi/{kode}`; `POST /api/v1/verifikasi` | `periksa.test.ts`, `verifikasi.test.ts`, `api.test.ts`, E2E `verifikasi.spec.ts` |
| KF-06 | Penerbit merotasi dan mencabut kunci tanda tangannya; kunci publik dapat dibaca siapa pun. | `/dasbor/kunci` | `GET /api/v1/kunci`; `POST /api/v1/kunci/rotasi`; `POST /api/v1/kunci/{kid}/cabut` | `api.test.ts`, `transaksi.test.ts` |

## Kebutuhan nonfungsional

| ID | Kebutuhan | Diwujudkan di | Uji / bukti |
|---|---|---|---|
| KNF-01 | Objek milik akun lain tidak dapat dibaca, diubah, atau ditebak keberadaannya: dijawab sama dengan objek yang tidak ada (404). | Filter kepemilikan di setiap kueri layanan (`src/lib/layanan/`) | `kegiatan-idor.test.ts`, `api.test.ts` (akses tidak sah), E2E `akses.spec.ts` |
| KNF-02 | Galat API berbentuk Problem Details (RFC 9457) dengan `Content-Type: application/problem+json`, tanpa detail teknis. | `src/lib/api/masalah.ts`, `src/lib/api/rute.ts` | `api.test.ts`; [`praktikum/modul-08.md`](praktikum/modul-08.md) §3 |
| KNF-03 | Daftar API dipaginasi dengan kursor, paling banyak 100 baris per halaman (bawaan 50). | `src/lib/validasi/halaman.ts`, `src/lib/layanan/halaman.ts` | `halaman.test.ts`; [`praktikum/modul-08.md`](praktikum/modul-08.md) §6 |
| KNF-04 | Email penerima tersimpan terenkripsi (AES-256-GCM) dan tidak tercetak di sertifikat; kunci privat hanya tersimpan terbungkus. | `src/lib/layanan/rahasia.ts`, `src/lib/layanan/kunci.ts` | `tests/unit/kripto/`; [`kriptografi.md`](kriptografi.md) |
| KNF-05 | Tidak ada kredensial, token, atau data pribadi di repositori; konfigurasi lewat environment variable dengan contoh tanpa nilai rahasia. | `.env.example`, `.env.test.example` | [`keamanan.md`](keamanan.md) |
