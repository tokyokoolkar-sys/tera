# Dokumen Teknis Modul 4: Next.js App Router

Nama/NIM   : [perlu diisi]
Repositori : https://github.com/tokyokoolkar-sys/tera
Versi Next.js dan mode Cache Components (aktif/tidak) : Next.js 16.5.3 (Turbopack), Cache Components **tidak aktif**

Ditulis 22 Desember 2026 untuk Tera. Dokumen ini menggantikan Dokumen Teknis Modul 4 yang dikumpulkan 23 Oktober 2026
untuk produk sebelumnya (HedgeHound).

Stack: React 19.3.1, TypeScript 5.9.3 (`strict`), Node.js 26.12.1. Semua bukti diambil hari ini pada build produksi commit
`763072d` dengan basis data uji `tera_test` dan akun seed sintetis. Berkasnya ada di
[`bukti/modul-04/`](bukti/modul-04/). Kode sertifikat dan id di bukti disamarkan menjadi `{kode-...}` dan `<id-...>`.

**Mengapa Cache Components tidak aktif.** Mode ini dicoba di branch lab `lab/cache-components` (commit `7d79cdd`, tidak
digabung). Build lulus, tetapi 16 dari 45 kasus di tabel status rute berubah dari 307 atau 404 menjadi 200
([`cache-components-status.diff`](bukti/modul-04/cache-components-status.diff)). Pengalihan pindah ke aliran RSC
(`NEXT_REDIRECT`), dan 404 menjadi soft 404 dengan `noindex`. Pemeriksaan kebocoran baru mencakup 3 dari 16 kasus itu. Pada
ketiganya nama kegiatan milik akun lain tidak muncul di HTML, tetapi cakupan itu belum cukup untuk menyimpulkan tidak ada
kebocoran ([`cache-components-kebocoran.txt`](bukti/modul-04/cache-components-kebocoran.txt)). Status HTTP adalah bagian
kontrak Tera: uji E2E, klien API, dan mesin pencari membacanya. Karena itu mode ini tidak diaktifkan. §2 menunjukkan
`loading.tsx` di dasbor menghasilkan 16 perubahan yang persis sama.

## 1. Peta Rute

| URL | Berkas di `src/app/` | Jenis rute | Isi halaman |
|---|---|---|---|
| `/` | `page.tsx` | Statis (○) | Beranda: penjelasan Tera dan kolom kode verifikasi |
| `/verifikasi` | `verifikasi/page.tsx` | Statis (○) | Formulir kode dan unggah berkas sertifikat |
| `/verifikasi/[kode]` | `verifikasi/[kode]/page.tsx`, `loading.tsx` | **Dinamis** (ƒ) | Hasil verifikasi publik: sah, dicabut, tidak terdaftar, atau masukan tidak sah |
| `/masuk` | `masuk/page.tsx` | Dinamis (ƒ), membaca `searchParams.kembali` | Formulir masuk |
| `/daftar` | `daftar/page.tsx` | Statis (○) | Formulir pendaftaran penerima |
| `/dasbor` | `dasbor/page.tsx` | Dinamis (ƒ) | Dasbor penerbit atau "Sertifikat saya" untuk penerima, sesuai peran |
| `/dasbor/kegiatan/baru` | `dasbor/kegiatan/baru/page.tsx` | Dinamis (ƒ) | Formulir kegiatan baru (penerbit) |
| `/dasbor/kegiatan/[id]` | `dasbor/kegiatan/[id]/page.tsx` | **Dinamis** (ƒ) | Detail kegiatan dan penerbitan sertifikat |
| `/dasbor/kegiatan/[id]/ubah` | `dasbor/kegiatan/[id]/ubah/page.tsx` | **Dinamis** (ƒ) | Ubah kegiatan |
| `/dasbor/kunci` | `dasbor/kunci/page.tsx` | Dinamis (ƒ) | Kunci tanda tangan Ed25519: rotasi dan pencabutan |
| `/dasbor/sertifikat/[id]` | `dasbor/sertifikat/[id]/page.tsx` | **Dinamis** (ƒ) | Detail sertifikat untuk penerbit atau penerimanya |
| URL lain | `not-found.tsx` | Statis (○ `/_not-found`) | Halaman 404 Tera |
| `/api/v1/...`, `/api/auth/[...all]`, `/api/health`, `/api/vitals` | 16 berkas `route.ts` | Dinamis (ƒ) | Route Handler (Modul 8 dan 9) |

Sebelas rute halaman, empat di antaranya punya segmen dinamis. Halaman dasbor dinamis karena membaca sesi dari header
permintaan. Potongan tabel rute dari `npm run build` pada commit `763072d`
([`verifikasi.txt`](bukti/modul-04/verifikasi.txt)):

```text
Route (app)
┌ ○ /
├ ○ /_not-found
├ ƒ /api/auth/[...all]
├ ƒ /api/health
├ ƒ /api/v1/kegiatan
│   ... (11 Route Handler /api/v1 lainnya)
├ ƒ /api/v1/verifikasi/[kode]
├ ƒ /api/vitals
├ ○ /daftar
├ ƒ /dasbor
├ ƒ /dasbor/kegiatan/[id]
├ ƒ /dasbor/kegiatan/[id]/ubah
├ ƒ /dasbor/kegiatan/baru
├ ƒ /dasbor/kunci
├ ƒ /dasbor/sertifikat/[id]
├ ƒ /masuk
├ ○ /verifikasi
└ ƒ /verifikasi/[kode]

ƒ Proxy (Middleware)
```

`Proxy (Middleware)` adalah `src/proxy.ts`, nama baru middleware di Next.js 16. Proxy menolak URL dengan pengodean persen
rusak (§3) dan mengalihkan tamu tanpa cookie sesi dari `/dasbor` ke `/masuk`. Pengalihan itu hanya optimistik; kontrol
akses sesungguhnya ada di setiap halaman (§3).

Status setiap rute untuk lima kondisi akun (tamu, cookie palsu, penerima, penerbit lain, pemilik) ada di
[`status-rute.tsv`](bukti/modul-04/status-rute.tsv): 45 kasus, redirect tidak diikuti, dibuat dengan
[`status-rute.mjs`](bukti/modul-04/status-rute.mjs).

## 2. Layout, Template, dan Berkas Khusus

### Pohon `src/app/` akhir

```text
src/app/
├── layout.tsx              root layout: <html>, font, kepala situs, <main>, kaki situs, pelapor Web Vitals
├── page.tsx
├── not-found.tsx           404 untuk seluruh aplikasi dan untuk notFound() dari halaman mana pun
├── error.tsx               batas galat ("use client") untuk semua segmen di bawah root
├── globals.css, favicon.ico
├── daftar/      page.tsx, form-daftar.tsx
├── masuk/       page.tsx, form-masuk.tsx
├── verifikasi/
│   ├── page.tsx, aksi.ts   (Server Action pemeriksaan berkas)
│   └── [kode]/
│       ├── page.tsx
│       └── loading.tsx     kerangka "Memeriksa tanda tangan dan status sertifikat…"
├── dasbor/
│   ├── page.tsx, aksi.ts   (Server Action kegiatan, sertifikat, kunci)
│   ├── kunci/page.tsx
│   ├── kegiatan/  baru/page.tsx, [id]/page.tsx, [id]/ubah/page.tsx
│   └── sertifikat/[id]/page.tsx
└── api/ ...                16 route.ts
```

Tidak ada `template.tsx` dan tidak ada layout bersarang. Alasannya di bawah, berdasarkan uji berikut.

### Uji layout vs template

Uji ini memakai perubahan sementara. Ditambahkan `src/app/dasbor/layout.tsx` dan `src/app/dasbor/template.tsx`. Keduanya
merender komponen klien kecil yang mencatat waktu ia dipasang (mount) dan punya satu kolom isian. Di build produksi, akun
Andi (penerbit) membuka `/dasbor`, mengisi kedua kolom, lalu mengeklik `<Link href="/dasbor/kunci">`
([`layout-template.cjs`](bukti/modul-04/layout-template.cjs), [`layout-template.tsv`](bukti/modul-04/layout-template.tsv)):

| Keadaan | URL | `layout.tsx` dipasang | Isian layout | `template.tsx` dipasang | Isian template |
|---|---|---|---|---|---|
| Sebelum klik | `/dasbor` | 14:58:12.420 UTC | "diketik di layout" | 14:58:12.421 UTC | "diketik di template" |
| Sesudah klik | `/dasbor/kunci` | **14:58:12.420 UTC** (sama) | **"diketik di layout"** (tetap) | **14:58:14.296 UTC** (baru) | **""** (kosong) |

Selama uji hanya ada satu permintaan dokumen (`/dasbor`). Perpindahan ke `/dasbor/kunci` terjadi di sisi klien, tanpa
memuat ulang halaman.

| Sebelum navigasi | Sesudah navigasi |
|---|---|
| ![Layout dan template sebelum navigasi](bukti/modul-04/layout-template-sebelum.png) | ![Layout dan template sesudah navigasi](bukti/modul-04/layout-template-sesudah.png) |

Ketiga berkas sementara lalu dihapus. `git status` dan build bersih sesudahnya dicatat di
[`verifikasi.txt`](bukti/modul-04/verifikasi.txt).

**Keputusan: tanpa layout dasbor dan tanpa template.**

- **Pemeriksaan sesi tidak boleh di layout.** Uji di atas menunjukkan layout dipertahankan saat navigasi. Panduan autentikasi
  Next.js (`node_modules/next/dist/docs/app/guides/authentication.md`, baris 1357) menyebut layout tidak dirender ulang pada
  navigasi karena partial rendering. Pemeriksaan sesi di layout tidak berjalan lagi saat pengguna pindah ke halaman
  berikutnya. Karena itu setiap halaman dasbor memanggil `wajibMasuk()` atau `wajibPenerbit()` dari `src/lib/dal.ts`
  sendiri, dan setiap layanan memfilter data berdasarkan pemiliknya.
- **Tidak ada UI bersama khusus dasbor.** Kepala dan kaki situs sudah ada di root layout. Bagian atas tiap halaman dasbor
  (peran, judul, tombol aksi) berbeda per halaman dan dibuat oleh komponen `KepalaHalaman`.
- **Template akan merugikan.** Template dipasang ulang di setiap navigasi, dan isiannya hilang (kolom template kosong pada uji
  di atas). Tidak ada keadaan dasbor yang perlu direset saat navigasi, jadi template hanya akan membuang isian formulir.

### `loading.tsx` dan `error.tsx`

Agar kedua keadaan dapat difoto, basis data dibuat tidak terjangkau dengan dua cara:

- **Basis data menggantung.** [`db-gantung.mjs`](bukti/modul-04/db-gantung.mjs) menerima koneksi TCP di port 5998 tetapi
  tidak pernah menjawab. Adapter Prisma tidak memakai batas waktu koneksi, jadi kueri menunggu terus dan kerangka
  `loading.tsx` tetap tampil.
- **Basis data menolak koneksi.** Port 5999 di build produksi. Di dev, port 5998 sesudah `db-gantung` dihentikan. Kueri
  gagal dan `error.tsx` menangkapnya.

Tangkapan layar dibuat dengan [`tangkap-kondisi.cjs`](bukti/modul-04/tangkap-kondisi.cjs) di
`/verifikasi/TERA-ABCD-EFGH-JKMN-PQRS`:

| | Mode dev (`next dev`) | Mode produksi (`next start`) |
|---|---|---|
| `loading.tsx` | ![loading dev](bukti/modul-04/loading-dev.png) | ![loading produksi](bukti/modul-04/loading-produksi.png) |
| `error.tsx` | ![error dev](bukti/modul-04/error-dev.png) | ![error produksi](bukti/modul-04/error-produksi.png) |

Pengamatan dari berkas `.txt` setiap tangkapan ([`loading-dev.txt`](bukti/modul-04/loading-dev.txt),
[`loading-produksi.txt`](bukti/modul-04/loading-produksi.txt), [`error-dev.txt`](bukti/modul-04/error-dev.txt),
[`error-produksi.txt`](bukti/modul-04/error-produksi.txt)):

- **Kerangka tampil dalam 207 ms (produksi) dan 560 ms (dev),** sebelum kueri selesai. Status dokumen 200 di kedua mode.
- **Dev dan produksi berbeda pada isi galat yang sampai ke peramban.** Di dev, konsol peramban memuat
  `PrismaClientKnownRequestError` lengkap, dan Next.js menampilkan lencana "1 Issue". Di produksi, konsol hanya memuat
  "Minified React error #441". Galat itu dibuat oleh `resolveErrorProd()` di klien RSC React; pesannya sengaja dihilangkan di
  build produksi. Halaman hanya menampilkan pesan umum dan `Kode rujukan: 2899987872`. Log server mencatat galat Prisma
  lengkap dengan `digest: '2899987872'` yang sama, jadi laporan pengguna dapat dicocokkan dengan log.
- **Kepala dan kaki situs tetap tampil saat galat.** `error.tsx` berada di root, jadi ia menggantikan isi `<main>` di bawah
  root layout dan tidak menggantikan layout itu sendiri.

**`loading.tsx` mengubah kode status galat.** Dengan `loading.tsx`, halaman tetap dijawab 200 walau basis data mati. Tanpa
`loading.tsx` (dihapus sementara lalu dibangun ulang), jawabannya 500. Isi yang tampil di peramban sama:
[`error-produksi-tanpa-loading.png`](bukti/modul-04/error-produksi-tanpa-loading.png)
([`.txt`](bukti/modul-04/error-produksi-tanpa-loading.txt): status dokumen 500).

| Jalur, basis data ditolak | Dengan `loading.tsx` | Tanpa `loading.tsx` |
|---|---|---|
| `/verifikasi/TERA-ABCD-EFGH-JKMN-PQRS` | 200 | 500 |
| `/verifikasi/bukan-kode` (tanpa kueri) | 200 | 200 |
| `/api/health` | 503 | 503 |
| `/api/v1/verifikasi/TERA-ABCD-EFGH-JKMN-PQRS` | 500 | 500 |

Sumber: [`db-mati-dengan-loading.tsv`](bukti/modul-04/db-mati-dengan-loading.tsv) dan
[`db-mati-tanpa-loading.tsv`](bukti/modul-04/db-mati-tanpa-loading.tsv), dibuat dengan [`db-mati.sh`](bukti/modul-04/db-mati.sh). Di kedua run, tidak ada respons yang memuat host atau
port basis data, kata `Prisma`, jejak tumpukan, `node_modules`, atau jalur folder lokal.

Penyebabnya: kerangka dari `loading.tsx` dikirim lebih dulu bersama header 200. Galat yang terjadi sesudahnya tidak dapat
lagi mengubah status.

**Penempatan.**

- `loading.tsx` hanya ada di `verifikasi/[kode]`. Halaman itu publik dan menunggu kueri serta pemeriksaan tanda tangan, dan
  hasilnya tidak bergantung pada kode status (status hasil diberikan oleh API `/api/v1/verifikasi/{kode}`).
- Di dasbor, `loading.tsx` sengaja tidak dipakai. Uji sementara dengan `src/app/dasbor/loading.tsx` mengubah 16 dari 45 kasus
  dari 307 atau 404 menjadi 200 ([`status-loading-dasbor.diff`](bukti/modul-04/status-loading-dasbor.diff)). Itu 16 kasus
  yang sama dengan lab Cache Components. Kasus tamu tanpa cookie tetap 307 karena dialihkan proxy sebelum halaman dirender.
- `error.tsx` di root menangkap galat semua segmen. Satu pesan cukup karena penyebab yang realistis sama: basis data atau
  layanan sedang terganggu.

## 3. Rute Dinamis dan Validasi params

Hasil [`uji-dinamis.mjs`](bukti/modul-04/uji-dinamis.mjs) pada build produksi
([`uji-dinamis.tsv`](bukti/modul-04/uji-dinamis.tsv)). Kolom curl berisi keluaran
`curl -s -o NUL -w "%{http_code}" [-H "cookie: <cookie>"] <url>` tanpa mengikuti redirect.

| URL | Akun | Hasil yang diharapkan | Hasil aktual | curl |
|---|---|---|---|---|
| `/verifikasi/{kode-sah}` | tamu | Sah | "Sertifikat ini asli dan masih berlaku." | 200 |
| `/verifikasi/{kode-dicabut}` | tamu | Asli tetapi dicabut | "Sertifikat ini asli, tetapi sudah dicabut oleh penerbitnya." | 200 |
| `/verifikasi/{kode-sah, huruf kecil}` | tamu | Dinormalkan, sah | "Sertifikat ini asli dan masih berlaku." | 200 |
| `/verifikasi/TERA-0000-0000-0000-0000` | tamu | Format benar, tidak terdaftar | "Kode ini tidak terdaftar di Tera." | 200 |
| `/verifikasi/bukan-kode` | tamu | Ditolak tanpa kueri basis data | "Masukan tidak dapat diperiksa." | 200 |
| `/verifikasi/TERA-%ZZ` | tamu | 400 | Teks "Permintaan tidak sah: URL memuat pengodean persen yang rusak." | 400 |
| `/verifikasi/%E0%A4%A` | tamu | 400 | Teks yang sama | 400 |
| `/api/v1/verifikasi/{kode-sah}` | tamu | 200 SAH | `status: "SAH"` | 200 |
| `/api/v1/verifikasi/TERA-0000-0000-0000-0000` | tamu | 404 | Problem Details 404 | 404 |
| `/api/v1/verifikasi/bukan-kode` | tamu | 400 | Problem Details 400 | 400 |
| `/api/v1/verifikasi/TERA-%ZZ` | tamu | 400 | Problem Details `permintaan-tidak-sah` | 400 |
| `/dasbor/kegiatan/<id-kegiatan-andi>` | Andi | Kegiatannya sendiri | Judul kegiatan | 200 |
| `/dasbor/kegiatan/<id-kegiatan-bunga>` | Andi | 404, sama dengan id yang tidak ada | Halaman tidak ditemukan | 404 |
| `/dasbor/kegiatan/3f6c1a2e-0000-4000-8000-000000000000` | Andi | 404 | Halaman tidak ditemukan | 404 |
| `/dasbor/kegiatan/bukan-uuid` | Andi | 404 tanpa kueri basis data | Halaman tidak ditemukan | 404 |
| `/dasbor/kegiatan/%ZZ` | Andi | 400 | Teks "Permintaan tidak sah…" | 400 |
| `/dasbor/kegiatan/<ID-KEGIATAN-ANDI, huruf besar>` | Andi | UUID tidak peka huruf | Judul kegiatan | 200 |
| `/dasbor/kegiatan/<id-kegiatan-andi>/ubah` | Andi | Formulir ubah | "Ubah kegiatan" | 200 |
| `/dasbor/kegiatan/<id-kegiatan-andi>/ubah` | Bunga | 404 | Halaman tidak ditemukan | 404 |

Kasus akses lain ada di [`status-rute.tsv`](bukti/modul-04/status-rute.tsv):

- Tamu dan cookie palsu → 307 ke `/masuk?kembali=…`.
- Penerima di halaman khusus penerbit → 307 ke `/dasbor?pesan=peran`.
- Dedi membuka sertifikat Citra → 404.
- `/dasbor/sertifikat/bukan-uuid` → 404.

Halaman 404 dasbor dijawab dengan status 404 dan judul "Halaman tidak ditemukan · Tera". Isinya dirender di peramban, dan
uji E2E `akses.spec.ts` ("Bunga membuka halaman kegiatan Andi → halaman 404") memeriksa teks yang tampil.

**Aturan validasi.**

1. **`params` selalu di-`await`.** Di Next.js 16, `params` adalah `Promise`. Contohnya
   `const { kode } = await params` di `verifikasi/[kode]/page.tsx` dan `const { id } = await params` di halaman dasbor.
2. **`[kode]`** melewati tiga tahap:
   - `dekodeSegmen()` mendekode sekali tanpa pernah melempar.
   - `normalkanKode()` membuang spasi dan mengubah ke huruf besar, lalu mengganti O→0 dan I/L→1 sesuai alfabet Crockford.
     Karena itu kode berhuruf kecil tetap sah.
   - Hasilnya dicocokkan dengan `POLA_KODE_SERTIFIKAT` (`TERA-` + 4×4 karakter Crockford).

   Kode yang tidak cocok langsung menjadi "Masukan tidak dapat diperiksa" tanpa kueri. Halaman ini memberi status 200 untuk
   semua hasil, karena hasil dialirkan sesudah kerangka `loading.tsx`, dan diberi `robots: { index: false }`. Kontrak status
   ada di API: 200 sah atau dicabut, 404 tidak terdaftar, 400 format salah.
3. **`[id]`** divalidasi oleh `pastikanId()` dengan `z.uuid()` sebelum kueri. Id yang bukan UUID menjadi `TIDAK_DITEMUKAN`, lalu
   `atau404()` memanggil `notFound()`. Kueri selalu memuat pemilik (`where: { id, penerbitId }` atau `filterAkses(aktor)`).
   Objek milik akun lain dan id yang tidak ada sama-sama menjadi 404, jadi keberadaan objek orang lain tidak bocor. 403 hanya
   dipakai untuk peran yang salah (di halaman: pengalihan dengan `pesan=peran`).
4. **Pengodean persen rusak ditolak di proxy.** Ini temuan saat menyusun tabel di atas. `/verifikasi/TERA-%ZZ`,
   `/verifikasi/%E0%A4%A`, dan `/api/v1/verifikasi/TERA-%ZZ` sebelumnya dijawab **500 `text/plain` "Internal Server Error"
   tanpa log**. Perbaikan v0.3 (`dekodeSegmen`) hanya menangani bentuk yang dikodekan dua kali (`%25E0%25A4%25A`). Penyebabnya
   dilacak di kode Next.js 16.5.3 (`node_modules/next/dist/server/`):
   - `base-server.js` baris 1067 menangkap `DecodeError`, memberi status 400, lalu merender halaman `/_error` milik Pages
     Router.
   - Status 400 tidak punya halaman statis (`STATIC_STATUS_PAGES = ['/500']`), dan proyek App Router tidak punya `/_error`
     (`pages-manifest.json` hanya memuat `/404` dan `/500`). Akibatnya `WrappedBuildError('missing required error
     components')` dilempar (baris 2111).
   - Galat jenis ini sengaja tidak dicatat (baris 2141), status diganti 500, dan `getFallbackErrorComponents()` di produksi
     mengembalikan `null` (`next-server.js` baris 1442). Hasil akhirnya teks polos (baris 2168).

   Perbaikan di commit `763072d`: `src/proxy.ts` memeriksa `decodeURIComponent(pathname)` sebelum rute dicocokkan dan
   menjawab 400. Respons berupa Problem Details untuk `/api/*` dan teks singkat untuk halaman. Matcher diperluas ke
   `/verifikasi/:path*` dan `/api/:path*`. Uji E2E baru gagal lebih dulu (500,
   [`url-rusak-sebelum.txt`](bukti/modul-04/url-rusak-sebelum.txt)), lalu lulus bersama seluruh E2E 22/22
   ([`url-rusak-sesudah.txt`](bukti/modul-04/url-rusak-sesudah.txt)). Tabel 45 kasus status rute tidak berubah, dan
   `/verifikasi` tetap statis (`x-nextjs-cache: HIT`).

## 4. Pembagian Server dan Client Components

Bawaan App Router adalah Server Component. `"use client"` hanya dipasang pada 12 dari 36 berkas `.tsx` di `src/`, yaitu
komponen yang memakai state, event handler, atau API peramban:

| Komponen/berkas | Jenis | Alasan teknis |
|---|---|---|
| `app/error.tsx` | Client | Next.js mewajibkan batas galat berupa Client Component. Tombol "Coba lagi" memanggil prop `retry()` lewat `onClick`. |
| `app/masuk/form-masuk.tsx`, `app/daftar/form-daftar.tsx` | Client | `onSubmit`, galat per kolom di `useState`, `useTransition`. Memanggil klien Better Auth di peramban, lalu `router.push()`. |
| `components/form-verifikasi.tsx` | Client | Kolom kode dengan `onChange`, validasi format sebelum navigasi (tanpa permintaan ke server), `router.push()` ke `/verifikasi/[kode]`. |
| `components/form-berkas.tsx` | Client | Membaca berkas pilihan pengguna dengan `File.text()` di peramban, lalu mengirim teksnya ke Server Action `periksaBerkasAksi`. |
| `components/form-kegiatan.tsx`, `form-sertifikat.tsx` | Client | `useActionState` untuk menampilkan galat validasi dari Server Action tanpa memuat ulang halaman. |
| `components/form-tindakan.tsx` | Client | Konfirmasi hapus, cabut, rotasi kunci, dan kirim ulang notifikasi: `useActionState`, `useState` untuk kotak konfirmasi, `onChange` dan `onClick`. |
| `components/kirim-ulang-verifikasi.tsx` | Client | `onClick` dan `useState` (mengirim, terkirim, galat). Klien Better Auth dimuat dengan `import()` saat tombol diklik. |
| `components/area-akun.tsx` | Client | Tautan Masuk/Dasbor/Keluar sesuai sesi (`useSesi`), tombol Keluar (`onClick`, `useTransition`). Membuat halaman statis tetap statis. |
| `components/tautan-nav.tsx` | Client | `usePathname()` untuk menandai tautan aktif. |
| `components/lapor-vitals.tsx` | Client | `useReportWebVitals` dan `navigator.sendBeacon` (Modul 14). |
| `app/layout.tsx`, `components/site-header.tsx`, `site-footer.tsx` | Server | Kerangka statis. Bagian interaktifnya (`AreaAkun`, `TautanNav`) adalah pulau klien di dalamnya. |
| Semua `page.tsx` | Server | Mengambil data lewat DAL dan layanan (Prisma, kunci terbungkus AES-256-GCM, verifikasi Ed25519). Kode dan rahasianya tidak boleh sampai ke peramban. Data diteruskan ke klien hanya sebagai props yang sudah diringkas. |
| `components/hasil-verifikasi.tsx`, `kepala-halaman.tsx`, `app/not-found.tsx`, `verifikasi/[kode]/loading.tsx` | Server | Hanya menampilkan props, tanpa state atau event. |

Modul yang hanya boleh berjalan di server diberi `import "server-only"`: `src/lib/db.ts`, `src/lib/data/sumber-verifikasi.ts`,
dan `src/lib/data/tampil-verifikasi.ts`. Tera tidak punya `lib/data.ts`; padanannya adalah `src/lib/data/`.

### Uji impor modul server-only dari Client Component

Uji ini memakai perubahan sementara. `components/form-verifikasi.tsx` (`"use client"`) diberi
`import { sumberVerifikasi } from "@/lib/data/sumber-verifikasi"`. `npm run build` gagal dengan kode keluar 1
([`server-only.txt`](bukti/modul-04/server-only.txt)):

```text
> Build error occurred
Error: Turbopack build failed with 12 errors:
./src/lib/data/sumber-verifikasi.ts:1:1
Error: You're importing a module that depends on "server-only" into a React Client Component module. This API is only
available in Server Components but one of its parents is marked with "use client", so this module is also a Client Component.
> 1 | import "server-only";
...
  Client Component Browser:
    ./src/lib/data/sumber-verifikasi.ts [Client Component Browser]
    ./src/components/form-verifikasi.tsx [Client Component Browser]
...
kode keluar: 1
```

Dari 12 galat itu:

- Empat berasal dari `server-only`: dua di `sumber-verifikasi.ts` dan dua di `db.ts`, yang ikut terseret lewat impor.
- Tujuh adalah `Module not found: Can't resolve 'dns' | 'fs' | 'net' | 'tls' | 'util/types'` dari driver `pg`, karena modul
  Node itu tidak ada di peramban.
- Satu adalah `Code generation for chunk item errored` untuk `form-verifikasi.tsx`: bundel klien tidak dapat memuat modul
  eksternal `node:module`.

Jadi kode akses basis data tidak dapat masuk ke bundel klien, bahkan tanpa sengaja. Perubahan dikembalikan dengan
`git checkout`.

## 5. Verifikasi

Sesudah semua perubahan sementara dikembalikan ([`verifikasi.txt`](bukti/modul-04/verifikasi.txt), commit `763072d`):

```text
$ git status --short   (kosong = bersih)
$ npx tsc --noEmit
kode keluar: 0
$ npm run lint
kode keluar: 0
$ npm run build
✓ Compiled successfully in 324ms
✓ Generating static pages using 19 workers (16/16) in 163ms
kode keluar: 0
```

Selain itu, uji E2E 22/22 lulus pada commit yang sama ([`url-rusak-sesudah.txt`](bukti/modul-04/url-rusak-sesudah.txt)).

## 6. Kendala dan Penyelesaian

1. **URL dengan `%` rusak menjadi 500 tanpa log.** Masalah ini ditemukan saat menyusun tabel §3. Penyebabnya dilacak sampai
   ke kode Next.js, dan perbaikannya dibuat dengan uji lebih dulu (§3 aturan 4). Perbaikan v0.3 ternyata hanya menutup satu
   bentuk URL.
2. **Penanda teks palsu di uji rute dinamis.** Run pertama mencari teks "Halaman tidak ditemukan" di HTML. Teks itu ada di
   setiap halaman, karena batas not-found ikut dikirim di payload RSC, jadi semua kasus tampak 404. Penanda diganti menjadi
   isi `<h1>` atau `<title>`. Run pertama juga mencetak satu UUID berhuruf besar tanpa disamarkan; penyamaran untuk bentuk itu
   ditambahkan sebelum bukti disalin.
3. **Positif palsu di pemeriksaan kebocoran.** Pola jalur Windows `E:\\` dicocokkan tanpa membedakan huruf besar dan kecil.
   Akibatnya pola itu cocok dengan baris RSC `\ne:\"LoadingBoundaryProvider\"`. Pola diganti menjadi huruf drive besar
   diikuti `\`, `\\`, atau `/` lalu huruf. Pola baru diuji pada contoh positif (`E:\a`, `E:\\a`, `C:/U`) dan negatif (baris
   RSC), lalu kedua run basis data mati diulang. Hasil lama tidak dipakai.
4. **`tsc` gagal sesudah mutasi layout dikembalikan.** `.next/types/validator.ts` dari build bermutasi masih merujuk
   `dasbor/layout.js` yang sudah dihapus ([`verifikasi-tsc-basi.txt`](bukti/modul-04/verifikasi-tsc-basi.txt)). Build bersih
   membuat ulang berkas itu, dan ketiga pemeriksaan diulang dengan hasil 0 (§5). Pelajaran: sesudah mengembalikan mutasi
   rute, jalankan build sebelum `tsc`.
5. **Membuat `loading.tsx` terlihat cukup lama.** Kueri lokal selesai dalam milidetik. Server TCP tiruan yang tidak pernah
   menjawab membuat kerangka tetap tampil tanpa mengubah kode aplikasi.
6. **Tangkapan layar dev tidak boleh memuat jalur lokal.** Overlay galat Next.js menampilkan jalur absolut. Tangkapan diambil
   tanpa membuka overlay (hanya lencana "1 Issue"), dan isi galat dev dikutip dari konsol yang sudah dipotong.

## 7. Catatan Pemanfaatan AI

| Alat | Perintah utama | Bagian yang digunakan | Cara memverifikasi |
|---|---|---|---|
| Claude Code (Claude Opus 5.5) | Permintaan pengguna (asli, bahasa Inggris): "Write it for all modul please, and draft the tugas pendahuluan", lalu "Keep Cache Components off and write DT4 and DT9" | Perbaikan `src/proxy.ts` dan uji E2E-nya (commit `763072d`). Pelacakan penyebab 500 di kode Next.js. Uji sementara layout/template, `loading.tsx` dasbor, impor server-only, dan basis data mati. Skrip di `bukti/modul-04/`. Teks dokumen ini. Branch lab Cache Components dibuat pada sesi yang sama. | Setiap angka dan pesan disalin dari berkas bukti run hari ini. Uji E2E perbaikan proxy gagal lebih dulu (500), lalu lulus, dan E2E 22/22. Penyebab 500 dicocokkan dengan baris kode Next.js yang dikutip dan dengan `pages-manifest.json` build. Pola kebocoran diuji pada contoh positif dan negatif. Setiap perubahan sementara dikembalikan, lalu `git status`, `tsc`, lint, dan build diperiksa (§5). Pemetaan 12 berkas klien dicocokkan dengan hook dan event di tiap berkas. |
