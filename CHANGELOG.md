# Changelog

Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/); versi mengikuti milestone mata kuliah.

> **Catatan jujur tentang riwayat.** Repositori ini dimulai ulang pada 18 Desember 2026 dengan produk baru
> (Tera). Milestone 1 sebelumnya dikerjakan di repositori lain. Tag di sini dibuat pada tanggal sebenarnya
> dan tidak dimundurkan; rentang waktu yang rapat antar-tag mencerminkan pengerjaan ulang tersebut.

## [Belum dirilis]

### Ditambahkan
- Cache registri kunci publik (Modul 9): `GET /api/v1/kunci` dibaca lewat `unstable_cache` (tag `registri-kunci`,
  umur maksimum 300 detik, identitas proses di kunci cache) dan kini memuat `diambilPada`. Cache dibatalkan dengan
  `revalidateTag(tag, { expire: 0 })` sesudah rotasi dan pencabutan (Route Handler dan Server Action), serta sesudah
  penerbitan atau koreksi yang membuat kunci baru secara diam-diam. Uji integrasi memakai tiruan `next/cache` di
  memori (`tests/stubs/next-cache.ts`) yang meniru kunci cache dan catatan pembatalan Next.js 16.5.
- OpenAPI: respons `GalatServer` (500, `#galat-server`) dicantumkan di setiap operasi yang melewati `rute()`; sebelumnya
  500 hanya dijelaskan di `docs/api/masalah.md`.
- Paginasi kursor pada `GET /api/v1/kegiatan`, `/api/v1/sertifikat`, dan `/api/v1/kegiatan/{id}/sertifikat` (Modul 8):
  `?batas=` 1–100 (bawaan 50) dan `?setelah=<id>`; body `{ data, berikutnya }` dan header `Link: <…>; rel="next"`
  (RFC 8288) yang mempertahankan `?cari`; kursor yang tidak termasuk daftar yang sama → 422. OpenAPI: parameter
  `Batas`/`Setelah`, header `LinkBerikutnya`, skema `DaftarKegiatan`, `DaftarSertifikatPenerbit`, `KursorBerikutnya`.
- `docs/kebutuhan.md`: kebutuhan fungsional KF-01..KF-06 dan nonfungsional KNF-01..KNF-05 beserta halaman, endpoint,
  dan ujinya.
- Halaman galat `src/app/error.tsx` (hanya menampilkan kode rujukan `digest`), `src/app/not-found.tsx`, dan kerangka
  memuat `src/app/verifikasi/[kode]/loading.tsx` (Modul 4).
- Dokumen Teknis Modul 1, 3, 4, 6, 8, dan 9 (`docs/praktikum/modul-0{1,3,4,6,8,9}.md`) beserta buktinya. Modul 4 memuat
  uji layout vs template, `loading.tsx`/`error.tsx` dev dan produksi dengan basis data mati, uji impor `server-only`,
  dan pengaruh `loading.tsx` di dasbor terhadap kode status (16 dari 45 kasus 307/404 menjadi 200; tidak dipakai).
  Modul 9 memuat Pwned Passwords sungguhan dan dengan jaringan diputus, pengamatan cache registri pada build produksi
  (termasuk kontrol negatif psql dan restart), uji tiruan empat skenario per layanan, dan uji mutasi.
- Uji: `tests/integrasi/transaksi.test.ts` (celah antara pemeriksaan dan penulisan, rollback, rotasi bersamaan),
  `tests/integrasi/halaman.test.ts` (paginasi, urutan seri, perubahan di antara dua halaman), penerima tidak menerima
  `notifikasi`, dan klien Pwned Passwords pada 404.
- Modul 14 (performa): `docs/praktikum/modul-14.md`, `docs/praktikum/perf/kondisi-uji.md`, dan
  `docs/praktikum/bukti/modul-14/` (Lighthouse lima ulangan sebelum dan sesudah, waktu server, jumlah kueri,
  `EXPLAIN ANALYZE`, analisis bundel). Skrip ukur `scripts/seed-performa.ts`, `ukur-performa.mjs`,
  `waktu-server.mjs`, `hitung-kueri.mjs`, `ringkas-bundel.mjs`, `ringkas-vitals.mjs`.
- Pemantauan Core Web Vitals: `LaporVitals` di root layout mengirim TTFB, FCP, LCP, CLS, dan INP ke
  `POST /api/vitals` (pola rute saja, body maks 512 byte, skema ketat, Origin diperiksa, 300 laporan per menit);
  jenis masalah baru `terlalu-banyak` (429).
- Bukti susulan Milestone 1 dan 2, dibuat 19 Desember 2026 dari ekspor bersih tag `v0.1` dan `v0.2`; kode dan
  tag kedua versi tidak diubah. `docs/evaluasi/milestone-1.md`: Lighthouse Accessibility 100 di lima halaman
  (seluler dan desktop), tangkapan layar tiga ukuran, validasi sisi klien. `docs/evaluasi/milestone-2.md`:
  sepuluh skenario CRUD dan relasi, tiga bukti validasi server, 118 uji v0.2 lulus.
- `KEPUTUSAN.md` K6: perlindungan email penerima (AES-256-GCM dengan AAD per baris + indeks buta HMAC), keputusan
  v0.2 yang sebelumnya belum dicatat.
- `GET /api/v1/sertifikat?cari=`: pencarian nama penerima lewat API kueri Prisma (parameter terikat), di dalam
  saringan akses; lebih dari 100 karakter → 422.
- `docs/praktikum/modul-11.md` dan `docs/praktikum/bukti/modul-11/`: Dokumen Teknis Modul 11 (laboratorium keamanan)
  dengan bukti sebelum/sesudah untuk IDOR, SQL injection, XSS, header, `npm audit`, batas masuk, dan log.
- `docs/praktikum/modul-02.md` dan `docs/praktikum/bukti/modul-02/`: Dokumen Teknis Modul 2 dengan audit axe-core,
  Lighthouse, papan ketik, dan tangkapan layar 360/768/1280 px.
- `docs/praktikum/modul-05.md` dan `docs/praktikum/bukti/modul-05/`: Dokumen Teknis Modul 5 dengan 15 kasus uji validasi
  formulir (5 melewati batasan klien) dan tangkapan layar galat per kolom.
- Uji E2E Playwright (`playwright.config.ts`, `tests/e2e/`, `npm run e2e`): proyek setup dengan storageState, server
  produksi di port 3100 dengan basis data `tera_test`, 12 uji termasuk 9 skenario akses tidak sah.
- `npm run test:cakupan`, `tests/unit/periksa.test.ts`, uji IDOR `GET /api/v1/kegiatan/{id}/sertifikat`, dan
  `.github/dependabot.yml`; Dokumen Teknis Modul 12 (`docs/praktikum/modul-12.md`, `docs/bukti/audit-modul-12.txt`).
- `docs/praktikum/modul-10.md` dan `docs/praktikum/bukti/modul-10/`: Dokumen Teknis Modul 10 (autentikasi dan
  otorisasi): uji curl 401/403/404, cookie palsu terhadap `proxy.ts`, injeksi role, dan uji regresi.
- `scripts/cek-header.mjs`, `tests/integrasi/kegiatan-idor.test.ts`, `tests/integrasi/sertifikat-cari.test.ts`.
- `scripts/tangkap-layar.mjs`: tangkapan layar bukti lewat Chrome DevTools Protocol, tanpa dependensi tambahan.
- `Dockerfile` multi-stage (deps → migrasi → build → runner; image aplikasi hanya keluaran standalone, pengguna `node`,
  `HEALTHCHECK` ke `/api/health`) dan `.dockerignore` yang menyingkirkan `.env*`, kunci, dan berkas uji.
- `docker-compose.yml` profil `penuh`: layanan `migrate` (`prisma migrate deploy`, sekali jalan) dan `app`;
  `docker compose up` biasa tetap hanya basis data.
- `.github/workflows/ci.yml`: lint, tipe, uji unit, migrasi + uji integrasi, build, E2E, lalu job container (build image,
  compose, uji asap header/401/sesi, health 200 dan 503). Rahasia uji dibangkitkan per run; tanpa GitHub Secrets.
- `docs/praktikum/modul-13.md` dan `docs/praktikum/bukti/modul-13/`: Dokumen Teknis Modul 13 dengan run CI hijau dan
  merah, `docker compose ps -a`, dan health 200/503.
- `TERA_PORT_E2E` opsional untuk menjalankan E2E bila port 3100 terpakai.

### Diubah (API, Modul 8)
- **Perilaku daftar API berubah:** tanpa `?batas=`, ketiga endpoint daftar kini mengembalikan paling banyak 50 baris,
  bukan semua baris. Klien yang hanya membaca `data` harus mengikuti `berikutnya` atau header `Link`. API belum dipakai
  klien luar, jadi perubahan tetap di `/api/v1`. Daftar untuk dasbor (lapisan layanan) tidak berubah.
- OpenAPI: daftar sertifikat penerbit mendeklarasikan `notifikasi` pada setiap baris (sebelumnya hanya operasi satu
  sertifikat), ditemukan dengan mencocokkan respons nyata terhadap skema.
- OpenAPI: `POST /api/v1/kunci/rotasi` mendeklarasikan 409 untuk rotasi bersamaan (sudah dijawab sejak pemetaan
  P2002); `docs/api/README.md` mencantumkan 422 pada tiga daftar dan `POST /api/vitals`.

### Diubah (performa, Modul 14)
- Dasbor penerbit membaca 10 sertifikat terbaru dengan `LIMIT` lewat indeks baru
  `(penerbitId, diterbitkanPada DESC)`; migrasi `20261222113744_sertifikat_penerbit_terbaru` menambah kolom
  `sertifikat.penerbitId` (diisi dari `kegiatan`). Ringkasan status memakai satu `groupBy`. Waktu server `/dasbor`
  p50 sekitar 22 → 10 ms pada 10.007 sertifikat.
- Dasbor mengalirkan data lewat `<Suspense>` setelah pemeriksaan sesi (status 307 tetap untuk sesi tidak sah).
- Klien Better Auth tidak lagi ada di JS awal; dimuat dengan `import()` saat keluar atau kirim ulang verifikasi
  (−12,8 KiB per halaman). Status sesi di kepala situs dibaca dari `/api/auth/get-session`.
- Wajah italic Fraunces tidak lagi di-preload; hanya diunduh di halaman yang memakainya (−45,4 KiB font di semua
  halaman selain beranda).
- Kunci publik di halaman verifikasi dibaca sekali per render (React `cache()`).

### Keamanan
- CSP menambah `script-src-attr 'none'`: atribut penangan kejadian (`onerror=`) tidak dijalankan.
- `npm audit` 4 temuan *high* (`effect`, `mysql2` lewat CLI `prisma`) ditutup dengan `overrides` (`effect` 3.22.6,
  `mysql2` 3.25.0) → 0 temuan.

### Diperbaiki
- Cache registri kunci (belum dirilis) diperbaiki sebelum rilis setelah diuji pada build produksi. (1) Kunci yang dibuat
  diam-diam oleh penerbitan lewat dasbor tidak masuk registri hingga 300 detik: `unstable_cache` memakai teks fungsi
  sebagai bagian kunci cache, dan hasil minify bundel Server Action berbeda dari bundel Route Handler, sehingga
  pemeriksaan sesudah penerbitan membaca entri lain. Kini yang di-cache adalah fungsi hasil `bind`, yang teksnya sama
  di semua bundel. (2) Kunci yang dicabut tepat sebelum server dimulai ulang tampil AKTIF lagi: entri cache bertahan di
  `.next/cache`, sedangkan catatan pembatalan tag hanya di memori. Kunci cache kini memuat identitas proses.
- Jawaban layanan eksternal divalidasi sebelum dipakai (Modul 9). Pwned Passwords: jawaban 200 yang bukan daftar
  `SUFIKS:JUMLAH` (halaman pemeliharaan, JSON, body kosong) sebelumnya dibaca sebagai "aman"; kini `tidak-tersedia`
  dengan `alasan` (`format`, `batas-waktu`, `jaringan`, `http-NNN`) yang ikut dicatat di log. Mailtrap: HTTP 200 dengan
  body selain `{ success: true, message_ids: [...] }` sebelumnya dianggap terkirim; kini gagal sementara.
- URL dengan pengodean persen rusak di segmen dinamis (mis. `/verifikasi/TERA-%ZZ`, `/api/v1/verifikasi/%E0%A4%A`)
  tidak lagi menjadi 500 polos dari Next.js: proxy menjawab 400 (Problem Details untuk `/api/*`, teks untuk halaman).
  Perbaikan v0.3 hanya mencakup bentuk yang dikodekan dua kali (`%25E0%25A4%25A`).
- Galat Prisma di celah antara pemeriksaan dan penulisan tidak lagi menjadi 500 (Modul 6): P2025 → 404, P2003
  (menghapus kegiatan yang mendapat sertifikat di celah itu) → 409, P2002 (rotasi kunci bersamaan) → 409, juga pada
  aksi rotasi di dasbor. Menerbitkan sertifikat untuk kegiatan yang terhapus sesudah diperiksa (P2003 pada INSERT) kini
  menjadi 404 "Kegiatan tidak ditemukan", bukan 500.
- CI gagal pada lint karena skrip bukti Modul 6 ikut diperiksa; `docs/praktikum/bukti/**` kini dikecualikan dari ESLint.
- `/api/health` menjawab 503 dalam 2 detik bila basis data tidak menjawab sama sekali. Sebelumnya pemeriksaan itu
  menggantung saat host basis data hilang dari jaringan, sehingga probe HEALTHCHECK Docker habis waktu (job container CI).
- Aksesibilitas: nama tautan logo memuat teks terlihatnya (WCAG 2.5.3); halaman hasil verifikasi punya `h1` dan
  struktur `dl` yang sah (Lighthouse 91 → 100); `main` menerima fokus dari tautan lewati.
- `/dasbor` dan `/dasbor/kegiatan/[id]` milik penerbit tidak lagi lebih lebar dari layar ponsel. Pada lebar 360
  dan 390 px kedua halaman tampil 596 px karena bagian grid melebar mengikuti tabel sertifikat; kini bagian grid
  diberi `min-w-0` sehingga tabel menggulir di dalam kotaknya sendiri. Lebar minimum tabel sertifikat diturunkan
  dari 36rem ke 34rem agar kolom status tidak terpotong di 1024 px, tempat kolom tabel hanya 562 px. Diperiksa
  ulang pada 13 halaman di 360, 390, 768, 1024, dan 1280 px: tidak ada halaman yang melebar, dan tabel hanya
  menggulir di lebar ponsel.

## [0.3.0] — 2026-12-18

### Ditambahkan
- REST API `/api/v1` (19 operasi): kegiatan, sertifikat (terbit, koreksi, cabut, hapus, kirim ulang
  pemberitahuan, unduh berkas), verifikasi publik (kode dan berkas), registri kunci publik (JWK), rotasi dan
  pencabutan kunci; `/api/health`. Galat RFC 9457 Problem Details; `docs/api/openapi.yaml` (OpenAPI 3.1).
- Layanan eksternal: Mailtrap Email Sandbox untuk verifikasi email penerima dan pemberitahuan sertifikat
  terbit (status TERKIRIM/GAGAL/NONAKTIF, kirim ulang); Pwned Passwords (k-anonymity) saat pendaftaran.
- Halaman `/dasbor/kunci`: daftar kunci dengan sidik jari SHA-256, rotasi, pencabutan dengan waktu dugaan bocor.
- Sidik jari kunci publik pada hasil verifikasi.
- Batas percobaan masuk per akun (10 kegagalan / 15 menit), karena batas per IP dapat diakali dengan
  `X-Forwarded-For` palsu.
- Header keamanan (CSP, nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy, COOP, HSTS di produksi).
- Log audit JSON untuk penolakan akses, kegagalan masuk, penguncian, rotasi/pencabutan kunci, dan sertifikat.
- Uji: API dan keamanan akses (`tests/integrasi/api.test.ts`), verifikasi email dan Pwned Passwords,
  layanan eksternal dengan `fetch` tiruan, keterlacakan OpenAPI ↔ kode, manfaat penanganan kompromi
  (sebelum/sesudah). Laporan uji otomatis `docs/evaluasi/laporan-uji.md` (`npm run test:laporan`).
- Dokumen: `docs/keamanan.md`, `docs/kriptografi.md`, `docs/api/`, `KEPUTUSAN.md`, `EVALUASI.md`;
  `scripts/ukur-tanda.mjs` (ukuran pembanding algoritma tanda tangan).

### Diubah
- Unduh berkas dipindah dari `/dasbor/sertifikat/{id}/berkas` ke `/api/v1/sertifikat/{id}/berkas`.
- Alasan TIDAK_SAH karena kunci bocor kini menampilkan waktu dalam WIB.
- Pesan penerbitan menyebut status email pemberitahuan.

### Diperbaiki
- `GET /api/v1/verifikasi/{kode}` dengan `%` yatim di URL menghasilkan 500; kini 400.
- Batas masuk per akun dapat dilewati dengan percobaan serentak (versi pertama menghitung kegagalan setelah
  kata sandi diperiksa); kini dihitung sebelumnya dalam satu langkah.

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
