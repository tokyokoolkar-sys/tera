# Keamanan Tera v0.3

Dokumen keamanan Milestone 3 (Pengembangan Aplikasi Web, Bagian B): autentikasi, otorisasi, pemetaan risiko
OWASP Top 10:2025, bukti pengujian, konfigurasi, keterbatasan, dan risiko residual. Rancangan kriptografi ada
di [`kriptografi.md`](kriptografi.md); laporan seluruh uji otomatis di
[`evaluasi/laporan-uji.md`](evaluasi/laporan-uji.md).

Pengujian keamanan hanya dilakukan pada instans lokal milik pengembang dengan data sintetis (domain `tera.test`).

## Peta bukti

| Kriteria | Bagian |
|---|---|
| B1 Autentikasi, peran, perlindungan rute/API/Server Actions, kepemilikan objek | [Autentikasi](#1-autentikasi), [Otorisasi dan matriks akses](#2-otorisasi-dan-matriks-akses) |
| B2 Risiko dan mitigasi (≥ 5 kategori OWASP 2025) | [Pemetaan OWASP](#3-pemetaan-owasp-top-102025) |
| B3 Pengujian keamanan dan analisisnya | [Pengujian keamanan](#4-pengujian-keamanan) |
| B4 Konfigurasi, kontrol, keterbatasan, risiko residual | [Konfigurasi](#5-konfigurasi-keamanan), [Keterbatasan dan risiko residual](#6-keterbatasan-dan-risiko-residual) |

## 1. Autentikasi

Pustaka: **Better Auth 1.7** (`src/lib/auth.ts`), email dan kata sandi, sesi tersimpan di basis data.

| Aspek | Penerapan |
|---|---|
| Pendaftaran | Selalu menghasilkan peran PENERIMA; field `role` dari klien diabaikan (`input: false`). Validasi Zod yang sama dengan formulir dijalankan di server (hook `before`) sehingga permintaan langsung ke `/api/auth/sign-up/email` tidak dapat melewatinya |
| Kata sandi | 10–128 karakter; ditolak bila pernah bocor menurut Pwned Passwords (NIST SP 800-63B §3.1.1.2); disimpan sebagai hash scrypt (bawaan Better Auth) |
| Verifikasi email | Tautan bertanda tangan berlaku 1 jam, dikirim lewat layanan email; sertifikat untuk suatu email baru tampil setelah email itu terverifikasi |
| Sesi | Token acak di cookie `better-auth.session_token`: `HttpOnly`, `SameSite=Lax`, `Secure` di HTTPS; berlaku 7 hari, diperpanjang paling sering sekali sehari; disimpan di tabel `session` sehingga dapat dicabut |
| Keluar | Menghapus sesi di server; cookie lama tidak berlaku lagi (diuji) |
| Pesan galat masuk | Sama untuk email tidak terdaftar dan kata sandi salah: "Email atau kata sandi salah." |
| Pembatasan laju per IP | Better Auth, di memori: masuk 5/menit, daftar 5/menit, kirim ulang verifikasi 3/menit, lainnya 100/menit |
| Pembatasan per akun | 10 kata sandi salah dalam 15 menit mengunci email itu selama sisa jendela (`src/lib/batas-masuk.ts`); tidak bergantung pada IP. Setiap percobaan dihitung sebelum kata sandi diperiksa, sehingga permintaan serentak tidak dapat melewatinya |
| Halaman | `src/lib/dal.ts`: `wajibMasuk()` mengalihkan ke `/masuk?kembali=…`; `wajibPenerbit()` mengalihkan ke `/dasbor?pesan=peran`. Parameter `kembali` disaring (`jalurKembaliAman`) agar tidak menjadi open redirect |
| `src/proxy.ts` | Hanya pengalihan optimistik bila cookie tidak ada; **bukan** kontrol akses. Setiap halaman, Server Action, dan endpoint memeriksa sesi sendiri |

## 2. Otorisasi dan matriks akses

Peran: **PENERBIT** (panitia, himpunan, dosen; dibuat oleh pengelola, tidak dapat mendaftar sendiri agar
nama lembaga tidak dapat ditiru), **PENERIMA** (mahasiswa, mendaftar sendiri), dan **Pemeriksa** (tanpa akun).

| Sumber daya dan tindakan | Pemeriksa (tanpa sesi) | PENERIMA | PENERBIT |
|---|---|---|---|
| Verifikasi kode/berkas (`/verifikasi`, `GET/POST /api/v1/verifikasi…`) | Ya | Ya | Ya |
| Registri kunci publik (`GET /api/v1/kunci`) | Ya | Ya | Ya |
| Dasbor (`/dasbor`) | Dialihkan ke `/masuk` | Sertifikat untuk emailnya (bila terverifikasi) | Ringkasan miliknya |
| Daftar dan cari sertifikat (`GET /api/v1/sertifikat?cari=`) | 401 | Miliknya (email terverifikasi) | Yang ia terbitkan; `cari` hanya menyaring di dalam himpunan itu |
| Detail dan unduh berkas sertifikat | 401 / dialihkan | Miliknya; lainnya 404 | Miliknya; lainnya 404 |
| Buat, ubah, hapus kegiatan | 401 / dialihkan | 403 / dialihkan `?pesan=peran` | Miliknya; lainnya 404 |
| Terbitkan, koreksi, cabut, hapus sertifikat; kirim ulang email | 401 / dialihkan | 403 / dialihkan | Di kegiatan miliknya; lainnya 404 |
| Rotasi dan cabut kunci (`/dasbor/kunci`, `/api/v1/kunci/…`) | 401 / dialihkan | 403 / dialihkan | Kunci miliknya; lainnya 404 |

**Di mana diperiksa (semuanya di server):**

| Lapisan | Mekanisme |
|---|---|
| Halaman Server Component | `wajibMasuk()` / `wajibPenerbit()` di awal setiap halaman `/dasbor/**` |
| Server Actions (`src/app/dasbor/aksi.ts`) | Setiap aksi memanggil `wajibPenerbit()` sendiri, memvalidasi id (UUID / pola `kid`) dan body dengan Zod |
| Route Handler API | Pembungkus `rute("publik" \| "masuk" \| "penerbit", …)` di `src/lib/api/rute.ts`: sesi → 401, peran → 403, Origin lain → 403 |
| Kepemilikan objek | Lapisan layanan (`src/lib/layanan/`) menyaring setiap kueri dengan `penerbitId` / `pemilikId`, atau dengan indeks buta email + `emailVerified` untuk penerima. Objek di luar saringan → `TIDAK_DITEMUKAN` → 404. Server Actions dan API memakai fungsi layanan yang sama |

## 3. Pemetaan OWASP Top 10:2025

Nama kategori dari [top10.owasp.org/2025](https://top10.owasp.org/2025/) (diperiksa 18 Des 2026). Sepuluh
kategori dipetakan; yang paling relevan bagi Tera adalah A01, A04, A07, dan A08.

| Kategori | Ancaman pada Tera | Kontrol | Bukti penerapan dan uji | Alasan pemilihan kontrol |
|---|---|---|---|---|
| **A01:2025 Broken Access Control** | Penerbit membaca/mengubah kegiatan penerbit lain dengan mengganti id (IDOR); penerima membuat sertifikat; daftar dengan `role: PENERBIT`; CSRF ke endpoint pengubah data | Pemeriksaan sesi dan peran di setiap halaman, aksi, dan endpoint; kepemilikan di setiap kueri → 404; `role` tidak dapat diisi klien; pemeriksaan `Origin` pada POST/PATCH/DELETE API, cookie `SameSite=Lax`, pemeriksaan Origin bawaan Server Actions Next.js | `src/lib/api/rute.ts`, `src/lib/dal.ts`, `src/lib/layanan/*`; uji §4 no. 1–12 | 404 alih-alih 403 untuk objek orang lain agar id yang ada tidak dapat dipetakan; satu lapisan layanan bersama agar aksi dan API tidak menyimpang |
| **A02:2025 Security Misconfiguration** | Clickjacking, sniffing MIME, skrip dari domain lain, header yang membocorkan teknologi, basis data terbuka ke jaringan | Header dari `next.config.ts`: CSP (`default-src 'self'`, `script-src-attr 'none'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, HSTS di produksi; `poweredByHeader: false`; PostgreSQL hanya terikat ke `127.0.0.1`; rahasia hanya di `.env` (diabaikan git) | `node scripts/cek-header.mjs` pada `next start`: semua lulus (22 Des 2026; tanpa konfigurasi header: 13 pemeriksaan gagal), lihat [Dokumen Teknis Modul 11](praktikum/modul-11.md#4-konfigurasi-dan-rantai-pasok-a02-a03); 13 halaman produksi tanpa pelanggaran CSP di konsol | CSP tanpa nonce agar halaman statis tetap statis; `'unsafe-inline'` dicatat sebagai risiko residual |
| **A03:2025 Software Supply Chain Failures** | Dependensi dengan kerentanan atau paket yang diganti | `package-lock.json` di-commit sehingga `npm ci` memasang versi yang sama persis; pustaka inti (Next.js, React, Prisma, Better Auth, Zod) dipatok tanpa rentang, sebagian dependensi pendukung masih memakai `^`; `npm audit` dijalankan setiap milestone; hanya `node:crypto` untuk kriptografi | `npm audit` 22 Des 2026: 4 temuan *high* lewat CLI `prisma`: `effect` 3.20.0 (GHSA-7589-6fvf-x4pw, ReDoS) dan `mysql2` 3.24.4 (GHSA-f763-mv98-7rv9, SQL injection pada mode `NO_BACKSLASH_ESCAPES` MySQL). Ditutup dengan `overrides` di `package.json` (`effect` 3.22.6, `mysql2` 3.25.0) → 0 temuan; CLI `prisma generate` dan `migrate status` diuji tetap berjalan | Perbaikan bawaan npm (turun ke Prisma 6) merusak; `overrides` menaikkan versi patch di mayor yang sama. `overrides` ditinjau saat Prisma menaikkan versi yang dipatoknya |
| **A04:2025 Cryptographic Failures** | Kebocoran basis data membuka email penerima, kata sandi, atau kunci tanda tangan; kode sertifikat dapat ditebak | Email AES-256-GCM dengan AAD terikat id baris + indeks buta HMAC; kata sandi scrypt; kunci privat dibungkus KEK turunan HKDF; kode 80 bit CSPRNG; tidak ada rahasia di repositori | `docs/kriptografi.md`; uji "email tersimpan sebagai ciphertext…", "ciphertext email yang dipindah ke baris lain gagal didekripsi", "kata sandi tersimpan sebagai hash", "kunci privat tersimpan terbungkus…" | Hanya primitif standar; AAD mencegah ciphertext dipindah antar-baris |
| **A05:2025 Injection** | SQL injection lewat id/parameter; XSS lewat nama penerima di halaman atau email; header injection pada nama berkas unduhan | Prisma (kueri berparameter, tidak ada SQL mentah dengan masukan pengguna, termasuk pencarian `?cari=`); id divalidasi UUID sebelum kueri; React meng-escape keluaran; templat email meng-escape HTML; nama berkas unduhan hanya dari kode yang sudah tervalidasi pola; CSP dengan `script-src-attr 'none'` | Uji "id bukan UUID (mis. injeksi SQL) → 404, bukan 500"; "nama penerima di-escape di HTML (XSS di email)…"; `tests/integrasi/sertifikat-cari.test.ts` (empat payload injeksi); laboratorium sebelum/sesudah di [Dokumen Teknis Modul 11](praktikum/modul-11.md#3-analisis-dan-mitigasi-injection-a05) | Validasi di batas masuk + keluaran ter-escape, bukan penyaringan kata kunci |
| **A06:2025 Insecure Design** | Mendaftar dengan email orang lain untuk melihat sertifikatnya; penerbit palsu meniru lembaga; kegagalan email membatalkan penerbitan | Sertifikat hanya tampil setelah email terverifikasi; akun penerbit tidak dapat dibuat lewat pendaftaran; kegagalan email dipisah dari penerbitan (status GAGAL + kirim ulang); verifikasi gagal tertutup | Uji "penerima dengan email belum terverifikasi tidak melihat sertifikat…", "daftar → email verifikasi terkirim → … sertifikat untuk email itu tampil", "layanan email gagal (429) → sertifikat tetap 201…" | Ancaman dirumuskan dari pengguna nyata (pemeriksa, penerima, penerbit) sebelum kode |
| **A07:2025 Authentication Failures** | Tebak kata sandi; credential stuffing dengan kata sandi bocor; sesi tidak berakhir saat keluar; cookie sesi dipalsukan | Kata sandi minimal 10 karakter dan dicek ke Pwned Passwords; pembatasan per IP dan **per akun**; pesan galat tidak membedakan akun; sesi dicabut di server saat keluar; sesi divalidasi ke basis data | Uji "10 kata sandi salah untuk satu akun → percobaan ke-11 ditolak 429…", "kata sandi yang ada di daftar bocor → 400 KATA_SANDI_BOCOR…", "kata sandi salah → 401 dengan pesan yang tidak membedakan…", "keluar mencabut sesi…", "cookie sesi palsu → 401…" | Lihat temuan uji §4.3: batas per IP saja dapat diakali, maka ditambah batas per akun |
| **A08:2025 Software or Data Integrity Failures** | Isi sertifikat diubah (PDF, berkas, atau basis data); berkas versi lama dipakai setelah koreksi | Tanda tangan Ed25519 atas payload kanonis; verifikasi membandingkan berkas dengan catatan; koreksi membuat tanda tangan baru | Uji alur utama di `EVALUASI.md` §A3 (berkas diubah → PALSU, basis data diubah → PALSU, versi lama → TIDAK_SAH) | Ini inti produk: integritas yang dapat diperiksa siapa pun |
| **A09:2025 Security Logging and Alerting Failures** | Serangan tebak kata sandi atau akses ilegal tidak terlihat; log memuat data pribadi | Log JSON satu baris per peristiwa (`src/lib/log.ts`): `login_gagal`, `login_dikunci`, `akses_ditolak` (dengan alasan: tanpa sesi, peran, asal lain), `daftar_ditolak`, `kunci_dirotasi`, `kunci_dicabut`, `sertifikat_dicabut`, `sertifikat_dihapus`, `surel_gagal`, `layanan_eksternal_tidak_tersedia`, `galat_server`. Tanpa email, kata sandi, token, atau isi body | Contoh nyata dari server: `{"peristiwa":"kunci_dicabut","pengguna":"…","kid":"kt_…","sejak":"…"}` | Belum ada peringatan otomatis (risiko residual) |
| **A10:2025 Mishandling of Exceptional Conditions** | Galat tak terduga membocorkan jejak tumpukan; URL cacat menyebabkan 500; layanan eksternal lambat menggantung permintaan | Semua galat API menjadi Problem Details tanpa detail internal; galat server dicatat lalu dijawab pesan umum; verifikasi gagal tertutup; batas waktu 3 dan 8 detik untuk layanan eksternal; Pwned Passwords sengaja gagal terbuka dan dicatat; segmen URL dengan `%` yatim → 400 | Uji `harapkanMasalah` di setiap uji galat API memastikan tidak ada jejak tumpukan; uji "gangguan jaringan dan batas waktu → gagal sementara, tidak melempar"; `GET /api/v1/verifikasi/%25E0%25A4%25A` → 400 (sebelumnya 500, diperbaiki 18 Des 2026) | Kegagalan layanan pendukung tidak boleh menghentikan fungsi utama, tetapi kegagalan verifikasi tidak boleh menghasilkan SAH |

## 4. Pengujian keamanan

Semua uji otomatis (Vitest) kecuali disebut manual. Status per uji pada eksekusi terakhir: lihat
[`evaluasi/laporan-uji.md`](evaluasi/laporan-uji.md). **I-A** = `tests/integrasi/api.test.ts`,
**I-Au** = `tests/integrasi/auth.test.ts`, **I-S** = `tests/integrasi/sertifikat.test.ts`.

### 4.1 Uji yang diwajibkan: tanpa sesi, peran tidak sesuai, objek milik pengguna lain

| No | Skenario | Hasil yang diharapkan | Hasil aktual | Status | Uji |
|---:|---|---|---|---|---|
| 1 | Tanpa sesi: `GET /kegiatan`, `POST /kegiatan`, `GET /sertifikat`, `POST /kunci/rotasi` | 401 `tidak-terautentikasi`; tidak ada kegiatan yang tercipta | 401 pada keempatnya; 0 kegiatan | LULUS | I-A "tanpa sesi: …" |
| 2 | Cookie sesi palsu | 401 | 401 | LULUS | I-A "cookie sesi palsu → 401…" |
| 3 | Tanpa sesi mengunduh berkas sertifikat | 401 | 401 | LULUS | I-Au "tanpa sesi → 401" |
| 4 | Tanpa sesi membuka `/dasbor` (manual, HTTP) | 307 ke `/masuk?kembali=%2Fdasbor` | 307 ke alamat itu | LULUS | Manual v0.2 dan v0.3 |
| 5 | Peran tidak sesuai: PENERIMA membuat kegiatan, menerbitkan sertifikat, merotasi kunci | 403 `dilarang`; tidak ada sertifikat tercipta | 403 pada ketiganya; 0 sertifikat | LULUS | I-A "peran tidak sesuai: …" |
| 6 | Pendaftaran menyisipkan `role: PENERBIT` | Akun tercipta sebagai PENERIMA | PENERIMA | LULUS | I-Au "pendaftaran yang menyisipkan role PENERBIT tetap menjadi PENERIMA" |
| 7 | PENERIMA membuka halaman penerbit (manual) | Dialihkan ke `/dasbor?pesan=peran` | Dialihkan | LULUS | Manual v0.2 |
| 8 | Objek penerbit lain: baca, ubah, hapus kegiatan Bunga dan menerbitkan di kegiatannya oleh Andi | 404 pada keempatnya; nama kegiatan Bunga tidak berubah | 404; tidak berubah | LULUS | I-A "objek milik penerbit lain: …" |
| 9 | Penerima membaca sertifikat orang lain; daftar sertifikatnya; penerbit lain mencabut kunci Andi | 404; daftar kosong; 404 dan kunci tetap AKTIF | Sesuai | LULUS | I-A "objek milik pengguna lain: …" |
| 10 | Penerima lain mengunduh berkas; penerima dengan email belum terverifikasi | 404; 404 | Sesuai | LULUS | I-Au "penerima lain → 404; penerima pemilik dengan email terverifikasi → 200" |
| 11 | Penerbit lain melihat, mengoreksi, mencabut sertifikat Andi (lapisan layanan, dipakai juga oleh Server Actions) | `TIDAK_DITEMUKAN` | Sesuai | LULUS | I-S "penerbit lain tidak dapat melihat, mengoreksi, atau mencabut sertifikat Andi" |
| 12 | Akun baru yang mendaftar dengan email Citra tetapi belum memverifikasi | Tidak melihat sertifikat Citra | Daftar kosong | LULUS | I-A "penerima dengan email belum terverifikasi…" |

### 4.2 Uji kontrol lain

| No | Skenario | Hasil yang diharapkan | Hasil aktual | Status | Uji |
|---:|---|---|---|---|---|
| 13 | POST dengan sesi sah tetapi `Origin: https://situs-jahat.example` | 403 `asal-ditolak`; dengan Origin sendiri → 201 | Sesuai | LULUS | I-A "permintaan yang mengubah data dari asal (Origin) lain → 403…" |
| 14 | Menyisipkan `penerbitId` saat membuat kegiatan (mass assignment) | 422 dengan galat pada field `penerbitId`; tidak ada kegiatan | Sesuai | LULUS | I-A "POST menyisipkan penerbitId…" |
| 15 | Id `1' OR '1'='1` | 404, bukan 500 | 404 | LULUS | I-A "id bukan UUID (mis. injeksi SQL)…" |
| 16 | Body bukan JSON / bukan `application/json` / > 16 KB | 400 / 415 / 413 | Sesuai | LULUS | I-A "POST body bukan JSON…" |
| 17 | Respons galat tidak membocorkan detail internal | Tidak ada jejak tumpukan, "prisma", atau "stack" di body | Diperiksa di setiap uji galat API | LULUS | I-A (fungsi `harapkanMasalah`) |
| 18 | Kata sandi salah vs email tidak terdaftar | 401 dengan pesan identik | Sesuai | LULUS | I-Au "kata sandi salah → 401…" |
| 19 | Keluar lalu memakai cookie lama | Sesi tidak berlaku | Sesuai | LULUS | I-Au "keluar mencabut sesi di server…" |
| 20 | Kata sandi yang ada di daftar bocor saat daftar | 400 `KATA_SANDI_BOCOR`; akun tidak dibuat; hanya awalan 5 karakter hash terkirim | Sesuai | LULUS | I-Au "kata sandi yang ada di daftar bocor…" |
| 21 | 10 kata sandi salah dengan `X-Forwarded-For` berganti, lalu kata sandi benar (6 kali) | Semua percobaan sesudah ke-10 → 429; akun lain tetap dapat masuk | Sesuai | LULUS | I-Au "10 kata sandi salah untuk satu akun…" |
| 21a | 30 kata sandi salah serentak untuk satu akun, masing-masing dengan IP palsu berbeda | Paling banyak 10 × 401, sisanya 429 | 10 × 401, 20 × 429 | LULUS | I-Au "30 percobaan kata sandi salah serentak…" |
| 21b | Masuk dengan benar 12 kali berturut-turut; lalu 9 salah, 1 benar, 9 salah, 1 benar | Semua masuk yang benar → 200 (masuk berhasil tidak ikut terhitung dan menghapus hitungan) | Sesuai | LULUS | I-Au "masuk dengan benar tidak ikut terhitung…" |
| 22 | Berkas unduhan memuat email penerima | Tidak | Tidak memuat | LULUS | I-S "berkas tidak memuat email penerima" |
| 23 | Registri kunci memuat materi kunci privat | Tidak | Tidak memuat | LULUS | I-A "GET /kunci (publik) → JWK … tanpa materi kunci privat" |

### 4.3 Analisis hasil dan temuan

- **Semua penolakan sesuai dan tidak membocorkan informasi.** Objek milik orang lain dan objek yang tidak ada
  menghasilkan respons identik (404, detail sama), sehingga id tidak dapat dipetakan. Galat masuk tidak
  membedakan akun. Respons galat berupa Problem Details tanpa detail internal.
- **Temuan 1 (diperbaiki): batas masuk per IP dapat diakali.** Uji manual pada server produksi lokal
  (`next start`, 18 Des 2026): tanpa header, percobaan ke-6 dalam semenit ditolak 429; tetapi dengan
  `X-Forwarded-For` yang diganti di setiap percobaan, 7 percobaan berturut-turut tetap 401. Better Auth
  mempercayai header satu-IP itu bila tidak ada `trustedProxies`. Perbaikan: batas per akun
  (`src/lib/batas-masuk.ts`). Setelah perbaikan, 12 percobaan dengan IP palsu berganti: 10 × 401 lalu 429
  dengan pesan "Terlalu banyak percobaan masuk untuk akun ini. Coba lagi dalam 15 menit."; diuji otomatis
  (no. 21). Sisa risiko: lihat §6.
- **Temuan 1b (diperbaiki): batas per akun versi pertama lolos bila percobaan dikirim serentak.** Versi
  pertama memeriksa kunci sebelum kata sandi diperiksa tetapi baru menghitung kegagalan sesudahnya, sehingga
  semua permintaan serentak lolos pemeriksaan sebelum ada yang tercatat: uji otomatis dengan 30 percobaan
  serentak menghasilkan 30 × 401. Perbaikan: pemeriksaan dan penghitungan menjadi satu langkah sinkron
  sebelum kata sandi diperiksa; percobaan yang ternyata bukan kata sandi salah dikembalikan, dan masuk yang
  berhasil menghapus hitungan. Setelah perbaikan: uji otomatis 10 × 401 dan 20 × 429 (no. 21a); hasil yang
  sama pada server produksi lokal dengan 30 `curl` paralel ber-IP palsu berbeda.
- **Temuan 2 (diperbaiki): URL dengan `%` yatim menyebabkan 500.** `GET /api/v1/verifikasi/%25E0%25A4%25A`
  menghasilkan 500 karena parameter didekode dua kali. Diperbaiki dengan `dekodeSegmen()`; kini 400. Diuji
  di `tests/unit/pagar.test.ts`.
- **Pwned Passwords diuji langsung** pada server produksi lokal: kata sandi umum yang bocor ditolak dengan
  jumlah kemunculannya ditampilkan di bawah kolom kata sandi; kata sandi acak diterima.

## 5. Konfigurasi keamanan

**Environment variables** (contoh tanpa nilai di [`.env.example`](../.env.example); `.env` tidak pernah di-commit):

| Variabel | Fungsi | Rahasia |
|---|---|---|
| `DATABASE_URL`, `POSTGRES_PASSWORD` | Koneksi PostgreSQL | Ya |
| `BETTER_AUTH_SECRET` | Menandatangani cookie sesi (≥ 32 byte acak) | Ya |
| `BETTER_AUTH_URL` | Asal aplikasi; dipakai untuk pemeriksaan Origin dan tautan email | Tidak |
| `TERA_MASTER_KEY` | Kunci induk 32 byte untuk HKDF (enkripsi email, indeks, KEK) | Ya |
| `MAILTRAP_API_TOKEN`, `MAILTRAP_SANDBOX_ID` | Layanan email sandbox | Token: ya |
| `SUREL_PENGIRIM` | Alamat pengirim email | Tidak |
| `SEED_PASSWORD` | Kata sandi akun seed sintetis (pengembangan saja) | Ya |
| `TERA_HIBP=nonaktif` | Mematikan pemeriksaan Pwned Passwords (hanya untuk uji) | Tidak |

`npm run kunci:baru` membangkitkan nilai acak untuk `BETTER_AUTH_SECRET` dan `TERA_MASTER_KEY`.

**Header produksi** (`curl -I http://localhost:3000/` pada `next start`, 18 Des 2026; `script-src-attr 'none'`
ditambahkan 22 Des 2026 dan diperiksa dengan `scripts/cek-header.mjs`):

```
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
Strict-Transport-Security: max-age=63072000; includeSubDomains
```

Ditambah `X-Content-Type-Options: nosniff` dan `Cross-Origin-Opener-Policy: same-origin`; header `X-Powered-By`
dimatikan. Di mode pengembangan, CSP menambah `'unsafe-eval'` dan `ws:` untuk hot reload.

**Lain-lain:** PostgreSQL Docker hanya terikat ke `127.0.0.1:5432`; uji integrasi menolak berjalan bila nama
basis data tidak berakhiran `_test`; respons API berisi data pengguna memakai `Cache-Control: no-store` atau
`private, no-store`.

## 6. Keterbatasan dan risiko residual

| No | Risiko / keterbatasan | Dampak | Tingkat | Rencana (Final Project) |
|---:|---|---|---|---|
| 1 | Batas per IP Better Auth mempercayai `X-Forwarded-For` satu-IP; tanpa reverse proxy tepercaya dapat diakali | Daftar akun massal dan *password spraying* (satu kata sandi ke banyak akun) tidak tertahan batas IP; tebak ke satu akun tetap tertahan batas per akun | Sedang | Deploy di balik reverse proxy yang menimpa header IP; atur `advanced.ipAddress.trustedProxies`/`ipAddressHeaders` |
| 2 | Batas per akun dapat dipakai mengunci akun orang lain selama 15 menit | Gangguan ketersediaan bagi satu akun | Rendah | Kunci per pasangan (akun, IP) setelah IP tepercaya tersedia |
| 3 | Penyimpanan batas laju di memori proses, paling banyak 10.000 email | Hilang saat restart; tidak dibagi bila ada banyak instans. Bila penuh, entri kedaluwarsa dan yang belum terkunci dibuang lebih dulu, sehingga kunci aktif bertahan kecuali 10.000 akun terkunci bersamaan | Rendah | Penyimpanan bersama (basis data atau Redis) saat skala lebih dari satu instans |
| 4 | CSP memakai `'unsafe-inline'` untuk skrip | Sejak 22 Des 2026 `script-src-attr 'none'` menolak atribut penangan kejadian (`onerror=`), bentuk XSS tersisip paling umum; skrip inline yang berhasil disuntikkan lewat celah lain tetap tidak dihentikan CSP. React tetap meng-escape keluaran | Rendah | CSP berbasis nonce lewat proxy, dengan konsekuensi halaman statis menjadi dinamis |
| 5 | Tidak ada halaman ganti kata sandi, lupa kata sandi, kelola sesi, atau MFA | Pengguna yang akunnya dibobol butuh bantuan pengelola | Sedang | Halaman akun dengan ganti kata sandi + cabut semua sesi; reset lewat email |
| 6 | Pwned Passwords gagal terbuka | Saat layanan tidak tersedia, kata sandi bocor dapat lolos saat pendaftaran | Rendah | Dipertahankan (ketersediaan); peristiwa dicatat |
| 7 | Mailtrap Email Sandbox tidak mengirim ke kotak masuk sungguhan; kuota gratis 50 email/bulan; tanpa token, mode pengembangan hanya mencetak email ke konsol | Verifikasi email belum dapat dipakai pengguna nyata | Sedang (untuk produksi) | Penyedia email transaksional dengan domain terverifikasi saat deploy |
| 8 | Integrasi Mailtrap baru diuji dengan `fetch` tiruan (bentuk permintaan, 200, 401, 429, 5xx, batas waktu), belum dengan akun Mailtrap sungguhan | Bisa ada selisih kecil dengan API nyata | Rendah | Uji dengan akun sandbox sebelum deploy |
| 9 | `effect` dan `mysql2` dipaksa ke versi patch lewat `overrides` di luar versi yang dipatok Prisma 7.10.1 | Kombinasi yang tidak diuji Prisma; bila CLI rusak, migrasi gagal | Rendah | `prisma generate` dan `migrate status` diuji setelah perubahan; `overrides` dihapus begitu Prisma memakai versi patch sendiri |
| 10 | Log hanya ke stdout; belum ada peringatan otomatis | Serangan terlihat hanya bila log dibaca | Sedang | Pengumpulan log + aturan peringatan untuk `login_dikunci`, `akses_ditolak` beruntun, `galat_server` |
| 11 | Kunci induk `TERA_MASTER_KEY` tidak dapat dirotasi otomatis | Kebocorannya membuka semua email dan kunci tanda tangan | Tinggi bila terjadi, kemungkinan rendah | Prosedur rotasi (bungkus ulang kunci, enkripsi ulang email) |
| 12 | Belum HTTPS (lokal) | Cookie tanpa `Secure` di HTTP lokal | Rendah (lokal saja) | Deploy HTTPS; HSTS sudah disiapkan untuk produksi |
| 13 | Endpoint verifikasi publik tanpa pembatasan laju | Beban berlebih (DoS); enumerasi kode tidak layak (80 bit) | Rendah | Pembatasan laju di reverse proxy |
| 14 | Akun penerbit dibuat oleh pengelola lewat seed/basis data, belum ada antarmuka admin | Proses manual | Rendah | Antarmuka admin dengan peran tambahan |
