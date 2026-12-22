# Dokumen Teknis Modul 12 — Pengujian Otomatis

Nama/NIM   : [perlu diisi]
Repositori : https://github.com/tokyokoolkar-sys/tera

Dikerjakan 22 Desember 2026. Uji Vitest (unit dan integrasi) sudah ada sejak Milestone 2–3; modul ini menambah
uji E2E Playwright, skrip cakupan, Dependabot, dan uji untuk baris yang ditemukan belum tercakup. Bukti di
[`bukti/modul-12/`](bukti/modul-12/) dan [`docs/bukti/audit-modul-12.txt`](../bukti/audit-modul-12.txt).

Padanan istilah: *item* = **kegiatan** dan **sertifikat**; ADMIN = **PENERBIT**; USER = **PENERIMA**. Akun seed
sintetis: Andi dan Bunga (PENERBIT), Citra dan Dedi (PENERIMA), semua `@tera.test`.

## 1. Strategi Pengujian

| Fitur inti | Unit | Integrasi | E2E | Skenario negatif yang diuji |
|---|---|---|---|---|
| Masuk, sesi, keluar | `pagar.test.ts` (batas per akun, `jalurKembaliAman`) | `auth.test.ts` (15 uji) | `auth.setup.ts` (formulir `/masuk` untuk 4 akun) | Kata sandi salah → 401 dengan pesan sama; 10 salah → 429; 30 serentak → maks. 10 diperiksa; cookie palsu; cookie setelah keluar |
| Kontrol akses (sesi, peran, kepemilikan, Origin) | | `api.test.ts` bagian B, `kegiatan-idor.test.ts` | `akses.spec.ts` (9 uji) | 401 tanpa sesi, 403 peran, 404 milik orang lain, 403 Origin lain, injeksi `role`, mass assignment `penerbitId` |
| CRUD kegiatan | `validasi.test.ts` (`kegiatanBuatSchema`) | `kegiatan.test.ts` | `penerbit.spec.ts` (formulir buat kegiatan) | Tanggal selesai sebelum mulai → galat di field `tanggalSelesai`; sisipan `penerbitId` → 422; penerbit lain → TIDAK_DITEMUKAN |
| Penerbitan dan tanda tangan sertifikat | `kripto/tanda.test.ts`, `kripto/dasar.test.ts`, `kripto/aead.test.ts` | `sertifikat.test.ts` | `penerbit.spec.ts` (terbitkan lalu verifikasi) | Mencabut dua kali → KONFLIK; kunci dicabut sebelum terbit → TIDAK_SAH; ciphertext email dipindah ke baris lain gagal didekripsi; berkas tidak memuat email |
| Verifikasi publik (kode dan berkas) | `verifikasi.test.ts`, `periksa.test.ts` (baru) | `api.test.ts` (verifikasi) | `verifikasi.spec.ts`, `penerbit.spec.ts` | Nama diubah → PALSU; kunci lain → PALSU; kode tak terdaftar; berkas > 8 KB, bukan JSON, bukan format Tera |
| Pencarian sertifikat | | `sertifikat-cari.test.ts` | | Empat payload SQL injection; kata kunci > 100 karakter → 422 |
| Layanan eksternal (email, Pwned Passwords) | `layanan-eksternal.test.ts` (`fetch` tiruan) | `auth.test.ts` (pengirim email tiruan) | | 401, 429, 5xx, batas waktu; layanan mati → pendaftaran tetap jalan |
| Kontrak API | `openapi.test.ts` (setiap Route Handler tercatat di OpenAPI dan sebaliknya) | | | Rute tanpa dokumentasi gagal uji |

**Alasan pemilihan lapisan**

- **Unit** untuk fungsi murni yang menentukan keamanan tetapi tidak butuh basis data: kriptografi, kanonisasi
  payload, penilaian sertifikat, skema Zod. Cepat (9 berkas, 283 ms), sehingga semua kasus tepi
  (berkas dimanipulasi, kunci dicabut sebelum atau sesudah terbit) dapat diuji satu per satu.
- **Integrasi** untuk kontrol akses dan alur yang melewati Better Auth, `rute()`, lapisan layanan, dan
  PostgreSQL sekaligus. Kontrol akses tidak dapat diuji di unit: §3 menunjukkan pemeriksaan peran yang dirusak
  tetap lulus semua uji unit dan baru tertangkap uji integrasi. Route Handler dipanggil langsung dengan
  `Request` sungguhan, sehingga status dan isi respons dapat diperiksa persis tanpa menjalankan server.
- **E2E** hanya untuk yang tidak dapat dibuktikan lapisan lain: formulir → Server Action → pengalihan,
  `proxy.ts` dan pengalihan halaman, cookie di peramban, dan halaman verifikasi yang dirender. Jumlahnya sengaja
  sedikit (12 uji + 4 setup) karena paling lambat dan paling rapuh.

## 2. Konfigurasi dan Data Uji

### 2.1 Vitest: dua project

[`vitest.config.mts`](../../vitest.config.mts):

```ts
projects: [
  { extends: true, test: { name: "unit", include: ["tests/unit/**/*.test.ts"], environment: "node" } },
  {
    extends: true,
    test: {
      name: "integrasi",
      include: ["tests/integrasi/**/*.test.ts"],
      env: envUji,                                   // dari .env.test, plus TERA_UJI=1, TERA_HIBP=nonaktif
      globalSetup: ["tests/integrasi/global-setup.ts"],  // penjaga nama basis data + prisma migrate deploy
      setupFiles: ["tests/integrasi/setup.ts"],          // TRUNCATE semua tabel sebelum setiap uji
      fileParallelism: false,
    },
  },
],
```

**Mengapa `fileParallelism: false`.** Setiap uji integrasi mulai dari basis data kosong (`TRUNCATE … CASCADE` di
`beforeEach`) agar tidak bergantung pada urutan. Semua berkas memakai satu basis data `tera_test`; bila dua berkas
berjalan bersamaan, `TRUNCATE` dari berkas A menghapus data yang baru dibuat berkas B di tengah uji, dan hasilnya
gagal acak. Unit tidak memakai basis data, sehingga project unit tetap paralel.

### 2.2 Basis data uji, penjaga, fixture, dan seed

- **Basis data terpisah.** `tera_test` di kontainer PostgreSQL yang sama, dengan kunci rahasia
  (`BETTER_AUTH_SECRET`, `TERA_MASTER_KEY`) yang berbeda dari `.env` pengembangan. Uji mengosongkan tabel, sehingga
  menjalankannya di basis data pengembangan akan menghapus data kerja.
- **Penjaga `DATABASE_URL`.** `pastikanBasisDataUji()` di `tests/integrasi/global-setup.ts` menolak berjalan bila
  nama basis data tidak berakhiran `_test`. Penjaga ini dipanggil tiga kali: di global setup, di setiap worker
  (`setup.ts`), dan di lingkungan E2E (`tests/e2e/lingkungan.ts`). Penjaga sendiri diuji di `pagar.test.ts`.
- **Fixture.** `tests/integrasi/bantuan.ts` (`buatPengguna`, `buatKegiatanUji`, data `CITRA`),
  `tests/integrasi/http.ts` (`masukSebagai` mendaftar lewat Better Auth sungguhan lalu mengatur peran; `panggil`
  memanggil Route Handler dengan `Request` sungguhan).
- **Mocking.** Email: `surel-palsu.ts` menangkap email di memori lewat `aturPengirimUji()`, termasuk
  `gagalkanKirimanBerikut()` untuk menguji email gagal. Pwned Passwords dan Mailtrap: `fetch` tiruan di
  `layanan-eksternal.test.ts`. Basis data pada verifikasi: sumber tiruan `vi.fn()` di `periksa.test.ts`, yang juga
  memastikan berkas yang ditolak tidak pernah memicu kueri.
- **Seed sintetis.** `prisma/seed.ts`: empat akun `@tera.test` (RFC 6761), tiga kegiatan, tujuh sertifikat
  termasuk satu yang dicabut. Kata sandi dari `SEED_PASSWORD` (variabel lingkungan, tidak di repositori); kunci
  Ed25519 dibangkitkan saat seed berjalan. Seed memakai fungsi layanan yang sama dengan aplikasi, dan aman
  dijalankan berulang. Seed yang sama dipakai untuk pengembangan dan E2E.

### 2.3 Playwright

[`playwright.config.ts`](../../playwright.config.ts) (ringkas):

```ts
globalSetup: "./tests/e2e/global-setup.ts",   // penjaga _test, migrate deploy, TRUNCATE, seed
workers: 1,
use: { baseURL: "http://localhost:3100", trace: "retain-on-failure" },
projects: [
  { name: "setup", testMatch: /.*\.setup\.ts/, use: { channel: "chrome" } },
  { name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" }, dependencies: ["setup"] },
],
webServer: {
  command: "npx next start -p 3100",
  url: "http://localhost:3100/api/health",
  env: envE2E(),                 // DATABASE_URL tera_test, BETTER_AUTH_URL :3100, TERA_UJI=1, email mati
  reuseExistingServer: false,
},
```

- **Setup project dan `storageState`.** `tests/e2e/auth.setup.ts` masuk lewat formulir `/masuk` sungguhan untuk
  keempat akun, memastikan nama akun tampil di `/dasbor`, lalu menyimpan cookie ke `playwright/.auth/<akun>.json`.
  Uji lain memakai berkas itu (`test.use({ storageState })` atau `request.newContext({ storageState })`) sehingga
  tidak masuk ulang di setiap uji. Berkas itu berisi cookie sesi, jadi diabaikan git (`/playwright/.auth/`,
  diperiksa dengan `git check-ignore`).
- **`webServer`.** Menjalankan build produksi (`npm run build` lebih dulu) di port 3100, bukan 3000 tempat server
  pengembangan biasa berjalan. `reuseExistingServer: false` mencegah Playwright memakai server lain yang mungkin
  terhubung ke basis data pengembangan. Semua variabel diberikan eksplisit karena `next start` juga membaca
  `.env`; Next.js hanya mengisi variabel yang belum ada (diperiksa di sumber `@next/env`), sehingga nilai E2E
  selalu menang. Token email sengaja diisi string kosong agar E2E tidak pernah mengirim email.
- **Isolasi terbukti.** Hitungan di basis data pengembangan `tera` identik sebelum dan sesudah `npm run e2e`
  (4 pengguna, 3 kegiatan, 7 sertifikat, 22 sesi); kegiatan buatan E2E hanya ada di `tera_test`
  ([`isolasi-db.txt`](bukti/modul-12/isolasi-db.txt)).

## 3. Hasil Vitest

[`vitest.txt`](bukti/modul-12/vitest.txt):

```
$ npm run test:unit
 Test Files  9 passed (9)
      Tests  119 passed (119)

$ npm run test:integrasi
 Test Files  6 passed (6)
      Tests  75 passed (75)
```

### Uji berubah merah ketika kontrol dirusak

**1. Pemeriksaan peran di `rute()` dihapus** (salinan lokal tanpa remote, cabang `lab/modul-12-merah`;
[`vitest-merah.txt`](bukti/modul-12/vitest-merah.txt)):

```diff
-        if (akses === "penerbit" && aktor.peran !== "PENERBIT") {
-          catat("akses_ditolak", { alasan: "peran", jalur, pengguna: aktor.id });
-          return masalah("dilarang", "Hanya akun penerbit yang dapat melakukan tindakan ini.");
-        }
+        // LAB MODUL 12 (MERAH): pemeriksaan peran dirusak dengan sengaja; semua akun yang masuk dianggap penerbit.
```

```
$ npm run test:unit
 Test Files  8 passed (8)
      Tests  109 passed (109)

$ npm run test:integrasi
 FAIL  |integrasi| tests/integrasi/api.test.ts > B. Pengujian keamanan akses > peran tidak sesuai: penerima membuat kegiatan, menerbitkan, merotasi kunci → 403
AssertionError: expected 201 to be 403 // Object.is equality
 Test Files  1 failed | 5 passed (6)
      Tests  1 failed | 73 passed (74)
```

Penerima berhasil membuat kegiatan (201). Semua uji unit tetap hijau: bukti bahwa kontrol akses harus diuji
di lapisan integrasi. (Cabang ini dibuat dari commit sebelum dua uji baru modul ini, sehingga jumlahnya 109 dan
74.) Uji E2E "PENERIMA (Citra) membuat kegiatan → 403 dilarang" memeriksa kontrol yang sama lewat HTTP sungguhan.

**2. Filter kepemilikan dihapus**: tiga uji di tiga berkas gagal; bukti di
[Dokumen Teknis Modul 10 §4.3](modul-10.md#43-uji-regresi-filter-kepemilikan-dilepas-sementara).

**3. Uji baru `periksa.test.ts` diuji dengan mutasi** ([`mutasi-periksa.txt`](bukti/modul-12/mutasi-periksa.txt)).
Dua pemeriksaan di `src/lib/sertifikat/periksa.ts` dimatikan sementara (`if (false && …)`), lalu berkas dipulihkan
dengan `git checkout`:

```
 FAIL  |unit| tests/unit/periksa.test.ts > periksaBerkas > berkas lebih besar dari 8 KB → MASUKAN_TIDAK_SAH tanpa membaca basis data
 FAIL  |unit| tests/unit/periksa.test.ts > periksaKode > payload di basis data diubah menjadi tidak kanonis → PALSU, kunci tidak dicari
      Tests  2 failed | 8 passed (10)
```

## 4. Hasil Playwright

[`e2e.txt`](bukti/modul-12/e2e.txt):

```
Running 16 tests using 1 worker
  ok  1 [setup] › tests\e2e\auth.setup.ts:8:3 › masuk sebagai Andi Pratama (1.4s)
  …
  ok 14 [chrome] › tests\e2e\penerbit.spec.ts:9:1 › Andi membuat kegiatan, menerbitkan sertifikat, lalu tamu memverifikasinya
  ok 15 [chrome] › tests\e2e\verifikasi.spec.ts:6:1 › kode yang formatnya benar tetapi tidak terdaftar → pesan tidak terdaftar
  ok 16 [chrome] › tests\e2e\verifikasi.spec.ts:14:1 › sertifikat yang dicabut penerbit → asli tetapi dicabut
  16 passed (14.4s)
```

![Laporan HTML Playwright: 16 lulus, 0 gagal](bukti/modul-12/laporan-e2e.png)

**Skenario akses tidak sah** (`tests/e2e/akses.spec.ts`). Setiap uji API memeriksa status persis,
`Content-Type: application/problem+json`, `type` dan `title` Problem Details, tidak adanya detail internal, dan
bila permintaannya mengubah data, bahwa data tidak berubah.

| No | Permintaan | Akun | Diharapkan | Aktual |
|---:|---|---|---|---|
| 1 | `GET /api/v1/kegiatan` | Tamu | 401 `#tidak-terautentikasi`, "Perlu masuk" | 401, sesuai |
| 2 | `GET /api/v1/kegiatan` dengan cookie `better-auth.session_token=palsu…` | Tamu (cookie palsu) | 401, bukan 500 | 401, sesuai |
| 3 | `POST /api/v1/kegiatan` | Citra (PENERIMA) | 403 `#dilarang`, detail "Hanya akun penerbit yang dapat melakukan tindakan ini." | 403, sesuai |
| 4 | `PATCH` dan `DELETE /api/v1/kegiatan/{id Andi}` | Bunga (PENERBIT lain) | 404 `#tidak-ditemukan`; nama tetap "Lomba CTF Kampus" | 404 dan 404; nama tetap |
| 5 | `GET /api/v1/sertifikat/{id Citra}` dan `/berkas` | Dedi (PENERIMA lain) | 404; Citra sendiri 200 | 404, 404; Citra 200 |
| 6 | `POST /api/v1/kegiatan` dengan `Origin: https://situs-jahat.example` | Andi (sesi sah) | 403 `#asal-ditolak`; jumlah kegiatan tetap | 403; jumlah tetap |
| 7 | Buka `/dasbor` | Tamu | Dialihkan ke `/masuk?kembali=%2Fdasbor` | Sesuai |
| 8 | Buka `/dasbor/kunci` | Citra (PENERIMA) | Dialihkan ke `/dasbor?pesan=peran`, pesan "Halaman itu hanya untuk akun penerbit." | Sesuai |
| 9 | Buka `/dasbor/kegiatan/{id Andi}` | Bunga (PENERBIT lain) | Halaman 404, nama kegiatan tidak tampil | 404, tidak tampil |

**Pilihan status.** 401 bila identitas tidak diketahui (tanpa sesi atau cookie palsu). 403 bila identitas
diketahui tetapi peran tidak berwenang, karena aturan peran bukan rahasia. 404 untuk objek milik pengguna lain,
identik dengan objek yang tidak ada, agar id tidak dapat dipetakan. 403 `asal-ditolak` untuk Origin lain.
Penjelasan lengkap di [Dokumen Teknis Modul 10 §5](modul-10.md#5-keputusan-teknis).

## 5. Cakupan Kode dan Audit Dependensi

### 5.1 Ringkasan cakupan

`npm run test:cakupan` (`vitest run --coverage`, provider v8) mengukur `src/lib/**` dan `src/app/api/**`
([sebelum](bukti/modul-12/cakupan-sebelum.txt), [sesudah](bukti/modul-12/cakupan.txt)):

| Metrik | Awal modul (183 uji) | Sesudah uji baru (194 uji) |
|---|---|---|
| Statements | 87,41% (632/723) | 88,52% (640/723) |
| Branches | 75,86% (349/460) | 76,95% (354/460) |
| Functions | 89,22% (149/167) | 90,41% (151/167) |
| Lines | 89,25% (590/661) | 90,31% (597/661) |

Halaman dan Server Actions (`src/app/dasbor/**`, `src/app/verifikasi/**`) tidak diukur: Vitest tidak merender
Server Components. Bagian itu diuji E2E, yang tidak ikut dihitung cakupan.

### 5.2 Analisis baris yang belum tercakup

Dari laporan awal, ditindaklanjuti sebagai berikut:

| Berkas, baris | Isinya | Tindak lanjut |
|---|---|---|
| `src/lib/sertifikat/periksa.ts` 31, 48, 58, 62 | Penolakan pada verifikasi publik: payload tersimpan tidak kanonis, berkas > 8 KB, JSON bukan format Tera, payload berkas tidak kanonis | **Ditutup.** `tests/unit/periksa.test.ts` (10 uji, sumber tiruan). Masukan publik yang belum dipercaya adalah jalur paling berisiko; sekarang 100% baris dan cabang |
| `src/app/api/v1/kegiatan/[id]/sertifikat/route.ts` 12–14 | `GET` daftar sertifikat per kegiatan, rute berkepemilikan tanpa satu pun uji | **Ditutup.** Uji IDOR baru di `kegiatan-idor.test.ts`: Bunga → 404 tanpa data, Andi → 200; sekarang 100% |
| `src/lib/dal.ts` 41–49, `src/lib/halaman.ts` 7–11, `src/lib/form.ts`, `src/lib/validasi/galat.ts` | `wajibMasuk`/`wajibPenerbit`, `atau404`, pemetaan galat formulir: hanya dipakai halaman dan Server Actions | Diterima: diuji E2E (uji akses halaman 7–9, alur formulir penerbit) |
| `src/lib/surel/index.ts` 15–16, 23, 36–45 | Pemilihan pengirim email menurut variabel lingkungan | Diterima sebagian: uji memasang pengirim tiruan sehingga pemilihan tidak berjalan; adaptor Mailtrap sendiri diuji dengan `fetch` tiruan. Risiko salah konfigurasi saat deploy dicatat |
| `src/lib/log.ts` 20–22 | Penulisan log, dibungkam saat `TERA_UJI=1` | Diterima: keluaran log diperiksa manual di Dokumen Teknis Modul 11 §5.2 |
| `src/lib/layanan/kunci.ts` 47–48, `src/lib/layanan/sertifikat.ts` 238–239 | Pemulihan dari balapan dua kunci aktif (galat P2002) dan tabrakan kode 80 bit | Terbuka: sulit dipicu secara deterministik; kandidat uji dengan galat Prisma tiruan |
| `src/app/api/auth/[...all]/route.ts` 4 | Satu baris penerus ke `auth.handler` | Diterima: uji integrasi memanggil `auth.handler` langsung; E2E memakainya lewat HTTP |

### 5.3 `npm audit` dan tindak lanjut

[`docs/bukti/audit-modul-12.txt`](../bukti/audit-modul-12.txt):

```
$ npm audit
found 0 vulnerabilities
(kode keluar: 0)

$ npm audit --omit=dev
found 0 vulnerabilities

$ npm ls effect mysql2
tera@0.3.0 <repo>
+-- better-auth@1.7.30
| `-- mysql2@3.25.0 overridden
`-- prisma@7.10.1
  +-- @prisma/config@7.10.1
  | `-- effect@3.22.6 overridden
  `-- mysql2@3.25.0 deduped
```

Empat temuan *high* (`effect` ReDoS, `mysql2` SQL injection mode MySQL, keduanya lewat CLI `prisma`) ditutup di
Modul 11 dengan `overrides` ke versi patch di mayor yang sama, karena perbaikan bawaan npm adalah turun ke
Prisma 6 (perubahan mayor yang merusak). Triase lengkap: [Dokumen Teknis Modul 11 §4.3](modul-11.md#43-npm-audit-dan-triase).
Tindak lanjut: `overrides` dihapus begitu Prisma memakai versi patch itu sendiri; Dependabot memeriksa tiap
minggu; `npm audit` dijalankan di CI (Modul 13).

### 5.4 `.github/dependabot.yml`

```yaml
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly
      day: monday
      time: "07:00"
      timezone: Asia/Jakarta
    open-pull-requests-limit: 5
    groups:
      produksi-minor-patch:
        dependency-type: production
        update-types: [minor, patch]
      pengembangan-minor-patch:
        dependency-type: development
        update-types: [minor, patch]
    commit-message:
      prefix: "deps"
      prefix-development: "deps-dev"

  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
      day: monday
      timezone: Asia/Jakarta
    commit-message:
      prefix: "ci"
```

Versi minor dan patch digabung per jenis dependensi agar tidak membanjiri PR; versi mayor tetap satu PR per paket
karena biasanya butuh perubahan kode. Tidak ada penggabungan otomatis: setiap PR harus lulus typecheck, lint,
dan seluruh uji. Ekosistem `github-actions` menjaga versi action di workflow CI Modul 13.

## 6. Kendala dan Penyelesaian

| Kendala | Penyelesaian |
|---|---|
| Run E2E pertama gagal di keempat setup: `browserType.launch: Executable doesn't exist at …\chromium_headless_shell-1259\…`. Playwright 1.66 butuh Chromium build 1259, yang terpasang build 1248 | `channel: "chrome"`: memakai Google Chrome stabil yang sudah terpasang, tanpa mengunduh browser. Chrome juga tersedia di runner GitHub Actions |
| Server pengembangan di port 3000 terhubung ke basis data `tera`; E2E yang memakai server itu akan mengubah data kerja | Port 3100, `reuseExistingServer: false`, variabel lingkungan dipaksa ke `tera_test`; hitungan basis data pengembangan dibuktikan identik |
| `next start` membaca `.env` secara otomatis, termasuk token email bila kelak diisi | Semua variabel diberikan eksplisit di `envE2E()`, token email string kosong; perilaku penggabungan dicek di sumber `@next/env` |
| `storageState` berisi cookie sesi; jejak (trace) dapat memuat isi formulir masuk | `/playwright/.auth/` diabaikan git (diperiksa `git check-ignore`); jejak hanya disimpan saat gagal di `test-results/` (diabaikan); yang di-commit hanya tangkapan layar laporan |
| Uji integrasi dan E2E memakai `tera_test` yang sama; integrasi mengosongkan tabel | Tidak pernah dijalankan bersamaan; global setup E2E selalu migrasi, kosongkan, dan seed ulang |
| Kueri pembanding awal untuk bukti isolasi memakai nama kolom salah (`updatedAt`; seharusnya `diperbaruiPada`) dan gagal | Kueri diperbaiki dan dijalankan ulang sebelum run E2E yang dijadikan bukti |

## 7. Catatan Pemanfaatan AI

| Alat | Perintah utama | Bagian yang digunakan | Cara memverifikasi |
|---|---|---|---|
| Claude Code (Claude Opus 5.5) | Permintaan pengguna (asli, bahasa Inggris): "Write it for all modul please, and draft the tugas pendahuluan"; lalu memilih "Yes, add them" untuk Playwright, cakupan, dan Dependabot | `playwright.config.ts`, `tests/e2e/*` (16 uji), `tests/unit/periksa.test.ts`, uji IDOR daftar sertifikat per kegiatan, skrip `e2e` dan `test:cakupan`, `.github/dependabot.yml`, teks dokumen ini | Uji buatan AI diperiksa dengan merusak kontrol: pemeriksaan peran dihapus → uji integrasi merah; dua pemeriksaan `periksa.ts` dimatikan → 2 uji unit merah. `npm run e2e` 16/16; hitungan basis data pengembangan dibandingkan sebelum dan sesudah E2E; angka cakupan disalin dari `coverage-summary.json` |
