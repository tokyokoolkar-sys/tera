# Dokumen Teknis Modul 14 — Pengukuran dan Optimasi Performa

Nama/NIM     : [perlu diisi]
Repositori   : https://github.com/tokyokoolkar-sys/tera
URL produksi : [perlu diisi setelah deploy] (belum ada; lihat Modul 13 §5)

Dikerjakan 22 Desember 2026. Semua angka di bawah berasal dari build produksi lokal (`next start`) dengan
10.007 sertifikat sintetis. Bukti mentah di [`bukti/modul-14/`](bukti/modul-14/). Kolom produksi belum dapat
diisi karena aplikasi belum di-deploy.

Padanan istilah: halaman "katalog" di modul = **dasbor penerbit** (`/dasbor`), yaitu daftar kegiatan dan
sertifikat terbaru. Tera tidak punya katalog produk.

## 1. Kondisi Uji

Lengkapnya di [`perf/kondisi-uji.md`](perf/kondisi-uji.md). Ringkasnya:

| Unsur | Nilai |
|---|---|
| Alat | Lighthouse 13.9.1, Chrome 159 headless, kategori Performance |
| Mode | navigation, seluler, throttling simulasi (RTT 150 ms, 1,6 Mbps, CPU 4×) |
| Build | `npm run build` + `next start`, basis data `tera_perf` (tidak pernah `npm run dev`) |
| URL | `/`, `/verifikasi/{kode}`, `/dasbor` (penerbit Andi), `/dasbor/kegiatan/<id>`, `/dasbor` (penerima Citra) |
| Commit | sebelum `2c19760`; sesudah `5fb67b7` (kode aplikasi sama dengan `99eec26`) |
| Data | 10.007 sertifikat, 203 kegiatan, 12 pengguna; Andi 42 kegiatan dan 2.005 sertifikat |
| Perangkat | i5-14600KF, 31,8 GB, Windows 11; beban CPU saat mulai mengukur 65 % (sebelum) dan 40 % (sesudah) |
| Ulangan | Lighthouse 5× per halaman (median dan rentang); waktu server 50 permintaan × 3 putaran |

## 2. Pengukuran Awal

Median lima ulangan pada `2c19760`, dengan rentang (min–maks). LCP dan TBT dari simulasi Lighthouse; "LCP
observasi" adalah jejak yang sama tanpa throttling.

| Halaman | Skor | LCP | TBT | CLS | LCP observasi | Produksi |
|---|---:|---:|---:|---:|---:|---|
| `/` | 100 | 763 ms (756–766) | 10 ms (8–18) | 0,0003 | 186 ms (182–203) | [perlu diisi setelah deploy] |
| `/verifikasi/{kode}` | 100 | 761 ms (634–762) | 10 ms (9–10) | 0,0003 | 154 ms (145–202) | [perlu diisi setelah deploy] |
| `/dasbor` penerbit | 100 | 766 ms (648–768) | 10 ms (9–23) | 0,0039 | 167 ms (162–239) | [perlu diisi setelah deploy] |
| `/dasbor/kegiatan/<id>` | 100 | 918 ms (917–921) | 11 ms (10–23) | 0,0039 | 174 ms (167–179) | [perlu diisi setelah deploy] |
| `/dasbor` penerima | 100 | 767 ms (765–767) | 10 ms (10–10) | 0,0040 | 159 ms (153–167) | [perlu diisi setelah deploy] |

Skor sudah 100 di semua halaman, jadi skor dan LCP simulasi tidak dapat menunjukkan perbaikan apa pun. Karena itu
temuan diambil dari sumber yang lebih peka: rincian permintaan jaringan di laporan, waktu server, jumlah kueri,
rencana kueri, dan analisis bundel.

**Elemen LCP, CLS, dan INP terburuk** (dari audit `lcp-breakdown-insight` dan `layout-shifts` di laporan JSON):

| Halaman | Elemen LCP | Sumber CLS |
|---|---|---|
| `/` | `<h1>` "Sertifikat yang dapat dibuktikan, bukan sekadar dipercaya." (teks, Fraunces) | area akun di `header` (0,0003) |
| `/verifikasi/{kode}` | `<h1 id="judul-hasil">` "Sertifikat ini asli dan masih berlaku." | area akun di `header` (0,0003) |
| `/dasbor` | `<p>` deskripsi di kepala halaman | area akun di `header` (0,0039) |
| `/dasbor/kegiatan/<id>` | `<h1>` nama kegiatan | area akun di `header` (0,0039) |

Semua elemen LCP berupa teks; tidak ada gambar di aplikasi. Satu-satunya sumber CLS adalah area akun di kepala
situs, yang berubah dari kosong menjadi "Masuk" atau "Keluar (Nama)" setelah status sesi dibaca di klien.

INP tidak dapat diukur Lighthouse mode navigasi (tidak ada interaksi). Nilai INP lokal dari pelapor web-vital ada
di §6.1.

Tangkapan layar trace panel Performance: [perlu diisi: DevTools → Performance → rekam muat ulang `/dasbor` sebagai
Andi di build produksi lokal, tampilkan jalur Timings (FCP/LCP) dan Layout Shifts; satu tangkapan sebelum dan satu
sesudah].

## 3. Optimasi yang Diterapkan

| No | Temuan | Metrik sasaran | Perubahan | Berkas | Commit | Hasil |
|---:|---|---|---|---|---|---|
| 1 | `/verifikasi/{kode}` membaca kunci publik dua kali per render (`generateMetadata` dan halaman) | jumlah kueri, waktu server | `cariKunci` dibungkus React `cache()` | `src/lib/data/sumber-verifikasi.ts` | `1af539d` | kueri 3 → 2; waktu server tidak berubah terukur (§5.2) |
| 2 | Dasbor penerbit membaca **semua** sertifikat (2.005 baris untuk Andi) untuk menampilkan 10 | waktu server `/dasbor`, buffer basis data | `sertifikatTerbaru(aktor, 10)` dengan `take` | `src/lib/layanan/sertifikat.ts`, `src/app/dasbor/page.tsx`, `tests/integrasi/dasbor.test.ts` | `99eaf8f` | lihat no. 4 |
| 3 | Ringkasan memanggil dua `count` (TERBIT, DICABUT) | jumlah kueri | satu `groupBy({ by: ["status"] })` | `src/lib/layanan/kegiatan.ts` | `6afc27a` | kueri `/dasbor` 10 → 9 |
| 4 | Setelah `LIMIT`, PostgreSQL tetap membaca dan mengurutkan 2.005 baris (top-N heapsort) | `EXPLAIN ANALYZE`, waktu server `/dasbor` | kolom `penerbitId` di `sertifikat` + indeks `(penerbitId, diterbitkanPada DESC)` | `prisma/schema.prisma`, migrasi `20261222113744_…`, `sertifikat.ts` | `f118751` | 0,84 → 0,18 ms; buffer 448 → 18; total p50 `/dasbor` 22 → 10 ms |
| 5 | HTML dasbor baru terkirim setelah semua kueri selesai | waktu header (TTFB), LCP | `<Suspense>` di dalam halaman, **setelah** `wajibMasuk()`; kerangka pengganti berukuran tetap | `src/app/dasbor/page.tsx` | `356d888` | header p50 `/dasbor` 8,9–9,1 → 4,7–5,8 ms, penerima 8,0–9,8 → 4,3–4,8 ms; LCP observasi tidak berubah; LCP simulasi `/dasbor` naik (§5.3) |
| 6 | Keempat berkas font (134,7 KiB) di-*preload* di setiap halaman; wajah italic (45,4 KiB) hanya dipakai satu kata di beranda | byte font, byte total | `next/font`: wajah italic dipisah dengan `preload: false` (percobaan pertama `11d51ab` ditolak, §5.3) | `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css` | `11d51ab`, `5fb67b7` | font 134,7 → 89,3 KiB di semua halaman selain beranda |
| 7 | Klien Better Auth (33,0 KiB, ±15 KiB gzip) ada di JS awal setiap halaman, termasuk halaman publik | byte JS, TBT/TTI | baca sesi lewat `fetch` kecil; klien dimuat dengan `import()` saat tombol Keluar diklik | `src/lib/sesi-klien.ts`, `src/components/area-akun.tsx`, `src/components/kirim-ulang-verifikasi.tsx`, `tests/e2e/kepala-situs.spec.ts` | `9be8a26` | JS −12,8 KiB di setiap halaman; TTI simulasi turun 180–334 ms di empat halaman selain beranda |
| 8 | Tidak ada data lapangan (INP, LCP pengguna nyata) | — (pemantauan) | `useReportWebVitals` → `POST /api/vitals` → satu baris log | `src/components/lapor-vitals.tsx`, `src/app/api/vitals/route.ts`, `src/lib/vitals.ts` | `2185ec7`, perbaikan `ac11009` | §6.1 |

**Yang tidak diterapkan:**

- **next/image:** Tera tidak memuat satu pun gambar raster (`<img>` dan `next/image` tidak ada di `src/`). Elemen
  LCP semuanya teks (§2). Tidak ada yang dapat dioptimasi `next/image` tanpa menambah gambar yang tidak diperlukan.
- **Perbaikan N+1:** diperiksa, tidak ditemukan (§4.1).
- **Paginasi kursor** (rencana Tugas Pendahuluan): dasbor hanya menampilkan 10 sertifikat terbaru, jadi `LIMIT 10`
  cukup. API `/api/v1/sertifikat` tetap tanpa paginasi; daftar penerima Citra (42 baris) dan daftar per kegiatan
  (50 baris) diukur dan tidak menjadi masalah pada data ini.

  *Pembaruan sesudah pengukuran ini:* sejak commit `2b4f072` (Modul 8), ketiga daftar API dipaginasi dengan kursor
  (`?batas=` 1–100, bawaan 50). Alasannya batas ukuran respons API, bukan performa yang diukur di sini; angka di
  dokumen ini tidak diukur ulang. Daftar penerima di dasbor dan daftar di halaman kegiatan tetap tanpa batas. Lihat
  [`modul-08.md` §6](modul-08.md).

**Ukuran JS halaman katalog (`/dasbor`).** Dari `next analyze` (ukuran modul setelah minifikasi, dan perkiraan gzip
analyzer) dan dari Lighthouse (byte yang benar-benar ditransfer):

| | Sebelum | Sesudah |
|---|---:|---:|
| JS ditransfer (Lighthouse, median) | 165,4 KiB | 152,6 KiB |
| Chunk awal (`next analyze`) | 601,7 KiB (±227,9 KiB gzip) | 569,4 KiB (±213,3 KiB gzip) |
| Chunk asinkron (dimuat lewat `import()`) | 0 | 33,0 KiB (±15,0 KiB gzip), isinya better-auth, @better-fetch/fetch, @better-auth/core, better-call, nanostores |

Tiga modul klien terbesar, sama sebelum dan sesudah:

| Modul | Ukuran | ±gzip |
|---|---:|---:|
| `next/dist/compiled/react-dom/cjs/react-dom-client.production.js` | 199,5 KiB | 62,9 KiB |
| `next/dist/build/polyfills/polyfill-nomodule.js` | 110,0 KiB | 38,5 KiB |
| `next/dist/compiled/react-server-dom-turbopack/…-client.browser.production.js` | 23,5 KiB | 7,6 KiB |

Ketiganya bagian dari Next.js dan React, bukan kode proyek. `polyfill-nomodule.js` dimuat dengan atribut
`nomodule`, jadi peramban modern tidak mengunduhnya. Itu sebabnya angka analyzer jauh di atas angka Lighthouse. Modul
terbesar yang dipindahkan oleh optimasi no. 7 adalah `@better-fetch/fetch` (11,4 KiB).

**Uji untuk perubahan ini** (merah sebelum perubahan, hijau sesudahnya):

- `tests/integrasi/dasbor.test.ts`: 10 terbaru sama dengan 10 teratas daftar lengkap, hanya milik penerbit itu;
  ringkasan per status; `penerbitId` yang dimanipulasi tidak membuat sertifikat terlihat oleh penerbit mana pun.
  Merah sebelum `99eaf8f`: [`uji-dasbor-merah.txt`](bukti/modul-14/uji-dasbor-merah.txt).
- `tests/e2e/kepala-situs.spec.ts`: halaman publik tidak mengunduh skrip berisi `better-auth`; klik Keluar mengunduh
  chunk itu dan benar-benar mengakhiri sesi. Merah sebelum `9be8a26`:
  [`e2e-kepala-merah.txt`](bukti/modul-14/e2e-kepala-merah.txt).
- `tests/e2e/vitals.spec.ts`: laporan web-vital dari muatan penuh dan navigasi klien semuanya diterima (204).
  Merah dengan enum lama dari `2185ec7`: [`e2e-vitals-merah.txt`](bukti/modul-14/e2e-vitals-merah.txt) (§6.1).
- Streaming tidak mengubah status: `/dasbor` dengan cookie sesi palsu tetap **307** ke `/masuk?kembali=%2Fdasbor`,
  sebelum dan sesudah ([`status-sebelum-streaming.txt`](bukti/modul-14/status-sebelum-streaming.txt),
  [`status-sesudah-streaming.txt`](bukti/modul-14/status-sesudah-streaming.txt)). Pemeriksaan sesi tetap di luar
  batas `<Suspense>`, karena setelah potongan HTML pertama terkirim status 200 tidak dapat diubah lagi.

## 4. Basis Data

### 4.1 Jumlah kueri dan N+1

Baris `prisma:query` per muat halaman (server pengembangan dengan `TERA_LOG_PRISMA=1`, permintaan kedua setelah
kompilasi). Diukur di dua basis data: `tera` (7 sertifikat) dan `tera_perf` (10.007 sertifikat).

| Halaman | Sebelum | Sesudah | Keterangan |
|---|---:|---:|---|
| `/` | 0 | 0 | |
| `/verifikasi/{kode}` | 3 | 2 | kunci publik dibaca sekali (no. 1) |
| `/dasbor` penerbit | 10 | 9 | dua `count` menjadi satu `groupBy` (no. 3) |
| `/dasbor/kegiatan/<id>` | 6 | 6 | |
| `/dasbor` penerima | 5 | 5 | |

**Tidak ada N+1.** Jumlah kueri sama persis di basis data 7 baris dan 10.007 baris. Prisma memuat relasi
(`kegiatan`, `penerbit`) sebagai satu kueri `IN (...)` per relasi, bukan satu kueri per baris. Contoh di log
sesudah: `kegiatan` diambil dengan `WHERE id IN ($1,…,$10)` untuk 10 sertifikat. Masalah sebenarnya bukan jumlah
kueri, melainkan banyaknya baris yang dibaca satu kueri (no. 2 dan 4).

Log: [`kueri-sebelum-tera.json`](bukti/modul-14/kueri-sebelum-tera.json),
[`kueri-sebelum-perf.json`](bukti/modul-14/kueri-sebelum-perf.json),
[`kueri-sesudah-db-perf.json`](bukti/modul-14/kueri-sesudah-db-perf.json),
[`kueri-sesudah.json`](bukti/modul-14/kueri-sesudah.json).

### 4.2 Indeks dan `EXPLAIN ANALYZE`

Indeks yang ditambahkan (migrasi `20261222113744_sertifikat_penerbit_terbaru`):

```sql
ALTER TABLE "sertifikat" ADD COLUMN "penerbitId" TEXT;
UPDATE "sertifikat" s SET "penerbitId" = k."penerbitId" FROM "kegiatan" k WHERE k."id" = s."kegiatanId";
ALTER TABLE "sertifikat" ALTER COLUMN "penerbitId" SET NOT NULL;
CREATE INDEX "sertifikat_penerbitId_diterbitkanPada_idx" ON "sertifikat"("penerbitId", "diterbitkanPada" DESC);
ALTER TABLE "sertifikat" ADD CONSTRAINT "sertifikat_penerbitId_fkey" FOREIGN KEY ("penerbitId")
  REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
```

Migrasi yang dibuat `prisma migrate dev --create-only` langsung menambah kolom `NOT NULL` dan akan gagal di tabel
yang sudah berisi. Karena itu diedit tangan: tambah kolom, isi dari `kegiatan`, baru kemudian `NOT NULL`.

**Sebelum** (kueri lama, Andi 2.005 sertifikat): seluruh sertifikat milik 42 kegiatan dibaca lalu diurutkan.

```
Sort (actual time=0.717..0.764 rows=2005.00 loops=1)
  Sort Key: s."diterbitkanPada" DESC
  Sort Method: quicksort  Memory: 252kB
  Buffers: shared hit=348
  ->  Nested Loop (actual time=0.009..0.424 rows=2005.00 loops=1)
        ->  Seq Scan on kegiatan j0 (... rows=42.00 loops=1)
        ->  Index Scan using "sertifikat_kegiatanId_idx" on sertifikat s (... rows=47.74 loops=42)
Execution Time: 0.838 ms
```

**Sesudah** (SQL persis seperti yang dikirim Prisma setelah `f118751`, salinan dari log): 10 baris dibaca langsung
dari indeks dalam urutan yang benar, tanpa `Sort`.

```
Limit (actual time=0.061..0.087 rows=10.00 loops=1)
  Buffers: shared hit=18
  ->  Nested Loop (actual time=0.060..0.086 rows=10.00 loops=1)
        ->  Index Scan using "sertifikat_penerbitId_diterbitkanPada_idx" on sertifikat (... rows=10.00 loops=1)
              Index Cond: ("penerbitId" = '<id>'::text)
        ->  Memoize (... Hits: 9  Misses: 1 ...)
              ->  Index Scan using kegiatan_pkey on kegiatan j0 (... rows=1.00 loops=1)
Execution Time: 0.178 ms
```

Tiga kali dijalankan: 0,143–0,178 ms, 18 buffer. Kueri `groupBy` ringkasan: 0,78–0,82 ms.

**Alternatif yang dicoba dan ditolak** (semua dengan `LIMIT 10`, data sama):

| Indeks | Waktu | Mengapa ditolak |
|---|---:|---|
| tanpa indeks baru (hanya `LIMIT`) | 0,60 ms | masih membaca 2.005 baris (top-N heapsort) |
| `(diterbitkanPada)` satu kolom | 2,19 ms | memindai 8.010 baris dari semua penerbit sampai mendapat 10 milik Andi |
| `(kegiatanId, diterbitkanPada DESC)` | 1,75 ms | perencana beralih ke *seq scan* + *hash join*; penerbit punya banyak kegiatan |
| `(emailIndeks, diterbitkanPada DESC)` (daftar penerima) | tidak berubah | 42 baris; perencana tetap memakai indeks `emailIndeks` yang ada |
| **`(penerbitId, diterbitkanPada DESC)`** | **0,18 ms** | dipilih |

**Uji skala** (di dalam transaksi yang di-ROLLBACK, satu penerbit dengan 100.250 sertifikat): kueri lama 26,6 ms
dan 12.032 buffer; dengan indeks `penerbitId` 0,057 ms. Pada 2.005 baris perbedaannya kurang dari 1 ms, tetapi kueri
lama tumbuh linear terhadap jumlah sertifikat penerbit, sedangkan kueri baru tidak.

Keluaran lengkap: [`explain-sebelum.txt`](bukti/modul-14/explain-sebelum.txt),
[`explain-indeks.txt`](bukti/modul-14/explain-indeks.txt), [`explain-skala.txt`](bukti/modul-14/explain-skala.txt),
[`explain-sesudah-1.txt`](bukti/modul-14/explain-sesudah-1.txt) s.d. `-3`.

**Biaya indeks.** Setiap `INSERT` sertifikat kini memperbarui satu indeks lagi, dan `penerbitId` adalah salinan
data dari `kegiatan`. Salinan ini hanya **mempersempit** akses: `filterAkses` untuk penerbit mensyaratkan
`penerbitId` **dan** `kegiatan.penerbitId` sama dengan penerbit yang masuk, sehingga salinan yang salah membuat
sertifikat tidak terlihat, bukan terlihat oleh penerbit lain. Ini diuji di `tests/integrasi/dasbor.test.ts`.

### 4.3 Keputusan Cache Components

**Tidak diaktifkan pada commit yang diukur** (`cacheComponents` tidak diatur di `next.config.ts` sampai `2185ec7`). Alasannya, dari halaman ke halaman:

| Halaman | Sifat data | Mengapa tidak di-cache |
|---|---|---|
| `/` | statis, tanpa data | Sudah dirender saat build (prerender); Cache Components tidak menambah apa pun |
| `/verifikasi/{kode}` | status sertifikat dan kunci dari basis data | Hasil verifikasi harus berubah **saat itu juga** ketika sertifikat atau kunci dicabut. Cache dengan `cacheLife` berarti ada jendela waktu ketika sertifikat yang sudah dicabut masih tampil "asli dan masih berlaku" — itu kegagalan keamanan, bukan sekadar data basi. Waktu server halaman ini sudah sekitar 5 ms |
| `/dasbor` dan turunannya | per pengguna, dari cookie sesi | Tidak dapat dibagi antar-pengguna. Bagian yang bisa statis (kepala halaman) sudah dikirim lebih dulu lewat streaming (§3) |

Mengaktifkan `cacheComponents: true` juga mengubah model render seluruh aplikasi: setiap akses data yang tidak
di-cache harus berada di dalam `<Suspense>`, dan pemeriksaan sesi di dalam layout atau halaman ikut terdampak.
Untuk keuntungan yang tidak terukur di data saat ini, risiko perubahan sebesar itu di pekan terakhir tidak sepadan.

**Kapan ditinjau ulang:** bila pengukuran produksi menunjukkan waktu server `/verifikasi/{kode}` didominasi latensi
basis data (misalnya basis data di region lain). Pilihannya saat itu adalah `"use cache"` pada pembacaan kunci
publik dengan `cacheTag` per kunci dan `revalidateTag` di jalur pencabutan, lalu uji bahwa pencabutan langsung
terlihat. Itu perlu diuji, bukan diasumsikan.

**Hubungan dengan Modul 9.** Modul 9 (konsumsi layanan eksternal) meminta data bersama di-cache dengan
`cacheLife` dan tag, yang di Next.js 16 membutuhkan `cacheComponents: true`. Bila flag itu diaktifkan untuk Modul 9,
yang di-cache hanya data bersama dari layanan eksternal, bukan hasil verifikasi atau data per pengguna di atas.
Karena flag itu mengubah model render seluruh aplikasi, lima halaman di dokumen ini diukur ulang dengan prosedur yang
sama, dan hasilnya dicatat sebagai baris baru di §5.

## 5. Perbandingan Sebelum dan Sesudah

### 5.1 Lighthouse (median lima ulangan, rentang dalam kurung)

| Halaman | | Skor | LCP | TBT | CLS | TTI | LCP observasi | JS | Font | Total |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `/` | sebelum | 100 | 763 (756–766) | 10 | 0,0003 | 2.141 | 186 (182–203) | 163,5 | 134,7 | 335,4 |
| | sesudah | 100 | 756 (755–764) | 8 | 0,0003 | 2.120 | 202 (188–202) | 150,7 | 134,7 | 322,5 |
| `/verifikasi/{kode}` | sebelum | 100 | 761 (634–762) | 10 | 0,0003 | 2.118 | 154 (145–202) | 163,5 | 134,7 | 331,8 |
| | sesudah | 100 | 761 (632–762) | 9 | 0,0003 | 1.787 | 154 (139–238) | 150,7 | 89,3 | 273,5 |
| `/dasbor` penerbit | sebelum | 100 | 766 (648–768) | 10 | 0,0039 | 2.208 | 167 (162–239) | 165,4 | 134,7 | 361,8 |
| | sesudah | 100 | **922** (793–927) | 12 | 0,0039 | 2.028 | 185 (157–238) | 152,6 | 89,3 | 306,3 |
| `/dasbor/kegiatan/<id>` | sebelum | 100 | 918 (917–921) | 11 | 0,0039 | 2.359 | 174 (167–179) | 166,9 | 134,7 | 383,9 |
| | sesudah | 100 | 918 (918–919) | 11 | 0,0039 | 2.025 | 172 (167–185) | 154,1 | 89,3 | 325,1 |
| `/dasbor` penerima | sebelum | 100 | 767 (765–767) | 10 | 0,0040 | 2.205 | 159 (153–167) | 165,4 | 134,7 | 373,8 |
| | sesudah | 100 | 765 (761–772) | 11 | 0,0040 | 1.875 | 155 (148–168) | 152,6 | 89,3 | 316,2 |
| Produksi | sebelum/sesudah | [perlu diisi setelah deploy] | | | | | | | | |

Waktu dalam ms, ukuran dalam KiB (byte yang ditransfer). Laporan median setiap halaman dan ringkasan lima ulangan:
[`bukti/modul-14/lighthouse/`](bukti/modul-14/lighthouse/).

**Status Core Web Vitals terhadap ambang "baik"** (LCP ≤ 2,5 s, CLS ≤ 0,1, INP ≤ 200 ms; TBT ≤ 200 ms dipakai
sebagai pendekatan lab untuk INP):

| Halaman | LCP | CLS | TBT (INP) | INP lapangan |
|---|---|---|---|---|
| semua lima halaman, sebelum dan sesudah | baik (maks semua ulangan 0,93 s) | baik (≤ 0,004) | baik (maks semua ulangan 24 ms) | lokal baik: 8–48 ms untuk klik dan ketik setelah paint pertama (§6.1); produksi [perlu diisi setelah deploy] |

### 5.2 Waktu server (50 permintaan, p50 dari tiga putaran)

"Header" adalah saat status dan header diterima (server mulai mengirim); "total" adalah seluruh HTML diterima.

| Halaman | Sebelum `2c19760` header / total | Basis data saja `f118751` | Sesudah `5fb67b7` | HTML |
|---|---|---|---|---|
| `/` | 0,9–1,0 / 1,2 | 1,0–1,3 / 1,2–1,6 | 0,9–1,0 / 1,1–1,2 | 23,6 → 23,1 KiB |
| `/verifikasi/{kode}` | 4,3–6,2 / 4,8–6,8 | 4,4–4,9 / 4,9–5,5 | 3,5–4,7 / 4,0–5,4 | 19,6 → 19,2 KiB |
| `/dasbor` penerbit | 20,6–21,8 / **21,4–22,8** (p95 30–41) | 8,9–9,1 / **9,7–10,0** (p95 11,3–11,7) | **4,7–5,8** / 8,4–10,8 (p95 10,1–12,7) | 86,4 → 94,1 KiB |
| `/dasbor/kegiatan/<id>` | 9,4–10,0 / 10,3–11,0 | 9,4–9,9 / 10,3–10,8 | 8,8–10,5 / 9,6–11,6 | 115,0 → 114,6 KiB |
| `/dasbor` penerima | 8,0–9,6 / 8,8–10,6 | 8,0–9,8 / 8,9–10,7 | **4,3–4,8** / 8,1–9,2 | 104,0 → 105,1 KiB |

Perubahan basis data (no. 2–4) memotong waktu total `/dasbor` dari sekitar 22 ms menjadi 10 ms dan p95 dari 30–41 ms
menjadi sekitar 11 ms. Streaming (no. 5) tidak mempercepat total, tetapi memisahkan header dari total: tanpa
streaming header menunggu hampir seluruh render; dengan streaming header terkirim setelah pemeriksaan sesi dan
kepala halaman, lalu data menyusul. Header tidak dapat lebih cepat dari pemeriksaan sesi (satu kueri), karena
pemeriksaan itulah yang menentukan 200 atau 307. Optimasi no. 1 (`cache()`) tidak memberi perubahan yang terukur:
satu kueri primary key kurang dari 1 ms, di bawah variasi antar-putaran.

### 5.3 Hasil yang tidak membaik, dan mengapa

1. **LCP simulasi `/dasbor` naik 766 → 922 ms**, padahal LCP observasi tetap (167 → 185 ms, rentangnya
   bertumpuk) dan elemen LCP ada di potongan HTML pertama. Penyebabnya batas jendela awal TCP di simulator
   Lighthouse: `INITIAL_CONGESTION_WINDOW = 10` dan `TCP_SEGMENT_SIZE = 1460` (dibaca langsung dari
   `@paulirish/trace_engine/models/trace/lantern/simulation/TCPConnection.js` di paket Lighthouse yang dipakai), jadi
   satu perjalanan pulang-pergi membawa 14.600 byte. Kerangka pengganti dan pembungkus streaming menambah HTML
   `/dasbor` dari 12.325 menjadi 15.250 byte terkompresi, sehingga simulator menambah satu perjalanan (RTT 150 ms).
   Polanya konsisten di semua halaman: dokumen di atas 14.600 byte selalu sekitar 918–922 ms (`/dasbor/kegiatan`
   sudah 15.055 byte sejak sebelum optimasi), dan dokumen di bawahnya sekitar 761–767 ms. Simulator menganggap
   dokumen baru berguna setelah selesai diunduh; pengiriman bertahap tidak dimodelkan. Karena LCP observasi tidak
   berubah, streaming dipertahankan dan angka ini dicatat sebagai keterbatasan model, bukan dihilangkan dengan
   memangkas byte.
2. **Percobaan font pertama (`11d51ab`) ditolak.** Rencana Tugas Pendahuluan memanggil Fraunces italic di
   `src/app/page.tsx` agar hanya di-*preload* di beranda. Pengukuran `sesudah` pertama menunjukkan dua efek samping:
   - beranda mendapat stylesheet render-blocking kedua (1,5 KiB, berisi `@font-face` italic), dan LCP simulasinya
     naik 763 → 906 ms;
   - halaman lain tetap mengunduh berkas italic sesudah memuat, karena prefetch tautan `/` di kepala situs membawa
     stylesheet beranda. Byte font tetap 134,7 KiB di semua halaman.
   `5fb67b7` mendeklarasikan wajah italic di root layout dengan `preload: false`, sehingga `@font-face`-nya ada di
   CSS bersama tanpa preload. Peramban mengunduh berkas hanya bila ada teks italic Fraunces yang dirender. Hasilnya
   satu stylesheet di beranda dan 89,3 KiB font di halaman lain. Ringkasan percobaan yang ditolak:
   [`ringkasan-ditolak-af9e1fb.json`](bukti/modul-14/lighthouse/ringkasan-ditolak-af9e1fb.json).
3. **LCP observasi beranda 186 → 202 ms.** Nilai observasi di kedua set mengelompok di sekitar 185 dan 202 ms, selisih
   satu frame 60 Hz (16,7 ms). Sebelum: tiga ulangan di 185 dan dua di 202; sesudah: satu di 188 dan empat di 202.
   Wajah italic yang kini ditemukan dari CSS selesai diunduh pada 50–101 ms, jauh sebelum FCP (sekitar 190 ms), jadi
   bukan penyebabnya. Ini di dalam rentang sebelum (182–203 ms) dan dicatat sebagai tidak berubah.
4. **CLS 0,0039 di halaman dasbor tidak berubah.** Sumbernya area akun di kepala situs yang mengisi diri setelah
   sesi dibaca di klien. Nilainya 25 kali di bawah ambang 0,1, jadi tidak diperbaiki. Perbaikan yang mungkin di
   kemudian hari: merender area akun di server untuk halaman yang sudah membaca sesi.

### 5.4 Keterbatasan

- **Data lab, bukan lapangan.** Semua angka di atas berasal dari satu mesin, lewat loopback, dengan throttling
  simulasi. Pengguna nyata punya latensi jaringan, perangkat lebih lambat, dan cache yang hangat. Data lapangan baru
  ada setelah pelapor web-vital berjalan di produksi (§6).
- **Perangkat lab tidak khusus.** Beban CPU saat mulai mengukur 65 % (sebelum) dan 40 % (sesudah); ada proses
  lain di mesin yang sama. Rentang lima ulangan dilaporkan supaya variasi ini terlihat; perbedaan yang lebih kecil
  dari rentangnya tidak diklaim sebagai perbaikan.
- **Model simulasi.** LCP simulasi tidak memodelkan streaming (§5.3 no. 1) dan dibulatkan ke "pita" per jumlah
  perjalanan jaringan; skor 100 sejak awal tidak dapat naik.
- **Jumlah data uji.** 10.007 sertifikat; uji 100.250 baris hanya untuk `EXPLAIN`. Daftar kegiatan dasbor (42 untuk
  Andi) belum dibatasi dan akan menjadi temuan berikutnya bila satu penerbit punya ratusan kegiatan.
- **Produksi belum ada.** Basis data produksi kemungkinan di layanan terkelola dengan latensi jaringan beberapa ms
  per kueri. Di sana pengurangan kueri (no. 1, 3) dan streaming (no. 5) diperkirakan lebih terasa daripada di lokal.
  Ini perkiraan yang harus diukur, bukan hasil.

## 6. Pemantauan dan Rollback

### 6.1 Log web-vital

Pelapor: `src/components/lapor-vitals.tsx` (Client Component di root layout) memanggil `useReportWebVitals`
dari `next/web-vitals` dan mengirim TTFB, FCP, LCP, CLS, dan INP ke `POST /api/vitals` dengan
`navigator.sendBeacon`. Isinya dikirim sebagai `Blob` bertipe `application/json`, karena string biasa terkirim
sebagai `text/plain` dan ditolak 415. Server mencatat satu baris JSON lewat `catatMetrik` (`src/lib/log.ts`) dan
tidak menyimpan apa pun di basis data.

Endpoint ini jalur tulis publik tanpa autentikasi, jadi dibatasi:

| Ancaman | Kontrol | Uji (`tests/integrasi/vitals.test.ts`) |
|---|---|---|
| Data pribadi atau kode sertifikat masuk log | rute dikirim sebagai **pola** (`/verifikasi/[kode]`), divalidasi dengan `z.enum(POLA_RUTE)`; tidak ada URL, IP, user agent, atau id metrik | jalur asli → 422; isi log hanya tujuh field |
| Isi sembarang atau besar | `z.strictObject`; enum untuk nama, rating, dan rute; `navigasi` hanya token huruf kecil `^[a-z-]{1,32}$` (satu-satunya string bebas yang sampai ke log); angka 0–600.000; body maksimal 512 byte | field asing, nilai negatif atau teks, `navigasi` `Navigate <script>` atau 33 karakter → 422; 513 byte → 413 |
| Kiriman dari situs lain | pemeriksaan `Origin` yang sama dengan seluruh API (`rute()`) | Origin lain → 403 |
| Banjir log | maksimal 300 laporan per menit per proses, lalu 429 + `Retry-After: 60` | laporan ke-301 → 429; menit berikutnya diterima; jam mundur memulai jendela baru |

**Risiko sisa:** batasnya global, bukan per klien, karena IP klien tidak dapat dipercaya tanpa reverse proxy
tepercaya (sama dengan alasan di `src/lib/batas-masuk.ts`). Satu klien dapat menghabiskan jatah satu menit, sehingga
laporan pengguna lain pada menit itu terbuang. Akibatnya data pemantauan berlubang, bukan layanan terganggu. Bila
sudah di belakang proxy tepercaya, batas per IP dapat ditambahkan.

**Biaya pelapor** (`2185ec7`, lima ulangan Lighthouse per halaman seperti §5, set `vitals`):

| | sesudah (`5fb67b7`) | vitals (`2185ec7`) |
|---|---|---|
| JS terkompresi, lima halaman | 150,7–154,1 KiB | 154,3–157,8 KiB (+3,6–3,7) |
| Beranda: JS / beacon / total (byte) | 154.274 / 0 / 330.249 | 158.018 / 1.582 / 335.634 |
| LCP tersimulasi | 756–922 ms | 760–923 ms (selisih ≤ 7 ms) |
| TTI tersimulasi | 1.787–2.120 ms | 1.950–2.232 ms (+112 s.d. +166) |
| Skor | 100 | 100 |

Analisis bundel (mentah): JS awal `/dasbor` 569,4 → 580,3 KiB (+10,9 KiB, sekitar +4,4 KiB gzip); terbesar
`next/dist/compiled/web-vitals/web-vitals.js` 9,1 KiB (3,4 KiB gzip), sisanya hook Next, kode pelapor, dan pola rute
(masing-masing 0,6 KiB). Dua permintaan beacon (1,6 KiB) terkirim selama muatan Lighthouse dan ikut terhitung di total.

TTI median naik +162 s.d. +166 ms di empat halaman dan +112 ms di beranda. Kenaikan yang seragam ini kemungkinan
sistematis, bukan derau, tetapi **penyebabnya belum dipastikan**: pelapor menambah skrip yang dievaluasi, sementara
beban CPU awal set ini 79 % (set sesudah 40 %) dan Lantern menyimulasikan CPU dari durasi tugas yang terukur di trace.
TBT tidak naik konsisten (beranda 8 → 15 ms, empat halaman lain sama atau turun). Biaya pasti yang dapat dinyatakan
adalah bytenya; TTI perlu diukur ulang dengan beban mesin yang setara sebelum dijadikan klaim. Perbaikan
`ac11009` hanya mengubah logika di komponen dan validasi yang sama; bytenya tidak diukur ulang.

Ringkasan p75 per rute, jenis navigasi, dan metrik dari log: `scripts/ringkas-vitals.mjs` (baris yang bukan `web_vital` diabaikan,
jadi log server dapat dialirkan apa adanya).

**Bukti lokal.** Build produksi `ac11009` di `localhost:3130`, Chrome 159 headless lewat Playwright, satu sesi
sintetis: tamu membuka beranda, mengetik kode lalu memeriksa (navigasi klien), membuka `/verifikasi`; Andi masuk,
memuat penuh `/dasbor`, membuka satu kegiatan, kembali, lalu keluar. Playwright mencatat 26 permintaan
`/api/vitals` yang selesai, semuanya 204 (`bukti/modul-14/vitals-beacon-klien.txt`); server mencatat 34 baris
`web_vital` (`bukti/modul-14/vitals-log-lokal.txt`). Selisihnya kemungkinan beacon yang dikirim saat halaman ditutup,
yang tidak lagi dilaporkan Playwright; ini tidak diperiksa lebih jauh. Contoh:

```json
{"waktu":"2026-12-22T12:29:16.561Z","peristiwa":"web_vital","nama":"INP","nilai":152,"rating":"good","rute":"/","navigasi":"navigate"}
{"waktu":"2026-12-22T12:29:16.918Z","peristiwa":"web_vital","nama":"LCP","nilai":141.5,"rating":"good","rute":"/verifikasi/[kode]","navigasi":"soft-navigation"}
{"waktu":"2026-12-22T12:29:19.037Z","peristiwa":"web_vital","nama":"CLS","nilai":0.001,"rating":"good","rute":"/dasbor","navigasi":"navigate"}
```

Muatan penuh (`navigate`) dari `ringkas-vitals.mjs` (`bukti/modul-14/vitals-ringkasan.txt`). Ini satu sesi, jadi
setiap angka adalah satu pengamatan, bukan p75 yang bermakna (ms, CLS tanpa satuan):

| Rute | TTFB | FCP | LCP | CLS | INP |
|---|---|---|---|---|---|
| `/` | 6 | 404 | tidak terlapor\* | 0 | 152\* |
| `/verifikasi` | 3 | 52 | 52 | 0 | – |
| `/masuk` | 54 | 96 | 96 | 0 | 32 |
| `/dasbor` | 12 | 52 | 52 | 0,001 | 32 |

\* Artefak skrip uji: input pertama terjadi sebelum paint pertama (lihat di bawah). Dengan menunggu FCP dulu, LCP
beranda 368–404 ms (sama dengan FCP) dan INP 48 ms.

Navigasi klien dilaporkan sebagai baris terpisah (`soft-navigation`): LCP 38–227 ms untuk `/verifikasi/[kode]`,
`/dasbor`, `/dasbor/kegiatan/[id]`, dan `/`. Ringkasan mengelompokkan per jenis navigasi, karena LCP navigasi klien
yang puluhan milidetik akan menarik p75 muatan penuh ke bawah bila dicampur. FCP 404 ms di beranda adalah muatan
pertama profil peramban baru dengan cache kosong.

**Dua cacat ditemukan oleh uji ini dan diperbaiki di `ac11009`.** Keduanya lolos uji integrasi karena uji hanya
memakai isi yang ditulis tangan; yang menemukannya adalah peramban nyata.

1. Next.js 16.5 memanggil `onLCP`, `onCLS`, `onINP`, dan `onFCP` dengan `reportSoftNavs: true`
   (`node_modules/next/dist/client/web-vitals.js`), sehingga navigasi klien datang dengan `navigationType`
   `"soft-navigation"`, yang tidak ada di enum server. 10 dari 24 laporan ditolak 422, semuanya pada field
   `navigasi`; satu-satunya nilai pustaka di luar enum adalah `soft-navigation`, jadi yang terbuang tepat laporan
   navigasi klien (`bukti/modul-14/vitals-beacon-sebelum-perbaikan.txt`, diambil pada build antara dengan enum yang
   sama seperti `2185ec7`). Server kini membatasi bentuknya (`^[a-z-]{1,32}$`), bukan daftar nilainya, agar nilai
   baru dari versi pustaka berikutnya tidak membuang data. Uji: `soft-navigation` → 204; `Navigate <script>` → 422;
   33 karakter → 422.
2. Rute diambil dari `location.pathname` saat laporan dikirim. CLS dan INP baru dikirim saat input atau saat halaman
   disembunyikan, sering setelah navigasi berikutnya, sehingga INP 152 ms milik beranda tercatat sebagai
   `/verifikasi/[kode]` dengan `navigasi: "navigate"`, padahal halaman itu tidak pernah dimuat penuh
   (`bukti/modul-14/vitals-log-sebelum-perbaikan.txt`). Rute kini diambil dari `navigationURL` milik metrik.

Penjaga regresi untuk cacat pertama: `tests/e2e/vitals.spec.ts` memuat beranda, menunggu FCP, lalu berpindah dua kali
lewat tautan kepala situs; semua respons `/api/vitals` harus 204. Uji ini merah dengan enum lama dari `2185ec7`
(2 dari 7 laporan 422, `bukti/modul-14/e2e-vitals-merah.txt`) dan hijau sesudahnya
(`bukti/modul-14/e2e-vitals-hijau.txt`).

**LCP beranda yang tidak terlapor ternyata artefak uji, bukan keterbatasan pelapor.** Uji terpisah
(`bukti/modul-14/vitals-lcp-beranda.txt`, setiap sesi di peramban yang baru diluncurkan) menunjukkan penyebabnya.
Playwright mengetik begitu event load selesai, yang di Chrome headless baru terjadi pada 85–93 ms, sebelum paint
pertama (FCP 364–396 ms). Peramban berhenti mencatat kandidat LCP pada input pertama, jadi bila input mendahului semua
paint tidak ada LCP yang dapat dilaporkan; interaksi itu juga menunggu frame pertama sehingga INP membengkak.

| Sesi | Input pertama | LCP beranda terlapor | INP beranda |
|---|---|---|---|
| tanpa gerbang (3 sesi) | 85–93 ms, sebelum paint | 0 dari 3 | 144–208 ms |
| menunggu FCP dulu (3 sesi) | setelah FCP 368–404 ms | 3 dari 3, sama dengan FCP | 48 ms |

Pengguna tidak dapat mengetik di kolom yang belum tergambar. Bila di produksi n LCP jauh di bawah n FCP untuk baris
`navigate` suatu rute (keluaran `ringkas-vitals.mjs`), hal ini perlu diperiksa lagi.

INP bernilai 0 juga dilaporkan untuk halaman yang ditinggalkan tanpa interaksi sama sekali (sesi B di berkas yang
sama). `ringkas-vitals.mjs` tidak menghitungnya dalam p75 agar tidak menarik INP ke bawah, dan mencetak jumlahnya
terpisah.

**Produksi:** [perlu diisi setelah deploy] (log `web_vital` dari server produksi dan keluaran `ringkas-vitals.mjs`).

### 6.2 Prosedur rollback

Setiap optimasi adalah commit terpisah (tabel §3), jadi rollback dilakukan per perubahan, bukan seluruh rilis.

1. **Deteksi.** Setelah deploy, bandingkan p75 log `web_vital` per rute dengan deploy sebelumnya selama satu hari:
   regresi bila LCP p75 melewati 2,5 s, INP p75 melewati 200 ms, CLS p75 melewati 0,1, atau naik lebih dari 20 %
   dari deploy sebelumnya. Untuk server, bandingkan waktu respons dan galat 5xx di log platform.
2. **Perubahan kode saja** (streaming, font, `import()`, `LIMIT`, `groupBy`, `cache()`): `git revert <hash>` lalu
   push ke `main`; CI menjalankan uji dan build image yang sama seperti biasa, lalu deploy.
3. **Perubahan skema** (`f118751`: kolom `penerbitId` dan indeksnya). Jangan hanya me-revert kodenya: kode lama
   membuat sertifikat tanpa `penerbitId`, sedangkan kolomnya `NOT NULL`, sehingga penerbitan akan gagal. Urutannya:
   1. revert kode `f118751` **bersama** migrasi baru (bukan mengedit migrasi lama) yang membuang indeks, foreign
      key, dan kolom:
      ```sql
      DROP INDEX "sertifikat_penerbitId_diterbitkanPada_idx";
      ALTER TABLE "sertifikat" DROP CONSTRAINT "sertifikat_penerbitId_fkey";
      ALTER TABLE "sertifikat" DROP COLUMN "penerbitId";
      ```
   2. `prisma migrate deploy` dijalankan sebelum versi itu menerima lalu lintas (sama dengan Modul 13 §3).
   Bila yang bermasalah hanya indeksnya (misalnya memperlambat penulisan), cukup migrasi `DROP INDEX`; kolom boleh
   tetap ada karena kode tetap mengisinya.
4. **Pelapor web-vital** (`/api/vitals`): bila membanjiri log atau mengganggu, hapus `<LaporVitals />` dari root
   layout; endpoint dapat tetap ada.
5. **Darurat** (regresi besar, belum tahu commit mana): deploy ulang image commit terakhir yang baik.
   [perlu diisi setelah deploy: nama image/tag di registry dan perintah deploy ulang platform]

## 7. Catatan Pemanfaatan AI

- **Alat:** Claude Code (model Claude Opus 5.5) di aplikasi desktop Claude, dengan model penasihat (advisor) untuk
  meninjau rencana dan hasil di tengah pekerjaan. Instruksi saya: "Write it for all modul please, and draft the
  tugas pendahuluan" (seluruh Dokumen Teknis praktikum untuk Tera).
- **Bagian yang dibantu:**
  - skrip ukur `scripts/ukur-performa.mjs`, `waktu-server.mjs`, `hitung-kueri.mjs`, `ringkas-bundel.mjs`,
    `ringkas-vitals.mjs`, dan `seed-performa.ts`;
  - seluruh perubahan di §3 dan §4, termasuk migrasi dan uji;
  - menjalankan pengukuran, membaca laporan Lighthouse, dan menyusun dokumen ini.
- **Koreksi yang datang dari peninjauan, bukan dari rencana awal:**
  - Rencana di Tugas Pendahuluan (memindahkan Fraunces italic ke `page.tsx`) ternyata tidak menghemat byte dan
    menambah stylesheet di beranda. Ini terlihat dari laporan Lighthouse `sesudah` pertama (`fontByte` tetap
    134,7 KiB, dua stylesheet di beranda). Penasihat menunjukkannya; diperbaiki di `5fb67b7` dan seluruh set
    `sesudah` diukur ulang.
  - Pemeriksaan pertama di peramban panel aplikasi menyimpulkan font italic tidak lagi diunduh. Kesimpulan itu
    keliru karena pemeriksaan dilakukan sebelum prefetch selesai dan memakai cache peramban. Diulang dengan
    Lighthouse (profil baru).
  - Pelapor web-vital buatan AI (`2185ec7`) lolos semua uji integrasi, tetapi di Chrome nyata membuang 10 dari 24
    laporan dan mencatat sebagian pada rute yang salah (§6.1). Ditemukan oleh uji interaksi Playwright terhadap build
    produksi dan diperbaiki di `ac11009`.
  - Kesimpulan awal bahwa LCP muatan pertama beranda dapat hilang di pelapor ternyata keliru. Penasihat menduga
    input skrip yang mendahului paint pertama; uji dengan gerbang FCP membuktikannya (§6.1), dan angka INP 152–224 ms
    dari sesi tanpa gerbang tidak lagi dipakai sebagai INP lokal.
  - Kenaikan LCP simulasi `/dasbor` dijelaskan dengan membaca konstanta simulator di paket Lighthouse yang terpasang
    (`TCPConnection.js`), bukan ditebak.
- **Cara verifikasi:**
  - Setiap klaim angka berasal dari berkas di `bukti/modul-14/`, yang dapat dibuka ulang (laporan JSON Lighthouse
    dapat dibuka di Lighthouse Viewer).
  - Uji merah sebelum perubahan: `uji-dasbor-merah.txt` dan `e2e-kepala-merah.txt`. Semua uji hijau sesudahnya:
    `npm test` dan Playwright (§3).
  - Status 307 dengan cookie palsu diperiksa sebelum dan sesudah streaming (`status-*-streaming.txt`).
  - Perilaku Next.js diperiksa di kode yang terpasang dan lewat percobaan: `useReportWebVitals` di
    `node_modules/next/dist/client/web-vitals.js` (dari sinilah `reportSoftNavs: true` diketahui), next/font lewat
    jumlah stylesheet dan font di laporan Lighthouse, streaming lewat potongan respons dan status 307. Perilaku
    Lighthouse dicek di kode sumbernya.
- **Belum diverifikasi:** angka produksi (belum ada URL produksi), tangkapan layar panel Performance (perlu dibuat
  sendiri di DevTools), perilaku pelapor web-vital di peramban selain Chromium, dan penyebab kenaikan TTI pada set `vitals` (§6.1).
