# Dokumen Teknis Modul 11 — Laboratorium Keamanan Aplikasi Web

Nama/NIM   : [perlu diisi]
Repositori : https://github.com/tokyokoolkar-sys/tera

Dikerjakan 22 Desember 2026 pada Tera (produk praktikum mulai Modul 11; Dokumen Teknis sebelumnya memakai
produk lain). Semua keluaran di dokumen ini disalin dari berkas bukti di
[`bukti/modul-11/`](bukti/modul-11/), yang dihasilkan dari jalannya aplikasi sungguhan, bukan ditulis ulang.

## 1. Pernyataan Batas Etis dan Lingkungan Uji

**Batas etis yang dipatuhi**

- Target hanya instans Tera milik sendiri di `http://localhost:3000` dan basis data uji `tera_test` di
  PostgreSQL lokal (Docker, terikat ke `127.0.0.1`). Tidak ada permintaan ke sistem orang lain.
- Data seluruhnya sintetis (domain `tera.test`, RFC 6761). Tidak ada data pribadi nyata.
- Celah sengaja dibuat hanya di **salinan lokal** repositori, cabang `lab/modul-11-rentan`, yang tidak punya
  remote dan tidak pernah di-push; salinan itu dihapus setelah praktikum. Kode di `main` tidak pernah rentan.
- Payload perusak (`DROP TABLE`) hanya dikirim ke basis data uji `tera_test`, tidak ke basis data pengembangan.
- Bila menemukan celah di produk orang lain: tidak dieksploitasi lebih jauh, tidak disebarkan, dan dilaporkan
  secara privat ke pemiliknya dan asisten praktikum.

**Lingkungan**

| Komponen | Versi / nilai |
|---|---|
| Next.js (build produksi, `next start`) | 16.5.3 |
| Better Auth | 1.7.30 |
| Prisma ORM / PostgreSQL | 7.10.1 / 18.7 |
| Node.js / Chrome (headless, untuk uji peramban) | 26.12.1 / 158 |
| Commit `main` yang diuji | `a442367` (kontrol Modul 11) + commit dokumen ini (`overrides` npm) |

**Akun sintetis** (dibuat `prisma/seed.ts`; kata sandi dari `SEED_PASSWORD` di `.env`, tidak ditulis di sini):

| Peran di modul | Akun Tera | Peran Tera |
|---|---|---|
| Ani (pemilik item) | `andi.penerbit@tera.test` (Andi Pratama) | PENERBIT |
| Budi (penyerang) | `bunga.penerbit@tera.test` (Bunga Lestari) | PENERBIT |
| Pengguna biasa | `citra@tera.test` (Citra Dewi) | PENERIMA |

Padanan istilah modul: *item* = **kegiatan**; `item-idor.test.ts` = `tests/integrasi/kegiatan-idor.test.ts`;
`cek-header.mjs` = `scripts/cek-header.mjs` (ditulis sendiri, karena skrip modul tidak ada di repositori ini).

**Metode sebelum/sesudah.** Setiap kontrol dimatikan di cabang lab dengan satu commit per celah (diff di
bagian masing-masing), lalu uji yang sama dijalankan terhadap cabang lab (*sebelum*) dan `main` (*sesudah*).

## 2. Matriks Akses dan Uji Akses Tidak Sah

**Matriks akses** (salinan ringkas; versi lengkap dengan lapisan penegakan di
[`docs/keamanan.md` §2](../keamanan.md#2-otorisasi-dan-matriks-akses)):

| Aksi | Rute / Server Action / Route Handler | Tamu | PENERIMA | PENERBIT |
|---|---|---|---|---|
| Verifikasi kode atau berkas | `/verifikasi`, `GET /api/v1/verifikasi/{kode}`, `POST /api/v1/verifikasi` | Ya | Ya | Ya |
| Lihat dan cari sertifikat | `GET /api/v1/sertifikat?cari=` | 401 | Hanya untuk emailnya (terverifikasi) | Hanya yang ia terbitkan |
| Detail / unduh sertifikat | `GET /api/v1/sertifikat/{id}`, `/berkas` | 401 | Miliknya; lainnya 404 | Miliknya; lainnya 404 |
| Buat kegiatan | `POST /api/v1/kegiatan`, aksi `buatKegiatanAksi` | 401 | 403 | Ya |
| Ubah / hapus kegiatan | `PATCH`/`DELETE /api/v1/kegiatan/{id}`, aksi ubah/hapus | 401 | 403 | Miliknya; lainnya **404** |
| Terbitkan, koreksi, cabut sertifikat | `POST /api/v1/kegiatan/{id}/sertifikat`, `PATCH /api/v1/sertifikat/{id}`, `/cabut` | 401 | 403 | Di kegiatan miliknya; lainnya 404 |
| Rotasi / cabut kunci | `POST /api/v1/kunci/rotasi`, `/api/v1/kunci/{kid}/cabut` | 401 | 403 | Kunci miliknya; lainnya 404 |

Aturan kepemilikan ditegakkan di lapisan layanan (`src/lib/layanan/`): setiap kueri memuat `penerbitId` milik
aktor, sehingga Server Action dan Route Handler memakai saringan yang sama. Objek orang lain menjawab 404,
bukan 403, agar id yang ada tidak dapat dipetakan.

**Celah yang dibuat di cabang lab** (`src/lib/layanan/kegiatan.ts`, fungsi `ubahKegiatan`):

```diff
-  const lama = await ambilKegiatan(penerbitId, id);
+  // LAB MODUL 11 (RENTAN, A01): kepemilikan tidak diperiksa; kegiatan dicari hanya dengan id.
+  void penerbitId;
+  const lama = await db.kegiatan.findUniqueOrThrow({ where: { id }, select: ringkas });
```

**Uji PATCH Bunga terhadap kegiatan Andi** (`PATCH /api/v1/kegiatan/{id}` dengan cookie sesi Bunga, body
`{"nama":"Diambil alih Bunga"}`; berkas [`http-idor-sebelum.txt`](bukti/modul-11/http-idor-sebelum.txt) dan
[`http-idor-sesudah.txt`](bukti/modul-11/http-idor-sesudah.txt)):

| | Status | Akibat |
|---|---|---|
| Sebelum (cabang lab) | **200** | Nama kegiatan Andi berubah menjadi "Diambil alih Bunga" (dibaca ulang oleh Andi), lalu dipulihkan |
| Sesudah (`main`) | **404** `application/problem+json`, `type …#tidak-ditemukan` | Nama tetap "Lomba CTF Kampus" |

**Keluaran `npx vitest run tests/integrasi/kegiatan-idor.test.ts`**

Sebelum, cabang lab ([`vitest-sebelum-idor.txt`](bukti/modul-11/vitest-sebelum-idor.txt)):

```
 × … > Bunga (penerbit lain) mengubah kegiatan milik Andi → 404 dan nama tidak berubah 391ms
   → expected 200 to be 404 // Object.is equality
 ✓ … > Andi mengubah kegiatannya sendiri → 200 dan nama berubah 155ms
      Tests  1 failed | 1 passed (2)
```

Sesudah, `main` ([`vitest-sesudah.txt`](bukti/modul-11/vitest-sesudah.txt)):

```
 ✓ … > Bunga (penerbit lain) mengubah kegiatan milik Andi → 404 dan nama tidak berubah 391ms
 ✓ … > Andi mengubah kegiatannya sendiri → 200 dan nama berubah 162ms
```

Uji kedua menjaga agar perbaikan tidak berlebihan: pemilik sah tetap dapat mengubah kegiatannya.

## 3. Analisis dan Mitigasi Injection (A05)

### 3.1 SQL injection pada pencarian sertifikat

Titik masuk: parameter kueri `cari` pada `GET /api/v1/sertifikat` (pencarian nama penerima, ditambahkan untuk
modul ini).

**Kode rentan** (cabang lab, `src/lib/layanan/sertifikat.ts`): kata kunci disambung ke teks SQL dengan
template literal biasa lalu dijalankan `$queryRawUnsafe`.

```ts
if (cari && aktor.peran === "PENERBIT") {
  const baris = await db.$queryRawUnsafe<{ id: string }[]>(
    `SELECT s.id FROM sertifikat s JOIN kegiatan k ON k.id = s."kegiatanId" WHERE k."penerbitId" = '${aktor.id}' AND s."namaPenerima" ILIKE '%${cari}%'`,
  );
  // … lalu sertifikat dengan id tersebut diambil
}
```

**Payload dan bukti sebelum** (sebagai Bunga; [`http-sqli-sebelum.txt`](bukti/modul-11/http-sqli-sebelum.txt)):

| Permintaan | Hasil |
|---|---|
| `GET /api/v1/sertifikat` | 200, 2 sertifikat (milik Bunga) |
| `?cari=Gita` | 200, 1 sertifikat |
| `?cari=%' OR 1=1 --` | 200, **7 sertifikat**, 5 di antaranya milik **Andi** (Lomba CTF Kampus, Seminar Keamanan Siber 2026) |

Payload menutup string, menambah `OR 1=1`, dan mengomentari sisa kueri, sehingga syarat `penerbitId` tidak
lagi berlaku. Uji otomatis di cabang lab menunjukkan dua dampak lain
([`vitest-sebelum-sqli.txt`](bukti/modul-11/vitest-sebelum-sqli.txt),
[`vitest-sebelum-drop.txt`](bukti/modul-11/vitest-sebelum-drop.txt)):

- `' UNION SELECT id, kode FROM sertifikat --` → 500 (kueri rusak; galat basis data sampai ke server).
- `x'; DROP TABLE sertifikat; --` → 500, dan **tabel `sertifikat` di `tera_test` benar-benar terhapus**:
  `to_regclass('public.sertifikat')` bernilai `sertifikat` sebelum uji dan kosong sesudahnya. Basis data uji
  dibuat ulang setelahnya (lihat Kendala di bawah).
- `' OR '1'='1` hanya mengembalikan milik Bunga sendiri, karena kueri menjadi `… AND nama ILIKE '%' OR '1'='1%'`
  dan `'1'='1%'` bernilai salah. Tetap terhitung injeksi: struktur kueri berubah, hanya kebetulan tidak bocor.

**Kode perbaikan** (`main`, `src/lib/layanan/sertifikat.ts`, commit `a442367`): kata kunci menjadi nilai pada
API kueri Prisma, digabung dengan saringan akses yang sudah ada. Prisma mengirimnya sebagai parameter terikat
(`$1`), sehingga basis data tidak pernah membacanya sebagai bagian perintah SQL. Panjangnya dibatasi 100
karakter oleh skema Zod `cariSertifikatSchema`.

```ts
where: {
  AND: [
    filterAkses(aktor),                     // kepemilikan: penerbitId atau indeks email penerima
    kegiatanId ? { kegiatanId: pastikanId(kegiatanId, "Kegiatan") } : {},
    cari ? { namaPenerima: { contains: cari, mode: "insensitive" } } : {},
  ],
},
```

Bila SQL mentah memang dibutuhkan, bentuk yang aman adalah tagged template `$queryRaw` (bukan
`$queryRawUnsafe` dengan template literal), misalnya
``db.$queryRaw`SELECT id FROM sertifikat WHERE "namaPenerima" ILIKE ${"%" + cari + "%"}` ``: interpolasi pada
tagged template menjadi parameter, bukan teks.

**Bukti sesudah** ([`http-sqli-sesudah.txt`](bukti/modul-11/http-sqli-sesudah.txt),
[`vitest-sesudah.txt`](bukti/modul-11/vitest-sesudah.txt)): `?cari=%' OR 1=1 --` → 200, **0 sertifikat**
(dicari sebagai teks biasa). Keempat payload di `tests/integrasi/sertifikat-cari.test.ts` lulus: 200, tidak ada
sertifikat penerbit lain, dan tabel tetap utuh; kata kunci 101 karakter → 422 dengan galat pada field `cari`.

### 3.2 XSS tersimpan pada deskripsi kegiatan

Titik masuk: field `deskripsi` kegiatan (maksimal 1.000 karakter, boleh berisi `<`), ditampilkan di
`/dasbor/kegiatan/{id}`.

**Kode rentan** (cabang lab, `src/app/dasbor/kegiatan/[id]/page.tsx`):

```diff
-{kegiatan.deskripsi ? <p className="…">{kegiatan.deskripsi}</p> : null}
+{kegiatan.deskripsi ? <p className="…" dangerouslySetInnerHTML={{ __html: kegiatan.deskripsi }} /> : null}
```

Payload yang disimpan lewat `PATCH /api/v1/kegiatan/{id}` sebagai Andi:
`Deskripsi uji. <img src=x onerror="alert('XSS: '+document.domain)">`

**Sebelum** ([`xss-sebelum.txt`](bukti/modul-11/xss-sebelum.txt)): halaman dibuka di Chrome headless sebagai
Andi. Dialog `alert: XSS: localhost` muncul (ditangkap lewat peristiwa DevTools
`Page.javascriptDialogOpening`; Chrome headless tidak dapat memotret dialog bawaan, jadi tangkapan layar
memperlihatkan elemen `<img>` rusak yang memicunya). CSP lama tidak menghentikannya karena
`script-src 'unsafe-inline'` juga mengizinkan atribut penangan kejadian.

![Sebelum: deskripsi dirender sebagai HTML, gambar rusak memicu skrip](bukti/modul-11/xss-sebelum.webp)

**Perbaikan (`main`).** Deskripsi dirender sebagai teks (`{kegiatan.deskripsi}`), sehingga React meng-escape
`<` menjadi `&lt;`. Sebagai lapisan kedua, CSP kini memuat `script-src-attr 'none'` (`next.config.ts`):
atribut `onerror=`/`onclick=` tidak pernah dijalankan walau markup berhasil disisipkan lewat celah lain.

**Sesudah** ([`xss-sesudah.txt`](bukti/modul-11/xss-sesudah.txt)): tidak ada dialog; payload tampil sebagai teks
apa adanya. Uji lapisan kedua: `<img src=x onerror="window.__xss=1">` disisipkan langsung ke DOM lewat
DevTools; `window.__xss` tetap 0 dan konsol mencatat *"Executing inline event handler violates the following
Content Security Policy directive 'script-src-attr 'none''"*. Di cabang lab, uji yang sama menjalankan
penangannya (`window.__xss` = 1).

![Sesudah: payload tampil sebagai teks biasa](bukti/modul-11/xss-sesudah.webp)

**Kendala.** Payload `DROP TABLE` menghapus tabel di `tera_test`, sehingga uji berikutnya ikut gagal dengan
`relation "sertifikat" does not exist`, bukan karena celahnya sendiri. Uji sebelum-perbaikan diulang dalam tiga
bagian terpisah (IDOR, injeksi tanpa DROP, DROP saja), dan `tera_test` dibuat ulang
(`DROP DATABASE … WITH (FORCE)` lalu `CREATE DATABASE`; migrasi diterapkan ulang oleh
`tests/integrasi/global-setup.ts`). Inilah alasan uji integrasi menolak berjalan pada basis data yang namanya
tidak berakhiran `_test`.

## 4. Konfigurasi dan Rantai Pasok (A02, A03)

### 4.1 Header keamanan

Celah di cabang lab (`next.config.ts`): fungsi `headers()` dan `poweredByHeader: false` dihapus.
Keluaran `node scripts/cek-header.mjs http://localhost:3000/ http://localhost:3000/api/health`
([sebelum](bukti/modul-11/cek-header-sebelum.txt), [sesudah](bukti/modul-11/cek-header-sesudah.txt)), untuk `/`:

| Header | Sebelum (cabang lab) | Sesudah (`main`) |
|---|---|---|
| Content-Security-Policy | KURANG, tidak ada | OK, 11 direktif |
| X-Content-Type-Options | KURANG | OK, `nosniff` |
| X-Frame-Options | KURANG | OK, `DENY` |
| Referrer-Policy | KURANG | OK, `strict-origin-when-cross-origin` |
| Permissions-Policy | KURANG | OK |
| Cross-Origin-Opener-Policy | KURANG | OK, `same-origin` |
| Strict-Transport-Security | tidak diwajibkan di HTTP | ada (diabaikan di HTTP) |
| X-Powered-By | **BOCOR**, `Next.js` | OK, tidak ada |
| Ringkasan (dua URL) | 13 pemeriksaan gagal, kode keluar 1 | semua lulus, kode keluar 0 |

**Isi CSP produksi dan alasannya**

| Direktif | Nilai | Alasan |
|---|---|---|
| `default-src` | `'self'` | Semua sumber daya hanya dari asal sendiri kecuali diizinkan khusus |
| `script-src` | `'self' 'unsafe-inline'` | Next.js menyisipkan skrip inline tanpa nonce; nonce akan memaksa semua halaman dirender dinamis. Risiko sisa dicatat di §6 |
| `script-src-attr` | `'none'` | Ditambahkan di modul ini: menolak penangan kejadian inline, bentuk XSS tersisip paling umum. React dan Next.js tidak memakainya (13 halaman produksi diperiksa tanpa pelanggaran CSP, [`csp-halaman.txt`](bukti/modul-11/csp-halaman.txt)) |
| `style-src` | `'self' 'unsafe-inline'` | Gaya inline dari Next.js dan React |
| `img-src` | `'self' data: blob:` | Ikon dan unduhan berkas sertifikat (`blob:`) |
| `font-src`, `connect-src` | `'self'` | Font lokal; fetch hanya ke API sendiri |
| `frame-ancestors` | `'none'` | Mencegah clickjacking (setara `X-Frame-Options: DENY`) |
| `base-uri`, `form-action` | `'self'` | Mencegah pembajakan `<base>` dan formulir yang dikirim ke domain lain |
| `object-src` | `'none'` | Tanpa plugin |

Di mode pengembangan CSP menambah `'unsafe-eval'` dan `ws:` untuk hot reload; HSTS hanya dikirim di produksi.

### 4.2 Pemeriksaan secrets

Berkas [`rahasia.txt`](bukti/modul-11/rahasia.txt):

- `git ls-files | grep -i env` → hanya `.env.example` dan `.env.test.example` (tanpa nilai). `.gitignore`
  memuat `.env*` dengan pengecualian kedua contoh itu.
- Setiap nilai rahasia dari `.env` dan `.env.test` (`POSTGRES_PASSWORD`, `DATABASE_URL`, `BETTER_AUTH_SECRET`,
  `TERA_MASTER_KEY`, `SEED_PASSWORD`) dicari di seluruh riwayat git (`git log --all -p`) dan berkas terlacak
  tanpa dicetak: **0 kemunculan** untuk semuanya. Satu-satunya nilai yang muncul, `BETTER_AUTH_URL`, bukan
  rahasia (alamat `localhost`).
- Pola umum (kunci privat PEM, token GitHub, kunci AWS, token Bearer panjang) di seluruh riwayat: tidak ada.

### 4.3 `npm audit` dan triase

Sebelum ([`npm-audit-sebelum.txt`](bukti/modul-11/npm-audit-sebelum.txt)): **4 temuan high**, semuanya lewat CLI
`prisma` 7.10.1, yang mematok versi persis.

| Paket | Advisori | Jalur | Dapat dieksploitasi di Tera? | Tindakan |
|---|---|---|---|---|
| `effect` 3.20.0 | GHSA-7589-6fvf-x4pw (ReDoS di `Schema.TemplateLiteral`) | `prisma` → `@prisma/config` | Kecil: hanya CLI di mesin pengembang yang membaca konfigurasi sendiri | Naik ke 3.22.6 |
| `mysql2` 3.24.4 | GHSA-f763-mv98-7rv9 (SQL injection pada mode `NO_BACKSLASH_ESCAPES`) | `prisma`, `better-auth` | Tidak: Tera memakai PostgreSQL, `mysql2` tidak pernah terhubung | Naik ke 3.25.0 |
| `@prisma/config`, `prisma` | (turunan dua di atas) | | | Ikut tertutup |

Perbaikan yang ditawarkan npm (`npm audit fix --force`) adalah turun ke Prisma 6, perubahan mayor yang merusak.
Dipilih `overrides` di `package.json` (`"effect": "3.22.6"`, `"mysql2": "3.25.0"`): versi patch terdekat di
mayor yang sama. Sesudah ([`npm-audit-sesudah.txt`](bukti/modul-11/npm-audit-sesudah.txt)):
**`found 0 vulnerabilities`**. CLI tetap berjalan: `npx prisma generate` berhasil dan `npx prisma migrate
status` menjawab "Database schema is up to date!"; seluruh uji lulus (lihat §7).

## 5. Autentikasi dan Log (A07, A09)

### 5.1 Delapan percobaan masuk

Delapan `POST /api/auth/sign-in/email` berturut-turut untuk `andi.penerbit@tera.test` dengan kata sandi salah
([sebelum](bukti/modul-11/login-sebelum.txt), [sesudah](bukti/modul-11/login-sesudah.txt)). Celah di cabang lab
(`src/lib/auth.ts`): `rateLimit.enabled: false` dan batas per akun dilewati.

| Percobaan | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Sebelum (cabang lab) | 401 | 401 | 401 | 401 | 401 | 401 | 401 | 401 |
| Sesudah (`main`) | 401 | 401 | 401 | 401 | 401 | **429** | **429** | **429** |

Sesudah, percobaan ke-6 dijawab `429 Too many requests` dengan `X-Retry-After: 60`. Tera memakai dua lapis:

- **Per IP** (Better Auth, `customRules["/sign-in/email"]`): 5 permintaan per 60 detik. Inilah yang terlihat
  pada delapan percobaan di atas.
- **Per akun** (`src/lib/batas-masuk.ts`): 10 kegagalan per 15 menit untuk satu email, tidak bergantung pada
  IP yang dapat dipalsukan. Diuji otomatis di `tests/integrasi/auth.test.ts` ("10 kata sandi salah untuk satu
  akun → percobaan ke-11 ditolak 429").

Pesan 401 sama untuk email tidak terdaftar dan kata sandi salah, sehingga tidak membocorkan keberadaan akun.

### 5.2 Log kejadian keamanan

Contoh dari stdout server produksi `main` ([`log-contoh.txt`](bukti/modul-11/log-contoh.txt)):

```
{"waktu":"2026-12-22T08:54:59.051Z","peristiwa":"akses_ditolak","alasan":"tanpa_sesi","jalur":"/api/v1/kegiatan"}
{"waktu":"2026-12-22T08:56:00.415Z","peristiwa":"login_gagal","status":401}
{"waktu":"2026-12-22T09:01:16.786Z","peristiwa":"akses_ditolak","alasan":"peran","jalur":"/api/v1/kegiatan","pengguna":"da6b9534-c297-4cb2-b1ac-9e3870fada2a"}
```

Satu baris JSON per peristiwa (`src/lib/log.ts`) agar mudah disaring. **Sengaja tidak dicatat:** kata sandi,
token sesi dan cookie, email (identitas dicatat sebagai id pengguna; `login_gagal` bahkan tanpa id), isi body
permintaan, kunci, dan payload sertifikat. Email adalah data pribadi; kata sandi yang salah ketik sering kali
kata sandi sungguhan untuk layanan lain.

**Temuan:** percobaan ke-6 sampai ke-8 (429) tidak menghasilkan baris log, karena pembatas laju Better Auth
menjawab sebelum hook Tera berjalan. Serangan tebak kata sandi yang tertahan batas IP jadi tidak terlihat di log.
Dicatat sebagai risiko terbuka di §6.

## 6. Ringkasan Risiko

Tabel risiko lengkap ada di [`docs/keamanan.md` §3](../keamanan.md#3-pemetaan-owasp-top-102025) (sepuluh
kategori OWASP Top 10:2025, masing-masing dengan ancaman, kontrol, bukti, dan alasan) dan risiko residual di
[§6](../keamanan.md#6-keterbatasan-dan-risiko-residual). Diperbarui di modul ini: A02 (`script-src-attr`,
`cek-header.mjs`), A03 (`overrides`, audit 0 temuan), A05 (pencarian dan uji injeksi).

Risiko yang belum ditutup:

| Risiko | Kategori | Alasan belum ditutup / rencana |
|---|---|---|
| `script-src 'unsafe-inline'`: skrip inline yang tersuntik lewat celah lain tetap berjalan | A02, A05 | Nonce memaksa halaman dinamis; `script-src-attr 'none'` menutup bentuk paling umum. Ditinjau saat deploy |
| Penolakan 429 dari pembatas laju Better Auth tidak tercatat di log | A09 | Butuh hook pada pembatas laju atau pencatatan di reverse proxy |
| Batas per IP mempercayai `X-Forwarded-For`; tanpa reverse proxy tepercaya dapat diakali | A07 | Batas per akun tetap menahan tebak satu akun; atur proxy tepercaya saat deploy |
| Belum ada peringatan otomatis atas log | A09 | Aturan peringatan untuk `login_dikunci`, `akses_ditolak` beruntun, `galat_server` |
| `overrides` npm di luar versi yang dipatok Prisma | A03 | Dihapus begitu Prisma memakai versi patch; CLI diuji setiap kali `npm install` |

## 7. Catatan Pemanfaatan AI

| Alat | Perintah utama | Bagian yang digunakan | Cara memverifikasi |
|---|---|---|---|
| Claude Code (Claude Opus 5.5) | Permintaan pengguna (asli, bahasa Inggris): "Write it for all modul please, and draft the tugas pendahuluan" | Pencarian `?cari=` dan skema Zod, `tests/integrasi/kegiatan-idor.test.ts`, `tests/integrasi/sertifikat-cari.test.ts`, `scripts/cek-header.mjs`, direktif `script-src-attr 'none'`, `overrides` npm, kelima celah di cabang lab, skrip pengumpul bukti (di luar repositori), dan teks dokumen ini | `npm test` (seluruh uji lulus, termasuk 8 uji baru); `npx vitest run tests/integrasi/kegiatan-idor.test.ts tests/integrasi/sertifikat-cari.test.ts`; `node scripts/cek-header.mjs http://localhost:3000/` pada `npm run build && npm start`; `npm audit`; buka berkas di `bukti/modul-11/` dan cocokkan dengan tabel di atas. Celah lab dapat dibuat ulang dari diff di bagian 2–5 |
