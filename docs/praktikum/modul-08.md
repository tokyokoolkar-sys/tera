# Dokumen Teknis Modul 8 — REST API dengan Route Handlers

Nama/NIM   : [perlu diisi]
Repositori : https://github.com/tokyokoolkar-sys/tera

Ditulis 22 Desember 2026 untuk Tera. Dokumen ini menggantikan Dokumen Teknis Modul 8 sebelumnya untuk produk HedgeHound
(tanggal pengumpulan: [perlu diisi]), sebelum pergantian proyek. Stack: Next.js 16.5.3 (Route Handlers, App Router),
Zod 4.6.7, Prisma ORM 7.10.1, PostgreSQL 18.7.

REST API Tera sudah ada sejak milestone sebelumnya. Untuk modul ini ditambahkan dan diperiksa:

- **Paginasi kursor** pada tiga endpoint daftar, beserta validasi parameter kueri (commit `2b4f072`, uji tambahan
  `c6730ea`).
- **Daftar kebutuhan** [`docs/kebutuhan.md`](../kebutuhan.md) (KF-01..KF-06, KNF-01..KNF-05), yang dirujuk tabel endpoint.
- **Pencocokan respons nyata dengan OpenAPI.** Pencocokan ini menemukan satu perbedaan, lalu spesifikasinya diperbaiki
  (commit `c2725fe`).

Semua bukti diambil hari ini terhadap build produksi lokal (`next start`, port 3120) dengan basis data uji `tera_test` dan
akun sintetis. Bukti ada di [`bukti/modul-08/`](bukti/modul-08/). Id baris ditulis `<id>`, kecuali UUID sintetis
`3f6c1a2e-0000-4000-8000-000000000000` yang sengaja dipakai sebagai id yang tidak ada.

## 1. Daftar Endpoint

Semua endpoint ada di bawah `/api/v1`, ditambah dua endpoint operasional. Kolom "Uji manual" menandai operasi yang
dijalankan pada §5. Status diambil dari `docs/api/openapi.yaml`.

| Metode | Path | Kebutuhan | Fungsi | Status | Uji manual |
|---|---|---|---|---|---|
| `GET` | `/api/v1/kegiatan` | KF-01 | Daftar kegiatan milik penerbit yang masuk, per halaman | 200, 401, 403, 422 | ya |
| `POST` | `/api/v1/kegiatan` | KF-01 | Membuat kegiatan baru | 201, 400, 401, 403, 413, 415, 422 | ya |
| `GET` | `/api/v1/kegiatan/{id}` | KF-01 | Detail kegiatan milik penerbit | 200, 401, 403, 404 | ya |
| `PATCH` | `/api/v1/kegiatan/{id}` | KF-01 | Mengubah sebagian data kegiatan | 200, 400, 401, 403, 404, 413, 415, 422 | ya |
| `DELETE` | `/api/v1/kegiatan/{id}` | KF-01 | Menghapus kegiatan yang belum memiliki sertifikat | 204, 401, 403, 404, 409 | ya |
| `GET` | `/api/v1/kegiatan/{id}/sertifikat` | KF-02 | Sertifikat dalam satu kegiatan, per halaman | 200, 401, 403, 404, 422 | ya |
| `POST` | `/api/v1/kegiatan/{id}/sertifikat` | KF-02 | Menerbitkan sertifikat bertanda tangan Ed25519 | 201, 400, 401, 403, 404, 413, 415, 422 | ya |
| `GET` | `/api/v1/sertifikat` | KF-02, KF-04 | Sertifikat yang dapat dilihat pengguna, per halaman | 200, 401, 422 | ya |
| `GET` | `/api/v1/sertifikat/{id}` | KF-03, KF-04 | Detail sertifikat, termasuk email terdekripsi | 200, 401, 404 | — |
| `PATCH` | `/api/v1/sertifikat/{id}` | KF-03 | Mengoreksi nama penerima atau peran (ditandatangani ulang) | 200, 400, 401, 403, 404, 409, 413, 415, 422 | — |
| `DELETE` | `/api/v1/sertifikat/{id}` | KF-03 | Menghapus sertifikat yang salah terbit | 204, 401, 403, 404 | ya |
| `POST` | `/api/v1/sertifikat/{id}/cabut` | KF-03 | Mencabut sertifikat beserta alasannya | 200, 400, 401, 403, 404, 409, 413, 415, 422 | ya |
| `POST` | `/api/v1/sertifikat/{id}/notifikasi` | KF-02 | Mengirim ulang email pemberitahuan | 200, 401, 403, 404, 409, 502 | — |
| `GET` | `/api/v1/sertifikat/{id}/berkas` | KF-04 | Mengunduh berkas `.tera.json` (tanpa email) | 200, 401, 404 | — |
| `GET` | `/api/v1/verifikasi/{kode}` | KF-05 | Memeriksa sertifikat berdasarkan kode (publik) | 200, 400, 404 | ya |
| `POST` | `/api/v1/verifikasi` | KF-05 | Memeriksa isi berkas `.tera.json` (publik) | 200, 400, 403, 404, 413, 415 | — |
| `GET` | `/api/v1/kunci` | KF-06 | Registri kunci publik Ed25519 (publik) | 200 | ya |
| `POST` | `/api/v1/kunci/rotasi` | KF-06 | Rotasi kunci penanda tangan | 201, 401, 403 | — |
| `POST` | `/api/v1/kunci/{kid}/cabut` | KF-06 | Mencabut kunci karena dugaan kompromi | 200, 400, 401, 403, 404, 409, 413, 415, 422 | — |
| `GET` | `/api/health` | operasional | Status proses dan basis data | 200, 503 | — |
| `POST` | `/api/vitals` | operasional | Laporan satu metrik web-vital dari peramban | 204, 403, 413, 415, 422, 429 | — |

Autentikasi (`/api/auth/*`) dilayani Better Auth dan tidak termasuk API Tera.

## 2. Struktur Implementasi

```text
src/
├─ app/api/
│  ├─ health/route.ts                         GET
│  ├─ vitals/route.ts                         POST
│  └─ v1/
│     ├─ kegiatan/route.ts                    GET, POST
│     ├─ kegiatan/[id]/route.ts               GET, PATCH, DELETE
│     ├─ kegiatan/[id]/sertifikat/route.ts    GET, POST
│     ├─ sertifikat/route.ts                  GET
│     ├─ sertifikat/[id]/route.ts             GET, PATCH, DELETE
│     ├─ sertifikat/[id]/berkas/route.ts      GET
│     ├─ sertifikat/[id]/cabut/route.ts       POST
│     ├─ sertifikat/[id]/notifikasi/route.ts  POST
│     ├─ kunci/route.ts                       GET
│     ├─ kunci/rotasi/route.ts                POST
│     ├─ kunci/[kid]/cabut/route.ts           POST
│     ├─ verifikasi/route.ts                  POST
│     └─ verifikasi/[kode]/route.ts           GET
└─ lib/
   ├─ api/masalah.ts     JENIS_MASALAH, masalah(), json(), jsonHalaman()   (setara lib/api/problem.ts di modul)
   ├─ api/rute.ts        rute(): Origin, sesi, peran, pemetaan galat; bacaJson(), bacaKueri()
   ├─ api/dto.ts         bentuk respons: hanya field yang didaftarkan yang keluar
   ├─ validasi/*.ts      skema Zod
   └─ layanan/*.ts       aturan bisnis dan akses data; melempar GalatLayanan
```

Setiap handler dibungkus `rute(akses, fungsi)`. Pembungkus itu berjalan dengan urutan tetap:

1. Permintaan yang mengubah data dari Origin lain ditolak 403.
2. Sesi dibaca dari basis data; tanpa sesi yang sah, 401.
3. Peran yang salah dijawab 403.
4. Setiap galat dari layanan diubah menjadi Problem Details. Galat lain menjadi 500 umum, dan detailnya hanya masuk log
   server.

Handler sendiri tidak pernah menyusun respons galat.

**Skema Zod per sumber masukan**

| Masukan | Skema | Bila tidak sah |
|---|---|---|
| Body `POST`/`PATCH` kegiatan | `kegiatanBuatSchema`, `kegiatanUbahSchema` (`z.strictObject`, urutan tanggal diperiksa `refine`) | 422 |
| Body terbitkan, koreksi, cabut sertifikat | `sertifikatBuatSchema`, `sertifikatUbahSchema`, `sertifikatCabutSchema` | 422 |
| Body cabut kunci | `kunciCabutSchema` | 422 |
| Path `{id}` | `uuidSchema` lewat `pastikanId()` di layanan | 404 |
| Path `{kode}` | pemeriksaan format kode di `periksaKode()` | 400 |
| Kueri `batas`, `setelah` (baru) | `halamanSchema` di [`src/lib/validasi/halaman.ts`](../../src/lib/validasi/halaman.ts) | 422 |
| Kueri `cari` | `cariSertifikatSchema` (digabung dengan `halamanSchema` untuk `GET /sertifikat`) | 422 |

Body memakai `z.strictObject`. Field yang tidak dikenal, misalnya `penerbitId` yang disisipkan klien, ditolak 422; lihat
kasus 7 di §5. Kueri dibaca `bacaKueri()`, yang hanya mengambil kunci yang dikenal skema. Parameter lain, misalnya penanda
cache dari klien, diabaikan.

**Pemetaan 400/404/409/422**

| Status | `type` | Asal di kode | Kasus §5 |
|---|---|---|---|
| 400 | `permintaan-tidak-sah` | `bacaJson()`: body bukan JSON. Verifikasi: format kode atau berkas salah. | 5, 17 |
| 404 | `tidak-ditemukan` | `GalatLayanan("TIDAK_DITEMUKAN")`: id bukan UUID, tidak ada, atau milik akun lain. Galat Prisma P2025 juga dipetakan ke sini (Modul 6). | 10, 11, 16 |
| 409 | `konflik` | `GalatLayanan("KONFLIK")`: kegiatan masih memiliki sertifikat (juga P2003), sertifikat atau kunci sudah dicabut, rotasi bersamaan (P2002). | 13, 15 |
| 422 | `validasi` | `GalatMasukan("validasi")` dari Zod (body dan kueri). `GalatLayanan("VALIDASI")` untuk aturan yang perlu data tersimpan: urutan tanggal setelah digabung dengan data lama, kursor yang tidak dikenal, waktu bocor kunci di masa depan. | 7, 9, 18, 19 |

**Paginasi kursor (baru)**

`GET /kegiatan`, `GET /sertifikat`, dan `GET /kegiatan/{id}/sertifikat` menerima dua parameter:

- `?batas=` dari 1 sampai 100, bawaan 50.
- `?setelah=`, berisi id baris terakhir halaman sebelumnya.

Bentuk jawabannya `{ data, berikutnya }`. Bila masih ada halaman, halaman berikutnya juga diumumkan di header
`Link: <…>; rel="next"`, yang mempertahankan parameter lain seperti `cari`.

Urutan dibuat total dengan `id` sebagai pemecah seri: `[{ tanggalMulai: "desc" }, { id: "desc" }]`. Kursor yang tidak
termasuk daftar yang sama dijawab 422; itu mencakup kursor yang dihapus, milik akun lain, atau dari pencarian lain. Tanpa
pemeriksaan ini Prisma diam-diam mengembalikan halaman kosong, yang tampak seperti "data habis". Fungsi daftar untuk
dasbor (`daftarKegiatan`, `daftarSertifikat`) tidak berubah.

Uji: [`tests/integrasi/halaman.test.ts`](../../tests/integrasi/halaman.test.ts).

- **Sebelum implementasi** ([`halaman-sebelum.txt`](bukti/modul-08/halaman-sebelum.txt)): delapan uji pertama ditulis dulu
  dan gagal 8/8.
- **Sesudah implementasi** ([`halaman-sesudah.txt`](bukti/modul-08/halaman-sesudah.txt)): lulus 11/11.

Tiga uji ditambahkan kemudian:

1. Empat kegiatan bertanggal mulai sama.
2. Baris dihapus lalu ditambah di antara dua halaman.
3. Baris kursor sendiri dihapus.

Uji pertama gagal bila pemecah seri `id` dihapus dari urutan. Ini dicoba dengan mengubah kode lalu mengembalikannya: 1
gagal, 10 lulus.

## 3. Contoh Problem Details

Disalin apa adanya dari [`curl-i.txt`](bukti/modul-08/curl-i.txt), termasuk seluruh header.

Semua respons galat memakai `Content-Type: application/problem+json` dan anggota `type`, `title`, `status`, `detail`
(RFC 9457 §3.1). `type` menunjuk ke penjelasan di [`docs/api/masalah.md`](../api/masalah.md). Galat per field dibawa
sebagai anggota ekstensi `errors` (RFC 9457 §3.2).

`instance` hanya diisi untuk galat yang melekat pada satu sumber daya (404, 409). Anggota ini opsional menurut RFC 9457.

**400: body bukan JSON** (kasus 5)

```http
$ curl -i -X POST http://localhost:3120/api/v1/kegiatan -H "cookie: <sesi andi>" -H "Content-Type: application/json" --data-binary '{"nama": "Seminar'
HTTP/1.1 400 Bad Request
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
Cross-Origin-Opener-Policy: same-origin
Strict-Transport-Security: max-age=63072000; includeSubDomains
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
cache-control: no-store
content-type: application/problem+json
Date: Tue, 22 Dec 2026 13:57:03 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"type":"https://github.com/tokyokoolkar-sys/tera/blob/main/docs/api/masalah.md#permintaan-tidak-sah","title":"Permintaan tidak sah","status":400,"detail":"Body bukan JSON yang sah."}
```

Header keamanan (CSP sampai HSTS) sama pada semua respons. Untuk tiga contoh berikut hanya baris status, `cache-control`,
`content-type`, dan body yang ditampilkan; header lengkapnya ada di berkas bukti.

**404: kegiatan milik penerbit lain** (kasus 11; Bunga membuka kegiatan milik Andi)

```http
$ curl -i -X GET http://localhost:3120/api/v1/kegiatan/<id> -H "cookie: <sesi bunga>"
HTTP/1.1 404 Not Found
cache-control: no-store
content-type: application/problem+json

{"type":"https://github.com/tokyokoolkar-sys/tera/blob/main/docs/api/masalah.md#tidak-ditemukan","title":"Tidak ditemukan","status":404,"detail":"Kegiatan tidak ditemukan","instance":"/api/v1/kegiatan/<id>"}
```

Jawaban untuk UUID yang tidak ada (kasus 10) sama persis, kecuali `instance`. Jadi pemilik lain tidak dapat membedakan
"ada tetapi bukan milikmu" dari "tidak ada".

**409: menghapus kegiatan yang masih punya sertifikat** (kasus 13)

```http
$ curl -i -X DELETE http://localhost:3120/api/v1/kegiatan/<id> -H "cookie: <sesi andi>"
HTTP/1.1 409 Conflict
cache-control: no-store
content-type: application/problem+json

{"type":"https://github.com/tokyokoolkar-sys/tera/blob/main/docs/api/masalah.md#konflik","title":"Konflik dengan keadaan saat ini","status":409,"detail":"Kegiatan masih memiliki 1 sertifikat. Hapus atau pindahkan sertifikatnya terlebih dahulu.","instance":"/api/v1/kegiatan/<id>"}
```

**422: field wajib kosong dan field yang tidak dikenal** (kasus 7)

```http
$ curl -i -X POST http://localhost:3120/api/v1/kegiatan -H "cookie: <sesi andi>" -H "Content-Type: application/json" --data-binary '{"nama":"","penerbitId":"akun-lain"}'
HTTP/1.1 422 Unprocessable Entity
cache-control: no-store
content-type: application/problem+json

{"type":"https://github.com/tokyokoolkar-sys/tera/blob/main/docs/api/masalah.md#validasi","title":"Data tidak valid","status":422,"detail":"Periksa kembali data yang dikirim.","errors":[{"field":"nama","pesan":"Nama kegiatan minimal 5 karakter"},{"field":"kategori","pesan":"Kategori wajib dipilih"},{"field":"lokasi","pesan":"Lokasi wajib diisi"},{"field":"tanggalMulai","pesan":"Tanggal mulai wajib diisi"},{"field":"penerbitId","pesan":"Field ini tidak dikenal dan tidak boleh dikirim"}]}
```

Frasa alasan "Unprocessable Entity" dikirim Node.js apa adanya. RFC 9110 §15.5.21 menamai 422 "Unprocessable Content".
Klien membaca angka statusnya, bukan frasanya.

Galat kueri paginasi memakai bentuk yang sama, dengan `detail` "Periksa kembali parameter kueri." (kasus 18). Kasus 19 (kursor
tidak dikenal) membawa `errors: [{ "field": "setelah", … }]`.

## 4. Spesifikasi OpenAPI

Spesifikasi ada di [`docs/api/openapi.yaml`](../api/openapi.yaml) (OpenAPI 3.1.0). Yang berubah untuk modul ini:

- **Parameter:** `Batas` dan `Setelah`.
- **Header:** `LinkBerikutnya`.
- **Skema:** `DaftarKegiatan`, `DaftarSertifikatPenerbit`, dan `KursorBerikutnya`; `berikutnya` menjadi wajib di daftar.
- **Respons:** 422 pada ketiga operasi daftar.

**Hasil lint**

- **Redocly CLI** (`npx @redocly/cli lint`): [perlu diisi]. Perintah ini mengunduh paket dari npm, dan unduhan belum
  disetujui, jadi belum dijalankan.
- **openapi-spec-validator** memeriksa keabsahan dokumen terhadap skema OpenAPI 3.1. Hasilnya `docs/api/openapi.yaml: OK`,
  exit 0 ([`openapi-validator.txt`](bukti/modul-08/openapi-validator.txt)). Ini bukan keluaran Redocly.
- **Uji kontrak** [`tests/unit/openapi.test.ts`](../../tests/unit/openapi.test.ts) memastikan setiap Route Handler tercatat
  di spesifikasi dan sebaliknya. Uji ini lulus di `npm test` 239/239 ([`npm-test.txt`](bukti/modul-08/npm-test.txt)).

**Kecocokan respons nyata dengan spesifikasi**

Skrip uji manual ([`uji-manual.cjs`](bukti/modul-08/uji-manual.cjs)) memeriksa setiap respons dengan tiga cara:

1. **Status:** apakah status itu dideklarasikan untuk operasinya.
2. **Skema:** body dicocokkan dengan skema respons memakai Ajv 6.15. Ajv sudah terpasang sebagai dependensi ESLint, jadi
   tidak ada paket baru.
3. **Field lebih:** field di body yang tidak dideklarasikan dilaporkan.

Langkah 3 diperlukan karena skema respons di spesifikasi terbuka (tanpa `additionalProperties: false`). Skema itu tidak
dapat begitu saja ditutup: `SertifikatPenerbit` dan `SertifikatDetail` memperluas `Sertifikat` lewat `allOf`. Tanpa
langkah 3, field bocoran seperti `penerbitId` tetap lolos.

Ajv 6 memakai JSON Schema draft-07, sedangkan OpenAPI 3.1 memakai 2020-12. Spesifikasi diperiksa dengan `grep`: tidak ada
kata kunci khusus 2020-12, jadi hasilnya setara.

Kontrol negatif ([`kontrol-negatif.txt`](bukti/modul-08/kontrol-negatif.txt)) membuktikan pemeriksaan ini dapat gagal:

- **Ditolak:** field wajib dihapus, tipe salah, nilai di luar enum.
- **Dilaporkan sebagai field lebih:** `penerbitId` dan `kunciPrivat` yang disisipkan.
- **Tidak terdeteksi:** baris penerima yang membawa `notifikasi`. Daftar `GET /sertifikat` adalah `anyOf` dua bentuk,
  jadi baris itu cocok dengan cabang penerbit. Pemisahan peran itu dibuktikan oleh uji integrasi (lihat tabel di bawah).

| Perbedaan | Ditemukan oleh | Perbaikan |
|---|---|---|
| Daftar belum berhalaman; spesifikasi tanpa `batas`/`setelah` | Rancangan Modul 8 | Kode dan spesifikasi diubah bersama di `2b4f072` |
| Daftar sertifikat penerbit membawa `notifikasi` di setiap baris, sedangkan `DaftarSertifikat` mendeklarasikan item `Sertifikat` tanpa field itu. Operasi satu sertifikat sudah memakai `SertifikatPenerbit`; hanya daftarnya yang tertinggal. | Kasus 23 dan 26 terhadap spesifikasi `2b4f072` ([`uji-manual-spek-2b4f072.tsv`](bukti/modul-08/uji-manual-spek-2b4f072.tsv)) | `c2725fe`: skema `DaftarSertifikatPenerbit`; `GET /sertifikat` memakai `anyOf` kedua bentuk |
| Tidak ada uji bahwa penerima tidak menerima `notifikasi` | Kontrol negatif di atas | `c2725fe`: uji integrasi di `api.test.ts`. Uji ini gagal bila rute selalu memakai bentuk penerbit (dicoba dengan mutasi lalu dikembalikan). |

Terhadap spesifikasi yang sudah diperbaiki, 26 kasus memberi hasil berikut ([`uji-manual.tsv`](bukti/modul-08/uji-manual.tsv)):

- tidak ada status di luar spesifikasi;
- tidak ada body yang tidak cocok;
- tidak ada field lebih.

Cakupannya 12 dari 21 operasi. Sembilan operasi lain belum diperiksa body-nya terhadap skema, walau statusnya diuji di
`tests/integrasi`:

- detail, koreksi, notifikasi, dan berkas sertifikat;
- `POST /verifikasi`;
- rotasi dan cabut kunci;
- `/api/health` dan `/api/vitals`.

`PATCH /kegiatan/{id}` hanya diuji jalur 422-nya.

## 5. Uji Manual

26 kasus, **26/26 lulus (100%)**, terhadap build produksi lokal pada 22 Desember 2026. Kasus dijalankan dengan `curl -i`
sungguhan lewat skrip [`uji-manual.cjs`](bukti/modul-08/uji-manual.cjs), bukan diketik satu per satu. Keluaran lengkap
setiap kasus ada di [`curl-i.txt`](bukti/modul-08/curl-i.txt).

Cookie sesi akun sintetis dibaca dari `playwright/.auth` dan tidak dicetak. Data yang dibuat kasus 4 dan 12 dihapus lagi
oleh kasus 21 dan 22. Tangkapan layar Bruno atau Thunder Client tidak dibuat; `curl -i` dipakai sebagai gantinya.

| No | Skenario | Permintaan (akun) | Harapan | Aktual | Hasil | Body vs skema |
|---|---|---|---|---|---|---|
| 1 | Daftar kegiatan per halaman | `GET /api/v1/kegiatan?batas=1` (andi) | 200 | 200 | lulus | cocok |
| 2 | Daftar kegiatan tanpa sesi | `GET /api/v1/kegiatan` (tanpa sesi) | 401 | 401 | lulus | cocok |
| 3 | Penerima membuat kegiatan | `POST /api/v1/kegiatan` (citra) | 403 | 403 | lulus | cocok |
| 4 | Membuat kegiatan | `POST /api/v1/kegiatan` (andi) | 201 | 201 | lulus | cocok |
| 5 | Body bukan JSON | `POST /api/v1/kegiatan` (andi) | 400 | 400 | lulus | cocok |
| 6 | Jenis media bukan JSON | `POST /api/v1/kegiatan` (andi) | 415 | 415 | lulus | cocok |
| 7 | Field wajib kosong dan `penerbitId` disisipkan | `POST /api/v1/kegiatan` (andi) | 422 | 422 | lulus | cocok |
| 8 | Detail kegiatan milik sendiri | `GET /api/v1/kegiatan/<id>` (andi) | 200 | 200 | lulus | cocok |
| 9 | Tanggal selesai sebelum tanggal mulai | `PATCH /api/v1/kegiatan/<id>` (andi) | 422 | 422 | lulus | cocok |
| 10 | Kegiatan dengan UUID yang tidak ada | `GET /api/v1/kegiatan/3f6c1a2e-0000-4000-8000-000000000000` (andi) | 404 | 404 | lulus | cocok |
| 11 | Kegiatan milik penerbit lain (Bunga membuka milik Andi) | `GET /api/v1/kegiatan/<id>` (bunga) | 404 | 404 | lulus | cocok |
| 12 | Menerbitkan sertifikat | `POST /api/v1/kegiatan/<id>/sertifikat` (andi) | 201 | 201 | lulus | cocok |
| 13 | Menghapus kegiatan yang masih punya sertifikat | `DELETE /api/v1/kegiatan/<id>` (andi) | 409 | 409 | lulus | cocok |
| 14 | Mencabut sertifikat | `POST /api/v1/sertifikat/<id>/cabut` (andi) | 200 | 200 | lulus | cocok |
| 15 | Mencabut sertifikat yang sudah dicabut | `POST /api/v1/sertifikat/<id>/cabut` (andi) | 409 | 409 | lulus | cocok |
| 16 | Verifikasi kode yang tidak terdaftar | `GET /api/v1/verifikasi/TERA-AAAA-BBBB-CCCC-DDDD` (tanpa sesi) | 404 | 404 | lulus | cocok |
| 17 | Verifikasi dengan format kode salah | `GET /api/v1/verifikasi/bukan-kode` (tanpa sesi) | 400 | 400 | lulus | cocok |
| 18 | Batas halaman di atas maksimum | `GET /api/v1/kegiatan?batas=101` (andi) | 422 | 422 | lulus | cocok |
| 19 | Kursor halaman yang tidak dikenal | `GET /api/v1/kegiatan?setelah=3f6c1a2e-0000-4000-8000-000000000000` (andi) | 422 | 422 | lulus | cocok |
| 20 | Permintaan dari situs lain walau sesi sah (CSRF) | `POST /api/v1/kegiatan` dengan `Origin` lain (andi) | 403 | 403 | lulus | cocok |
| 21 | Menghapus sertifikat | `DELETE /api/v1/sertifikat/<id>` (andi) | 204 | 204 | lulus | tanpa body |
| 22 | Menghapus kegiatan yang sudah kosong | `DELETE /api/v1/kegiatan/<id>` (andi) | 204 | 204 | lulus | tanpa body |
| 23 | Daftar sertifikat penerbit per halaman | `GET /api/v1/sertifikat?batas=2` (andi) | 200 | 200 | lulus | cocok |
| 24 | Daftar sertifikat penerima | `GET /api/v1/sertifikat` (citra) | 200 | 200 | lulus | cocok |
| 25 | Registri kunci publik tanpa sesi | `GET /api/v1/kunci` (tanpa sesi) | 200 | 200 | lulus | cocok |
| 26 | Sertifikat satu kegiatan per halaman | `GET /api/v1/kegiatan/<id>/sertifikat?batas=2` (andi) | 200 | 200 | lulus | cocok |

Untuk kasus 24, "cocok" hanya berarti body sah terhadap salah satu cabang `anyOf`. Bahwa penerima tidak menerima
`notifikasi` dibuktikan uji integrasi di §4, bukan kasus ini.

Pemeriksaan pendukung:

- `npm run lint` dan `npx tsc --noEmit`: exit 0 ([`lint-tsc.txt`](bukti/modul-08/lint-tsc.txt)).
- `npm test`: 20 berkas, 239/239 ([`npm-test.txt`](bukti/modul-08/npm-test.txt)).
- E2E Playwright: 21/21 ([`e2e.txt`](bukti/modul-08/e2e.txt)).

## 6. Alasan Desain

**400 atau 422**

- **400** dipakai bila server tidak dapat membaca permintaan sebagai pesan yang sah. Body yang bukan JSON adalah "malformed
  request syntax" (RFC 9110 §15.5.1).
- **422** dipakai bila JSON terbaca dan jenis medianya benar, tetapi isinya melanggar aturan. Menurut RFC 9110 §15.5.21,
  pada kondisi itu "the syntax of the request content is correct". Klien mendapat `errors` per field untuk diperbaiki.
- **Parameter kueri** (`batas=abc`, `batas=101`) diperlakukan seperti isi: permintaannya terbaca, nilainya yang salah.
  Karena itu 422 dengan field, bukan 400.

Dua masukan sengaja diperlakukan lain:

- **Kode verifikasi yang formatnya salah dijawab 400, bukan 404.** Kode diketik manusia dari sertifikat kertas. Pemeriksa perlu
  tahu bedanya "salah ketik format" dari "kode tidak terdaftar".
- **Id path yang bukan UUID dijawab 404, bukan 400 atau 422.** Bagi klien, id adalah pengenal buram. Menjawab 404 seperti
  id yang tidak ada membuat probe (misalnya injeksi SQL di path) tidak mendapat sinyal apa pun, dan tidak pernah
  menghasilkan 500.

**409 pada DELETE**

`DELETE /kegiatan/{id}` untuk kegiatan yang masih memiliki sertifikat dijawab 409. Permintaannya tidak salah: tidak ada
body, dan id-nya sah. Yang menghalangi adalah keadaan sumber daya saat ini, "conflict with the current state of the target
resource" (RFC 9110 §15.5.10).

Konflik itu dapat diselesaikan klien: hapus atau pindahkan sertifikatnya, lalu ulangi permintaan. Karena itu `detail`
menyebut langkahnya. 422 tidak cocok karena tidak ada isi permintaan yang dapat diperbaiki.

Aturan ini juga dijaga basis data (`ON DELETE RESTRICT`, Modul 6). Bila sertifikat diterbitkan di antara pemeriksaan dan
penghapusan, galat P2003 tetap menjadi 409, bukan 500.

**Kursor, batas 100, dan bawaan 50**

*Kursor daripada `offset`.* Dengan `offset`, baris yang dihapus atau ditambah di depan posisi klien menggeser halaman.
Uji kedua di atas memperlihatkan akibatnya:

- sesudah penghapusan, `OFFSET 2` akan melewatkan Kegiatan 3;
- sesudah penambahan, `OFFSET 2` akan mengulang Kegiatan 4;
- kursor tetap memberi baris sesudah kursor.

Kursor juga tidak memaksa basis data membaca lalu membuang baris sebanyak `offset`.

Kursor punya harga. Bila baris kursor itu sendiri dihapus, klien mendapat 422 dan mulai lagi dari halaman pertama.
Pilihan ini dibuat daripada menebak posisi.

*Angka batas.* Ukuran dan waktu respons `GET /sertifikat` sebagai penerbit diukur dengan 100 sertifikat sintetis
([`ukur-batas.txt`](bukti/modul-08/ukur-batas.txt); median 7 kali, localhost):

| `batas` | Baris | Byte tanpa kompresi | Byte gzip | Waktu (ms) |
|---|---|---|---|---|
| 10 | 10 | 6 052 | 1 319 | 5,7 |
| 50 | 50 | 30 012 | 5 050 | 6,4 |
| 100 | 100 | 59 962 | 9 726 | 6,8 |

Di localhost waktunya hampir tidak berubah, jadi angka 100 tidak diturunkan dari pengukuran waktu. Ini keputusan
rancangan: batas atas membuat respons terburuk terukur, sekitar 60 KB sebelum kompresi.

Sebelum modul ini, satu permintaan mengembalikan semua baris. Penerbit dengan 10.000 sertifikat akan menerima sekitar
6 MB per permintaan. Angka ini ekstrapolasi dari sekitar 600 byte per baris, bukan diukur.

Bawaan 50 adalah setengah batas atas: cukup untuk satu layar daftar, dan tetap sekitar 30 KB.

Klien yang butuh lebih banyak baris mengikuti `Link rel="next"`. Header itu boleh memakai URI relatif, yang di-resolve
menurut RFC 3986 (RFC 8288 §3.1). Karena itu Tera mengirim jalur relatif, sehingga respons tidak bergantung pada nama host.

## 7. Kendala

1. **Bawaan 50 mengubah perilaku API v1.** Sebelum `2b4f072`, daftar mengembalikan semua baris. Klien yang hanya membaca
   `data` kini diam-diam hanya melihat 50 baris pertama.

   Di repositori tidak ada konsumen yang bergantung pada daftar lengkap:
   - dasbor memanggil lapisan layanan langsung, dan fungsinya tidak berubah;
   - E2E `akses.spec.ts` mencari satu kegiatan seed di antara kurang dari 50 baris.

   API belum dipakai klien luar karena aplikasi belum di-deploy, jadi perubahan ini tetap di `/api/v1`, bukan `/api/v2`.
   Dicatat di `CHANGELOG.md`.
2. **CI gagal pada `465082d` (Dokumen Teknis Modul 6).** Skrip pengambil bukti `tangkap-form.cjs` ikut di-lint dan memakai
   `require()`. Perbaikannya di `f64558f`: folder `docs/praktikum/bukti/**` dikecualikan dari ESLint karena berisi rekaman
   run, bukan kode produk. Sejak itu `npm run lint` untuk seluruh repositori dijalankan sebelum setiap push.
3. **Mengambil hasil "sebelum" untuk uji paginasi.** Tujuh berkas sumber disimpan dengan `git stash push -- <berkas>`,
   uji dijalankan (8 gagal), lalu dikembalikan.

   `git stash pop --index` gagal karena berkas baru yang sudah di-stage bentrok dengan isi stash. Berkas dikembalikan
   dari isi stash dengan `git checkout stash@{0} -- <berkas>`. Sesudah itu dipastikan tidak ada selisih terhadap stash,
   baru stash dihapus.
4. **Skema respons yang terbuka.** Pencocokan Ajv awalnya lulus semua. Kontrol negatif memperlihatkan field tambahan
   tidak akan pernah tertangkap, jadi pemeriksaan field lebih ditambahkan. Pemeriksaan itulah yang menemukan perbedaan
   `notifikasi` di §4.
5. **Kesalahan pada bukti, tertangkap saat ditinjau sebelum commit.**
   - Label kasus 11 terbalik (tertulis "Andi membuka milik Bunga"; permintaannya justru memakai sesi Bunga).
   - Salinan fungsi pemeriksa di `kontrol-negatif.cjs` tertinggal dari versi yang menangani `anyOf`.
   - Penyamar bukti memberi sidik jari kunci label `<indeks-email>`.

   Ketiganya diperbaiki dan semua kasus dijalankan ulang.
6. **Skrip pengukuran.** Percobaan pertama gagal dua kali:
   - Nama penerima berangka ditolak 422 oleh validasi nama. Nama diganti huruf saja.
   - `curl` Windows tidak mengenal `/dev/null`; diganti `NUL`.

   Pada kegagalan pertama, pesan galat Node mencetak argumen perintah ke konsol, termasuk cookie sesi akun sintetis
   `tera_test`. Cookie itu tidak masuk ke berkas bukti, dan sesinya terhapus pada run uji berikutnya. Skrip sekarang
   melempar galat tanpa argumen perintah.
7. **Redocly CLI belum dijalankan**, karena perlu mengunduh paket (lihat §4).

## 8. Catatan Pemanfaatan AI

| Alat | Perintah utama | Bagian yang digunakan | Cara memverifikasi |
|---|---|---|---|
| Claude Code (Claude Opus 5.5) | Permintaan pengguna (asli, bahasa Inggris): "Write it for all modul please, and draft the tugas pendahuluan" | Paginasi (`validasi/halaman.ts`, `layanan/halaman.ts`, `bacaKueri`, `jsonHalaman`, tiga rute), `docs/kebutuhan.md`, perubahan OpenAPI, `halaman.test.ts`, uji penerima di `api.test.ts`, skrip `uji-manual.cjs`, `kontrol-negatif.cjs`, `ukur-batas.cjs`, teks dokumen ini. Endpoint lain, Problem Details, dan skema Zod dibuat pada milestone sebelumnya (lihat `AI_LOG.md`). | Uji paginasi ditulis lebih dulu dan gagal 8/8 pada kode lama. Dua uji diperiksa dengan mutasi kode (pemecah seri dihapus; rute selalu memakai bentuk penerbit): keduanya gagal, lalu kode dikembalikan. Pemeriksa skema diberi kontrol negatif sebelum hasilnya dipercaya. Nomor bagian RFC dibaca dari teks RFC di rfc-editor.org. Tinjauan kedua (model lain) menemukan tiga kesalahan bukti (§7 butir 5) dan beberapa klaim yang melampaui bukti sebelum commit; semuanya diperbaiki. Setiap keluaran di dokumen ini disalin dari berkas bukti hasil run hari ini, setelah penyamaran. |
