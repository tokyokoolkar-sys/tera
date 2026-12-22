# Tera — sertifikat kegiatan kampus yang dapat dibuktikan

Tera adalah aplikasi web untuk menerbitkan sertifikat kegiatan kampus (seminar, lomba, pelatihan,
kepanitiaan) yang **ditandatangani secara digital**, dan untuk memeriksa keaslian sertifikat itu
**tanpa akun**. Nama *Tera* diambil dari *cap tera*, segel resmi yang menandai alat ukur sudah diperiksa.

Produk bersama mata kuliah Pengembangan Aplikasi Web, Praktikum Pengembangan Aplikasi Web, dan
Kriptografi, Universitas Pertamina. Seluruh data contoh bersifat sintetis.

## Dokumen Milestone 3 (v0.3)

| Mata kuliah | Bagian | Dokumen |
|---|---|---|
| Pengembangan Aplikasi Web | A1 Desain API | [`docs/api/README.md`](docs/api/README.md) (resource, alasan desain), [`docs/api/masalah.md`](docs/api/masalah.md) (RFC 9457) |
| | A2 Endpoint dan pengujian | `src/app/api/v1/`, [`tests/integrasi/api.test.ts`](tests/integrasi/api.test.ts), [`docs/evaluasi/laporan-uji.md`](docs/evaluasi/laporan-uji.md) |
| | A3 Integrasi layanan | [`docs/api/README.md` § Layanan eksternal](docs/api/README.md#layanan-eksternal), `src/lib/surel/`, `src/lib/pwned.ts` |
| | A4 Dokumentasi API | [`docs/api/openapi.yaml`](docs/api/openapi.yaml), keterlacakan di [`docs/api/README.md`](docs/api/README.md#keterlacakan-endpoint--uji) dan [`tests/unit/openapi.test.ts`](tests/unit/openapi.test.ts) |
| | B1–B4 Autentikasi, OWASP, uji keamanan, dokumentasi | [`docs/keamanan.md`](docs/keamanan.md) |
| Kriptografi | A1–A2 Mekanisme kunci publik, peran kunci, alur data | [`docs/kriptografi.md` Bagian A](docs/kriptografi.md#bagian-a--mekanisme-kunci-publik-pada-alur-utama) |
| | A3 Skenario uji alur utama | [`EVALUASI.md` §A3](EVALUASI.md#a3-skenario-uji-alur-utama) |
| | B1, B3 Rancangan fitur dan siklus hidup kunci | [`docs/kriptografi.md` Bagian B](docs/kriptografi.md#bagian-b--fitur-siklus-hidup-kunci-penanda-tangan-dan-penanganan-kompromi) |
| | B2 Keputusan dan alternatif | [`KEPUTUSAN.md`](KEPUTUSAN.md) |
| | B4 Uji fitur (sebelum/sesudah) | [`EVALUASI.md` §B4](EVALUASI.md#b4-uji-fitur-sebelum-dan-sesudah) |
| Keduanya | Penggunaan AI | [`AI_LOG.md`](AI_LOG.md) |

## Bukti Milestone 1 dan 2 (susulan)

Produk berganti ke Tera di tengah semester dengan izin dosen. Bukti yang belum ada di tag `v0.1` dan `v0.2`
dibuat pada 19 Desember 2026 dari ekspor bersih kedua tag itu, lalu ditambahkan di sini. Kode dan tag kedua
versi tidak diubah.

| Mata kuliah | Tugas (tag) | Dokumen |
|---|---|---|
| Pengembangan Aplikasi Web | Tugas 1 (`v0.1`) | [`docs/evaluasi/milestone-1.md`](docs/evaluasi/milestone-1.md): Lighthouse Accessibility, tangkapan layar ponsel/tablet/desktop, validasi sisi klien |
| | Tugas 2 (`v0.2`) | [`docs/evaluasi/milestone-2.md`](docs/evaluasi/milestone-2.md): sepuluh skenario CRUD dan relasi, tiga bukti validasi server, hasil uji v0.2 |
| Kriptografi | Tugas 1 (`v0.1`) | [`README.md` pada tag `v0.1`](https://github.com/tokyokoolkar-sys/tera/blob/v0.1/README.md): kebutuhan kriptografi, rancangan komponen; uji `tests/unit/kripto/` |
| | Tugas 2 (`v0.2`) | [`KEPUTUSAN.md` K6](KEPUTUSAN.md#k6-perlindungan-email-penerima-aes-256-gcm-dengan-aad-per-baris--indeks-buta-hmac): kebutuhan → mekanisme → alasan, parameter AES-256-GCM |

## Masalah dan pengguna

Sertifikat kegiatan kampus biasanya berupa PDF atau gambar. Nama, peran, atau tanggalnya mudah diedit,
dan pemeriksa (HRD, panitia beasiswa, dosen pembimbing) tidak punya cara cepat untuk memastikan sertifikat
itu benar diterbitkan oleh panitia dan belum dicabut.

| Pengguna | Kebutuhan |
|---|---|
| **Penerbit** (panitia, himpunan, dosen) | Menerbitkan sertifikat untuk banyak penerima, mencabut sertifikat yang salah, menangani kunci yang bocor |
| **Penerima** (mahasiswa) | Menyimpan dan membagikan sertifikat yang dapat dibuktikan keasliannya |
| **Pemeriksa** (siapa pun, tanpa akun) | Memastikan sertifikat asli, isinya tidak diubah, dan masih berlaku |

## Status fitur

| Versi | Isi |
|---|---|
| v0.1 (Milestone 1) | Antarmuka, komponen reusable, validasi klien dengan Zod, komponen kriptografi dasar, verifikasi atas data tiruan yang ditandatangani sungguhan |
| v0.2 (Milestone 2) | PostgreSQL + Prisma 7, akun dengan Better Auth, CRUD kegiatan dan sertifikat lewat Server Actions dengan validasi Zod di server, email penerima terenkripsi AES-256-GCM + indeks buta HMAC, penerbitan bertanda tangan Ed25519 dengan kunci per penerbit |
| **v0.3 (Milestone 3)** | REST API `/api/v1` (19 operasi, ditambah `/api/health`) dengan galat RFC 9457 dan OpenAPI 3.1; layanan eksternal Mailtrap (verifikasi email, pemberitahuan sertifikat, kirim ulang) dan Pwned Passwords; halaman kunci tanda tangan (sidik jari, rotasi, pencabutan dengan waktu dugaan bocor); header keamanan; batas percobaan masuk per akun; log audit; 175 uji otomatis |

## Arsitektur

```mermaid
flowchart TB
  subgraph Klien
    UI[Peramban<br/>halaman React]
    K3[Klien API lain]
  end
  subgraph "Next.js 16 (satu proses)"
    PX[proxy.ts<br/>pengalihan optimistik]
    PG[Halaman Server Component<br/>wajibMasuk / wajibPenerbit]
    SA[Server Actions<br/>dasbor/aksi.ts]
    API["Route Handler /api/v1<br/>rute(): sesi, peran, Origin, RFC 9457"]
    BA[Better Auth /api/auth<br/>sesi, verifikasi email, batas laju]
    L[Lapisan layanan src/lib/layanan<br/>kepemilikan, validasi, tanda tangan]
    KR[src/lib/kripto<br/>Ed25519, AES-GCM, HKDF, HMAC]
  end
  DB[(PostgreSQL 18<br/>Prisma 7)]
  MT[Mailtrap Email Sandbox]
  HB[Pwned Passwords]
  UI --> PX --> PG
  UI --> SA
  UI --> BA
  K3 --> API
  PG --> L
  SA --> L
  API --> L
  L --> KR
  L --> DB
  BA --> DB
  L -->|pemberitahuan sertifikat| MT
  BA -->|email verifikasi| MT
  BA -->|awalan hash SHA-1| HB
```

Halaman, Server Actions, dan API memanggil **lapisan layanan yang sama**, sehingga aturan kepemilikan,
validasi, dan penandatanganan hanya ditulis sekali. Antarmuka web memakai Server Actions; API melayani klien
lain dan pengujian.

## Kebutuhan kriptografi

| Data | Tujuan keamanan | Mekanisme |
|---|---|---|
| Isi sertifikat | Integritas dan keaslian asal | Tanda tangan Ed25519 atas JSON kanonis, kunci per penerbit |
| Kunci privat penerbit | Kerahasiaan; dapat dirotasi dan dicabut | Dibungkus AES-256-GCM dengan KEK turunan HKDF; AAD memuat kid dan pemilik |
| Keaslian kunci publik | Pemeriksa tahu kunci itu milik penerbit | Registri publik JWK + sidik jari SHA-256 yang diumumkan penerbit |
| Kode sertifikat | Tidak dapat ditebak | 80 bit CSPRNG, base32 Crockford |
| Email penerima | Kerahasiaan saat tersimpan; pencarian tanpa dekripsi | AES-256-GCM (AAD terikat id baris); indeks buta HMAC-SHA256 |
| Kata sandi akun | Tidak dapat dibalik bila basis data bocor | scrypt (Better Auth); ditolak bila pernah bocor |

Rincian: [`docs/kriptografi.md`](docs/kriptografi.md).

## Integrasi layanan eksternal

| Layanan | Untuk apa | Bila gagal |
|---|---|---|
| [Mailtrap Email Sandbox](https://docs.mailtrap.io/) | Email verifikasi akun penerima; pemberitahuan "sertifikat Anda terbit"; kirim ulang | Sertifikat tetap terbit; dasbor menampilkan status GAGAL beserta alasan dan tombol kirim ulang; API kirim ulang → 502 |
| [Pwned Passwords](https://haveibeenpwned.com/API/v3#PwnedPasswords) | Menolak kata sandi yang pernah bocor saat pendaftaran (hanya 5 karakter awal hash SHA-1 yang dikirim) | Pendaftaran tetap berjalan; peristiwa dicatat |

Indikator proses tampil di setiap tombol yang memanggil layanan ("Memeriksa dan membuat akun…", "Mengirim
tautan…", "Menandatangani dan mengirim email…"). Rincian: [`docs/api/README.md`](docs/api/README.md#layanan-eksternal).

## Konfigurasi

Salin `.env.example` menjadi `.env` dan isi; `.env` tidak pernah di-commit. Daftar lengkap dan fungsinya:
[`docs/keamanan.md` §5](docs/keamanan.md#5-konfigurasi-keamanan).

| Variabel | Wajib | Keterangan |
|---|---|---|
| `POSTGRES_PASSWORD`, `DATABASE_URL` | Ya | PostgreSQL lokal (Docker) |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Ya | Rahasia cookie sesi; asal aplikasi |
| `TERA_MASTER_KEY` | Ya | 32 byte acak base64; sumber kunci enkripsi email, indeks, dan KEK |
| `SEED_PASSWORD` | Untuk seed | Kata sandi akun sintetis |
| `MAILTRAP_API_TOKEN`, `MAILTRAP_SANDBOX_ID`, `SUREL_PENGIRIM` | Tidak | Tanpa nilai ini, mode pengembangan mencetak email ke konsol server (termasuk tautan verifikasi) |

Token Mailtrap: akun gratis di mailtrap.io → Settings → API Tokens. `MAILTRAP_SANDBOX_ID` adalah angka
pengenal sandbox Anda di bagian Email Sandbox.

## Menjalankan secara lokal

Prasyarat: Node.js 24+, Docker (untuk PostgreSQL).

```bash
npm install                   # juga menjalankan prisma generate
npm run kunci:baru            # cetak nilai acak untuk BETTER_AUTH_SECRET dan TERA_MASTER_KEY
cp .env.example .env          # isi nilainya
cp .env.test.example .env.test   # jalankan kunci:baru sekali lagi untuk nilai yang berbeda dari .env
docker compose up -d          # PostgreSQL di 127.0.0.1:5432 (basis data tera dan tera_test)
npm run db:migrate            # terapkan migrasi
npm run db:seed               # akun dan data sintetis (kata sandi dari SEED_PASSWORD)
npm run dev                   # http://localhost:3000
```

Kata sandi di dalam `DATABASE_URL` (baik di `.env` maupun `.env.test`) harus sama dengan `POSTGRES_PASSWORD`
di `.env`, karena keduanya memakai satu kontainer PostgreSQL. `BETTER_AUTH_SECRET` dan `TERA_MASTER_KEY` diisi
dari keluaran `npm run kunci:baru`.

Akun seed (semua sintetis, domain `tera.test`): `andi.penerbit@tera.test` dan `bunga.penerbit@tera.test`
(penerbit), `citra@tera.test` dan `dedi@tera.test` (penerima). Kata sandinya adalah nilai `SEED_PASSWORD`.

Menjalankan image produksi (Dockerfile multi-stage, keluaran standalone) bersama basis datanya:

```bash
docker compose --profile penuh up -d --build   # db → migrate (prisma migrate deploy) → app di http://localhost:3000
curl http://localhost:3000/api/health          # 200 {"status":"ok","basisData":"ok"}; 503 bila basis data mati
```

Nilainya dibaca dari `.env` yang sama. Hentikan `npm run dev` lebih dulu karena portnya sama. Rincian dan bukti:
[`docs/praktikum/modul-13.md`](docs/praktikum/modul-13.md).

## Pengujian

```bash
npm run test:unit       # tanpa basis data: kriptografi, validasi, verifikasi, layanan eksternal (fetch tiruan), keterlacakan OpenAPI
npm run test:integrasi  # basis data tera_test: API, keamanan akses, autentikasi, siklus kunci, email
npm test                # keduanya
npm run build && npm run e2e   # Playwright: next start di port 3100 dengan basis data tera_test, Google Chrome terpasang
npm run test:laporan    # keduanya + menulis docs/evaluasi/laporan-uji.md (skenario, harapan, aktual, status)
npm run typecheck && npm run lint
uvx --from openapi-spec-validator openapi-spec-validator docs/api/openapi.yaml   # validasi OpenAPI 3.1 (opsional)
node scripts/ukur-tanda.mjs                                                      # ukuran pembanding K1 di KEPUTUSAN.md
```

Uji integrasi menolak berjalan bila nama basis data tidak berakhiran `_test`, karena setiap uji mengosongkan
tabel. Layanan email dan Pwned Passwords diganti tiruan dalam uji. Setiap push ke `main` dan setiap pull request
menjalankan semua pemeriksaan di atas, ditambah build image dan uji asapnya, lewat
[`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## Struktur

```
prisma/               schema, migrasi (termasuk indeks unik parsial), seed sintetis
src/app/              halaman, Server Actions (dasbor/aksi.ts)
src/app/api/v1/       REST API (Route Handler)
src/components/       komponen antarmuka reusable
src/lib/api/          pembungkus rute, Problem Details, DTO
src/lib/kripto/       komponen kriptografi murni (node:crypto)
src/lib/sertifikat/   payload kanonis dan penilaian verifikasi
src/lib/layanan/      logika bisnis: kegiatan, sertifikat, kunci, perlindungan email
src/lib/surel/        pengirim email (Mailtrap, konsol) dan templat
src/lib/validasi/     skema Zod (dipakai klien dan server)
src/lib/dal.ts        pembacaan sesi dan pemeriksaan peran
src/proxy.ts          pengalihan optimistik /dasbor (bukan kontrol akses)
scripts/              laporan uji, ukuran algoritma tanda tangan, tangkapan layar bukti milestone
tests/unit/           uji unit Vitest
tests/integrasi/      uji integrasi terhadap PostgreSQL
docs/                 API, keamanan, kriptografi, laporan uji, bukti Milestone 1 dan 2
```

## Teknologi

Next.js 16 (App Router, Server Actions), React 19, TypeScript, Tailwind CSS 4, Zod 4, PostgreSQL 18,
Prisma ORM 7, Better Auth 1.7, Vitest 5, `node:crypto`.

## Penggunaan AI

Lihat [`AI_LOG.md`](AI_LOG.md).
