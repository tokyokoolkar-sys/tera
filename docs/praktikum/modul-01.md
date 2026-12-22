# Dokumen Teknis Modul 1 — Lingkungan Pengembangan, Git, dan Lalu Lintas HTTP

Nama/NIM   : [perlu diisi]
Repositori : https://github.com/tokyokoolkar-sys/tera

Ditulis 22 Desember 2026 untuk Tera. Dokumen ini menggantikan Dokumen Teknis Modul 1 yang dikumpulkan 27 September
2026 untuk produk sebelumnya (`prak-web`), sebelum pergantian proyek.

Berkas PDF Modul 1 tidak tersedia di arsip mata kuliah, jadi kerangka Bagian H tidak dapat dibaca langsung. Urutan bagian
di sini mengikuti Dokumen Teknis Modul 1 yang sudah dinilai: lingkungan, Git, lalu lalu lintas HTTP.

Semua keluaran diambil hari ini di mesin pengembangan, dengan data sintetis. Pengamatan HTTP memakai server Tera
sendiri:

- **Produksi:** build produksi lokal (`next start`, port 3120, basis data uji `tera_test`).
- **Pengembangan:** server pengembangan (`next dev`, port 3000).

Bukti ada di [`bukti/modul-01/`](bukti/modul-01/).

## 1. Lingkungan Pengembangan

### 1.1 Tabel Versi

Keluaran lengkap: [`versi.txt`](bukti/modul-01/versi.txt).

| Komponen | Versi | Perintah |
|---|---|---|
| Sistem operasi | Windows 11 Pro, build 26300 | `Get-CimInstance Win32_OperatingSystem` |
| Node.js | v26.12.1 (`process.release.lts` = `undefined`: rilis *Current*, bukan LTS) | `node -p "process.version"` |
| npm | 12.2.0 | `npm -v` |
| Git | 2.55.0.windows.5 | `git --version` |
| Docker | 29.9.3 | `docker --version` |
| PostgreSQL | 18.7 (kontainer `postgres:18-alpine`, status *healthy*) | `docker exec tera-db-1 psql --version` |
| Next.js | 16.5.3 | `npx next --version` |
| TypeScript | 5.9.3 | `npx tsc -v` |
| Prisma | 7.10.1 | `npx prisma --version` |

### 1.2 Hasil Pemeriksaan Awal

Proyek dapat dibangun dan diuji dari keadaan bersih ([`periksa.txt`](bukti/modul-01/periksa.txt)):

- `npx tsc --noEmit` dan `npm run lint`: exit 0.
- `npm test`: 20 berkas, 240/240 lulus.

Halaman awal pada build produksi lokal, diambil dengan Chrome lewat Playwright:

![Beranda Tera pada build produksi lokal](bukti/modul-01/beranda-produksi.png)

### 1.3 Verifikasi Kebersihan Lingkungan

Keluaran lengkap: [`kebersihan.txt`](bukti/modul-01/kebersihan.txt).

- **Working tree:** `git status --short --branch` hanya mencetak `## main...origin/main`. Tidak ada perubahan yang belum
  di-commit, dan cabang lokal sejajar dengan remote.
- **Berkas yang diabaikan:** `git check-ignore -v` menunjukkan `.env`, `.env.test`, `playwright/.auth/andi.json`,
  `.next`, `node_modules`, dan `coverage` diabaikan, beserta baris `.gitignore` yang menyebabkannya. Contohnya,
  `.gitignore:25:.env*` untuk kedua berkas env.
- **Berkas rahasia yang terlacak:** pencarian berkas env, `.pem`, `.key`, dan sesi tersimpan di `git ls-files` hanya
  menemukan `.env.example` dan `.env.test.example`.
- **Contoh konfigurasi:** semua nilai rahasia di `.env.example` berupa penanda seperti `ganti-dengan-nilai-acak`, bukan
  nilai sungguhan.

### 1.4 Keputusan Teknis pada Lingkungan

- **Node.js 26 walau belum LTS.** Versi yang sama dipakai di tiga tempat: lokal, CI (`node-version: 26` di
  `.github/workflows/ci.yml`), dan image Docker (`ARG NODE_VERSION=26`). Yang penting adalah kesamaannya: galat yang
  hanya muncul di satu tempat tidak dapat disebabkan versi Node yang berbeda. `package.json` menetapkan
  `"engines": { "node": ">=24" }` sebagai batas bawah.
- **PostgreSQL di Docker Compose, bukan dipasang langsung.** Versi basis data terkunci di `docker-compose.yml`. Basis data
  `tera`, `tera_test`, dan `tera_perf` hidup di satu kontainer dan dapat dibuang tanpa menyentuh sistem.
- **Rahasia lewat environment variable.** `.env` dan `.env.test` tidak pernah masuk repositori. `.env.example` dan
  `.env.test.example` menyebut setiap variabel tanpa nilai rahasia, sehingga orang lain tahu apa yang harus diisi.
- **npm dan `package-lock.json`.** CI memakai `npm ci`, sehingga pohon dependensi persis sama dengan lockfile.

## 2. Alur Kerja Git

Keluaran lengkap: [`git.txt`](bukti/modul-01/git.txt).

### 2.1 Keluaran `git log --oneline --graph`

Delapan commit teratas dari `git log --oneline --graph --all -40`:

```text
* 437aa69 Dokumen Teknis Modul 8: REST API dengan Route Handlers
* c6730ea Modul 8: uji urutan seri dan perubahan di antara dua halaman
* c2725fe Modul 8: daftar sertifikat penerbit di OpenAPI memuat notifikasi
* 2b4f072 Modul 8: paginasi kursor pada daftar API dan docs/kebutuhan.md
* f64558f Lint: abaikan docs/praktikum/bukti
* 465082d Dokumen Teknis Modul 6: PostgreSQL dan Prisma ORM
* afd2e89 Modul 6: galat Prisma di celah antara pemeriksaan dan penulisan menjadi 404/409
* 88c71f4 Modul 4: halaman galat, 404, dan kerangka memuat hasil verifikasi
| * 7d79cdd Lab Modul 9 (jangan digabung): Cache Components aktif dengan instant = false
|/
* e9487e2 Modul 14: LCP beranda yang hilang adalah artefak uji; penjaga E2E pelapor
```

`main` berisi 54 commit dan tidak ada commit merge. Tiga tag menandai milestone mata kuliah Kriptografi: `v0.1`, `v0.2`,
dan `v0.3`.

### 2.2 Konfigurasi Remote

```text
origin  https://github.com/tokyokoolkar-sys/tera.git (fetch)
origin  https://github.com/tokyokoolkar-sys/tera.git (push)
```

### 2.3 Pull Request yang Telah Digabungkan

Belum ada. Semua commit produk langsung masuk ke `main`. `gh pr list --state all` hanya menampilkan empat PR Dependabot
yang masih terbuka (#1–#4).

Cabang `praktikum/modul-07` (Dokumen Teknis Modul 7) sudah di-push. PR-nya belum dibuka: [perlu diisi setelah PR dibuka
dan digabung].

Cabang lain sengaja tidak pernah digabung:

- `lab/cache-components` (lokal saja): percobaan Cache Components untuk Modul 9.
- `lab/ci-merah`: contoh CI yang gagal untuk Modul 13.

### 2.4 Konflik yang Terjadi

Tidak ada konflik di riwayat `main`, karena tidak ada merge. Satu-satunya merge ada di cabang percobaan `lab/ci-merah`
(`main` digabung ke cabang itu).

Agar langkah penyelesaian konflik tetap terbukti, konflik dibuat sengaja di **klon sekali pakai** di luar repositori. Klon
itu tidak pernah di-push ([`demo-konflik.txt`](bukti/modul-01/demo-konflik.txt)):

1. Dua cabang, `demo/judul-a` dan `demo/judul-b`, mengubah baris pertama `README.md` dengan kalimat berbeda.
2. `git merge demo/judul-b` dari `demo/judul-a` berhenti dengan
   `CONFLICT (content): Merge conflict in README.md`. `git status --short` menunjukkan `UU README.md`.
3. Berkas memuat penanda `<<<<<<< HEAD`, `=======`, dan `>>>>>>> demo/judul-b` di sekitar kedua versi.
4. Penyelesaian: satu kalimat yang menggabungkan isi keduanya ditulis, semua penanda dihapus, lalu `git add` dan
   `git commit --no-edit`. Grafik sesudahnya menunjukkan commit merge dengan dua induk.
5. `grep -c` untuk penanda konflik memberi 0. `git diff main` menunjukkan hanya baris judul yang berubah.

### 2.5 Pembagian Tanggung Jawab Commit

Tera dikerjakan satu mahasiswa. Ke-54 commit di `main` ditulis atas nama akun `tokyokoolkar-sys`. Setiap commit membawa
trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, karena kode dan dokumen disusun bersama asisten AI.
Pembagiannya dicatat di `AI_LOG.md` dan di bagian AI setiap Dokumen Teknis.

## 3. Pengamatan Lalu Lintas HTTP

### 3.1 Lembar Kerja Pengamatan

Pengamatan dibuat dengan skrip [`amati-http.sh`](bukti/modul-01/amati-http.sh): `curl` tanpa sesi, hanya GET dan HEAD.
Tabel berikut dari build produksi ([`http-produksi.txt`](bukti/modul-01/http-produksi.txt)):

| Metode | Jalur | Status | `Content-Type` | `Cache-Control` | `Location` | Byte | ms |
|---|---|---|---|---|---|---|---|
| GET | `/` | 200 | `text/html` | `s-maxage=31536000` | — | 24 015 | 1,9 |
| HEAD | `/` | 200 | `text/html` | `s-maxage=31536000` | — | 0 | 1,4 |
| GET | `/verifikasi` | 200 | `text/html` | `s-maxage=31536000` | — | 16 688 | 4,5 |
| GET | `/verifikasi/TERA-AAAA-BBBB-CCCC-DDDD` | 200 | `text/html` | `private, no-cache, no-store, max-age=0, must-revalidate` | — | 17 710 | 65,0 |
| GET | `/dasbor` (tanpa sesi) | 307 | — | — | `/masuk?kembali=%2Fdasbor` | 24 | 5,0 |
| GET | `/tidak-ada` | 404 | `text/html` | `private, no-cache, no-store, max-age=0, must-revalidate` | — | 13 074 | 4,7 |
| GET | `/api/health` | 200 | `application/json` | `no-store` | — | 32 | 10,8 |
| GET | `/api/v1/kegiatan` (tanpa sesi) | 401 | `application/problem+json` | `no-store` | — | 203 | 1,7 |
| GET | `/_next/static/chunks/3b2e2hlmp0878.js` | 200 | `application/javascript` | `public, max-age=31536000, immutable` | — | 5 361 | 3,5 |

**Muat pertama dibanding muat ulang** ([`muat-ulang-produksi.txt`](bukti/modul-01/muat-ulang-produksi.txt))

Diukur dengan Chrome (Playwright) dalam konteks baru, jadi cache-nya kosong pada muat pertama. Angka diambil dari Resource
Timing.

| | Sumber | Byte ditransfer | Byte terurai |
|---|---|---|---|
| Muat pertama | 27 | 318 535 | 729 101 |
| Muat ulang (F5) | 27 | 14 987 | 729 101 |

Pada muat ulang:

- Semua berkas `/_next/static/...` (JavaScript, CSS, font) ditransfer **0 byte**, karena diambil dari cache tanpa
  permintaan ke server.
- Dokumen `/` ditransfer **300 byte**, yaitu hanya header. Dokumen itu divalidasi ulang dengan ETag; lihat 3.4.3.
- Yang tetap diambil dari jaringan adalah `/api/auth/get-session`, laporan `/api/vitals`, favicon, dan permintaan prefetch
  RSC (`?_rsc=`).

### 3.2 Bukti DevTools

- **Tangkapan layar panel Network:** [perlu diisi].
  - Dua tangkapan untuk `/`: muat pertama dengan cache dikosongkan, lalu muat ulang. Kolom Status, Size, dan Time harus
    terlihat.
  - Satu tangkapan tab Headers untuk `/dasbor` tanpa sesi, yang memperlihatkan 307 dan `location`.
- **Catatan jujur:** panel DevTools tidak dapat difoto oleh alat otomatis. Sebagai gantinya, data yang sama (status,
  ukuran transfer, sumber dari cache) diambil dari Resource Timing di peramban sungguhan (3.1). Bukti ini melengkapi
  tangkapan layar, bukan menggantikannya.

### 3.3 Keluaran `curl -I` dan `curl -v`

`curl -I http://localhost:3120/`, dengan header keamanan (CSP sampai HSTS) disingkat. Header lengkapnya ada di berkas
bukti.

```http
HTTP/1.1 200 OK
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
x-nextjs-cache: HIT
x-nextjs-prerender: 1
x-nextjs-stale-time: 300
Cache-Control: s-maxage=31536000
ETag: "hmwotx813liih"
Content-Type: text/html; charset=utf-8
Content-Length: 24015
```

`curl -v -o /dev/null http://localhost:3120/dasbor`, tanpa sesi, dengan header keamanan disingkat:

```text
> GET /dasbor HTTP/1.1
> Host: localhost:3120
> User-Agent: curl/8.21.0
> Accept: */*
>
< HTTP/1.1 307 Temporary Redirect
< location: /masuk?kembali=%2Fdasbor
< Transfer-Encoding: chunked
```

### 3.4 Analisis

#### 3.4.1 Mengapa `curl -I` memakai HEAD

`-I` mengirim metode HEAD. Server menjawab dengan header yang sama seperti GET, tetapi tanpa body. Pada tabel 3.1, HEAD
`/` memberi status, `Content-Type`, dan `Cache-Control` yang sama dengan GET, tetapi 0 byte body. `Content-Length: 24015`
tetap memberi tahu ukuran body yang akan dikirim GET.

HEAD dipakai untuk memeriksa status atau header tanpa mengunduh isi.

#### 3.4.2 Mengapa `/dasbor` dialihkan

`/dasbor` membutuhkan sesi. Tanpa cookie sesi, proxy (`src/proxy.ts`) menjawab **307** sebelum halaman dirender. Tujuannya
adalah halaman masuk, dengan alamat asal di parameter `kembali`, supaya pengguna kembali ke `/dasbor` setelah masuk.

Status 307 adalah bawaan `NextResponse.redirect()` yang dipakai proxy. Berbeda dengan 302, 307 menjamin metode dan body
permintaan tidak diubah saat dialihkan. API tidak dialihkan:
`GET /api/v1/kegiatan` tanpa sesi dijawab **401** dengan Problem Details, karena klien API membutuhkan status, bukan
halaman masuk.

#### 3.4.3 Status dan ukuran dengan dan tanpa cache

Tiga kebijakan cache terlihat di tabel 3.1:

- **Aset build `/_next/static/...`**: `public, max-age=31536000, immutable`. Nama berkasnya mengandung hash isi, jadi isi
  yang berubah selalu mendapat nama baru. Peramban boleh menyimpannya setahun tanpa bertanya lagi. Itulah sebabnya muat
  ulang mentransfer 0 byte untuk aset ini.
- **Halaman statis `/` dan `/verifikasi`**: dirender saat build (`x-nextjs-prerender: 1`, `x-nextjs-cache: HIT`) dengan
  `s-maxage=31536000`. `s-maxage` hanya berlaku untuk cache bersama seperti CDN, bukan untuk cache peramban. Peramban
  memvalidasi ulang memakai ETag. Permintaan bersyarat dengan `If-None-Match: "hmwotx813liih"` dijawab **304** dengan 0
  byte body, cocok dengan 300 byte (header saja) pada muat ulang di 3.1.
- **Halaman dinamis dan galat** (`/verifikasi/{kode}`, `/tidak-ada`): `private, no-cache, no-store`. Isinya bergantung
  pada data saat itu dan tidak boleh disimpan. API juga `no-store`.

Catatan: `/verifikasi/TERA-AAAA-…` untuk kode yang tidak terdaftar berstatus **200**, bukan 404. Halaman ini memakai
`loading.tsx` (Modul 4), sehingga respons sudah dimulai dengan 200 sebelum hasil pemeriksaan diketahui. Halaman tetap
menampilkan "Kode ini tidak terdaftar di Tera." Klien yang membutuhkan status memakai `GET /api/v1/verifikasi/{kode}`, yang
menjawab 404.

### 3.5 Catatan Metodologis: Pengembangan dibanding Produksi

Skrip yang sama dijalankan terhadap `next dev` ([`http-pengembangan.txt`](bukti/modul-01/http-pengembangan.txt)):

| Hal | Produksi (`next start`) | Pengembangan (`next dev`) |
|---|---|---|
| `Cache-Control` halaman `/` | `s-maxage=31536000`, ada ETag | `no-store`, tanpa ETag |
| Ukuran HTML `/` | 24 015 byte | 30 804 byte |
| Aset JavaScript | nama ber-hash, `immutable` | klien HMR Turbopack, `no-cache, must-revalidate` |
| Waktu `/verifikasi` | 4,5 ms | 206,5 ms |

Di mode pengembangan setiap rute dikompilasi saat pertama kali diminta, dan respons tidak di-cache agar perubahan kode
langsung terlihat. Karena itu angka waktu, ukuran, dan header cache hanya bermakna bila diukur pada build produksi. Status,
pengalihan, dan bentuk respons API sama di kedua mode.

### 3.6 Ringkasan Analisis

- Status mengikuti maksudnya:
  - 200 untuk halaman;
  - 307 untuk halaman yang butuh sesi;
  - 401 untuk API tanpa sesi;
  - 404 untuk jalur yang tidak ada;
  - 304 untuk validasi ulang yang isinya tidak berubah.
- Cache dibagi tiga: aset ber-hash disimpan lama, halaman statis divalidasi ulang dengan ETag, dan data dinamis tidak
  disimpan.
- Muat ulang mengurangi transfer dari 318 535 menjadi 14 987 byte, terutama karena aset `immutable`.

## 4. Kendala dan Penyelesaian

1. **Cache peramban mengaburkan "muat pertama".** Peramban bawaan yang dipakai untuk mengamati masih menyimpan aset dari
   sesi sebelumnya. Akibatnya muat "pertama" pun seluruhnya dari cache. Pengukuran diulang dengan konteks Chrome baru
   lewat Playwright, yang cache-nya kosong.
2. **Port 3100 dipakai proyek lain.** Uji E2E dijalankan dengan `TERA_PORT_E2E=3110`, tanpa menghentikan proses milik
   proyek lain.
3. **Tidak ada PR yang digabung dan tidak ada konflik di riwayat.** Hal ini dicatat apa adanya (2.3, 2.4). Langkah
   penyelesaian konflik dibuktikan di klon sekali pakai, bukan dengan merekayasa riwayat `main`.
4. **Node.js 26 bukan LTS.** Risikonya diterima karena versi yang sama dikunci di lokal, CI, dan Docker (1.4).
5. **Panel DevTools tidak dapat difoto otomatis.** Tangkapan layarnya masih [perlu diisi] (3.2).

## 5. Catatan Pemanfaatan AI

| Alat | Perintah utama | Bagian yang digunakan | Cara memverifikasi |
|---|---|---|---|
| Claude Code (Claude Opus 5.5) | Permintaan pengguna (asli, bahasa Inggris): "Write it for all modul please, and draft the tugas pendahuluan" | Skrip `amati-http.sh` dan `muat-ulang.cjs`, demonstrasi konflik di klon sekali pakai, pengumpulan versi dan pemeriksaan kebersihan, teks dokumen ini. | Setiap angka dan keluaran disalin dari berkas bukti hasil run hari ini, setelah penyamaran jalur lokal. Status LTS Node dibaca dari `process.release.lts`, bukan dari ingatan. Klon demonstrasi diperiksa dengan `git diff main` (hanya baris judul berubah) dan tidak pernah di-push. Pengukuran muat pertama diulang ketika cache peramban terbukti tidak kosong. |
