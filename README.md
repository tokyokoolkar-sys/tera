# Tera — sertifikat kegiatan kampus yang dapat dibuktikan

Tera adalah aplikasi web untuk menerbitkan sertifikat kegiatan kampus (seminar, lomba, pelatihan,
kepanitiaan) yang **ditandatangani secara digital**, dan untuk memeriksa keaslian sertifikat itu
**tanpa akun**. Nama *Tera* diambil dari *cap tera*, segel resmi yang menandai alat ukur sudah diperiksa.

Produk bersama mata kuliah Pengembangan Aplikasi Web, Praktikum Pengembangan Aplikasi Web, dan
Kriptografi, Universitas Pertamina. Seluruh data contoh bersifat sintetis.

## Masalah dan pengguna

Sertifikat kegiatan kampus biasanya berupa PDF atau gambar. Nama, peran, atau tanggalnya mudah diedit,
dan pemeriksa (HRD, panitia beasiswa, dosen pembimbing) tidak punya cara cepat untuk memastikan sertifikat
itu benar diterbitkan oleh panitia dan belum dicabut.

| Pengguna | Kebutuhan |
|---|---|
| **Penerbit** (panitia, himpunan, dosen) | Menerbitkan sertifikat untuk banyak penerima, mencabut sertifikat yang salah |
| **Penerima** (mahasiswa) | Menyimpan dan membagikan sertifikat yang dapat dibuktikan keasliannya |
| **Pemeriksa** (siapa pun, tanpa akun) | Memastikan sertifikat asli, isinya tidak diubah, dan masih berlaku |

## Kebutuhan kriptografi

| Data | Tujuan keamanan | Prioritas | Mekanisme |
|---|---|---|---|
| Isi sertifikat (nama, peran, kegiatan, tanggal, penerbit) | Integritas dan keaslian asal | Tinggi | Tanda tangan Ed25519 atas JSON kanonis |
| Kode sertifikat | Tidak dapat ditebak (mencegah enumerasi penerima) | Tinggi | 80 bit CSPRNG, base32 Crockford |
| Email penerima | Kerahasiaan dan integritas saat tersimpan; pencarian tanpa dekripsi | Sedang | AES-256-GCM dengan AAD terikat id baris; indeks buta HMAC-SHA256 |
| Kunci privat penerbit | Kerahasiaan, dapat dirotasi dan dicabut | Tinggi | Dibungkus AES-256-GCM dengan KEK turunan HKDF; AAD memuat kid dan pemilik |
| Kata sandi akun | Tidak dapat dibalik bila basis data bocor | Tinggi | scrypt (bawaan Better Auth) |

## Status fitur

| Versi | Isi |
|---|---|
| v0.1 (Milestone 1) | Antarmuka statis, komponen reusable, validasi klien dengan Zod, komponen kriptografi dasar, verifikasi atas data tiruan yang ditandatangani sungguhan |
| v0.2 (Milestone 2) | PostgreSQL + Prisma 7 (migrasi, seed sintetis), akun dengan Better Auth, CRUD kegiatan dan sertifikat lewat Server Actions dengan validasi Zod di server, email penerima terenkripsi AES-256-GCM + indeks buta HMAC, penerbitan bertanda tangan Ed25519 dengan kunci per penerbit, uji integrasi |
| v0.3 (Milestone 3) | Direncanakan: REST API `/api/v1` + OpenAPI, rotasi dan pencabutan kunci dari dasbor, verifikasi email lewat layanan eksternal, pengujian keamanan |

### Aturan akses (v0.2)

| Peran | Boleh | Ditolak dengan |
|---|---|---|
| Pemeriksa (tanpa akun) | Memeriksa kode atau berkas `.tera.json` | — |
| Penerima | Melihat dan mengunduh sertifikat yang ditujukan ke emailnya, **setelah email terverifikasi** | Objek orang lain: 404 |
| Penerbit | CRUD kegiatan dan sertifikat **miliknya**; koreksi (tanda tangan ulang), cabut, hapus | Objek penerbit lain: 404; halaman penerbit oleh penerima: dialihkan |

Akun penerbit tidak dapat dibuat lewat pendaftaran publik agar nama lembaga tidak dapat ditiru; pendaftaran
selalu menghasilkan peran PENERIMA (field `role` dari klien diabaikan, diuji di `tests/integrasi/auth.test.ts`).

## Rancangan komponen kriptografi

| Komponen | Masukan | Proses | Keluaran |
|---|---|---|---|
| `kanonis()` | Objek berisi string | Urutkan kunci (subset RFC 8785), tanpa spasi; angka/boolean/larik ditolak | String JSON tunggal untuk data yang sama |
| `buatKodeSertifikat()` | — | 10 byte dari `crypto.randomBytes` (CSPRNG) → base32 Crockford | `TERA-XXXX-XXXX-XXXX-XXXX` |
| `sha256Hex()` | Payload kanonis | SHA-256 | Sidik jari 64 karakter hex |
| `tandatangani()` / `verifikasiTanda()` | Payload kanonis, kunci Ed25519 | `"tera-sertifikat-v1\0" ‖ payload` ditandatangani Ed25519 | Tanda tangan 64 byte (base64url) / `true`–`false` |
| `enkripsi()` / `dekripsi()` | Kunci 32 byte, teks, AAD | AES-256-GCM, nonce 96 bit acak, tag 128 bit | `v1.<nonce>.<ciphertext‖tag>` (base64url) |
| `turunkanSubkunci()` | Kunci induk 32 byte | HKDF-SHA256 dengan label `info` per tujuan | Subkunci 32 byte |

Sumber keacakan: `node:crypto.randomBytes` dan `generateKeyPairSync("ed25519")` (CSPRNG sistem operasi).

## Teknologi

Next.js 16 (App Router, Server Actions), React 19, TypeScript, Tailwind CSS 4, Zod 4, PostgreSQL 18,
Prisma ORM 7, Better Auth 1.7, Vitest 5, `node:crypto`.

## Menjalankan secara lokal

Prasyarat: Node.js 24+, Docker (untuk PostgreSQL).

```bash
npm install
npm run kunci:baru            # cetak nilai acak untuk BETTER_AUTH_SECRET dan TERA_MASTER_KEY
cp .env.example .env          # isi nilainya; .env tidak pernah di-commit
cp .env.test.example .env.test
docker compose up -d          # PostgreSQL di 127.0.0.1:5432 (membuat basis data tera dan tera_test)
npx prisma migrate deploy     # terapkan migrasi ke basis data tera
npm run db:seed               # akun dan data sintetis (kata sandi dari SEED_PASSWORD)
npm run dev                   # http://localhost:3000
```

Akun seed (semua sintetis, domain `tera.test`): `andi.penerbit@tera.test` dan `bunga.penerbit@tera.test`
(penerbit), `citra@tera.test` dan `dedi@tera.test` (penerima). Kata sandinya adalah nilai `SEED_PASSWORD`
di `.env` Anda.

## Pengujian

```bash
npm run test:unit       # tanpa basis data: kriptografi, validasi, penilaian verifikasi, pagar keamanan
npm run test:integrasi  # basis data tera_test: layanan, kepemilikan, autentikasi, siklus kunci
npm test                # keduanya
npm run typecheck && npm run lint
```

Uji integrasi menolak berjalan bila nama basis data tidak berakhiran `_test`, karena setiap uji
mengosongkan tabel (`TRUNCATE`).

## Struktur

```
prisma/               schema, migrasi (termasuk indeks unik parsial), seed sintetis
src/app/              halaman, Server Actions (dasbor/aksi.ts), Route Handlers
src/components/       komponen antarmuka reusable
src/lib/kripto/       komponen kriptografi murni (node:crypto)
src/lib/sertifikat/   payload kanonis dan penilaian verifikasi
src/lib/layanan/      logika bisnis: kegiatan, sertifikat, kunci, perlindungan email
src/lib/validasi/     skema Zod (dipakai klien dan server)
src/lib/dal.ts        pembacaan sesi dan pemeriksaan peran
src/proxy.ts          pengalihan optimistik /dasbor (bukan kontrol akses)
tests/unit/           uji unit Vitest
tests/integrasi/      uji integrasi terhadap PostgreSQL
```

## Penggunaan AI

Lihat [`AI_LOG.md`](AI_LOG.md).
