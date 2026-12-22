# Dokumen Teknis Modul 2 — HTML Semantik, Tailwind CSS, dan Aksesibilitas

Nama/NIM   : [perlu diisi]
Repositori : https://github.com/tokyokoolkar-sys/tera

Ditulis 22 Desember 2026 untuk Tera (produk praktikum sejak pergantian proyek; Dokumen Teknis Modul 2 belum
pernah dikumpulkan). Semua angka diukur dari DOM hasil render build produksi lokal (`next start`,
`http://localhost:3000`) dengan data sintetis, bukan dari kode sumber. Bukti di
[`bukti/modul-02/`](bukti/modul-02/). Audit menemukan tiga cacat nyata; ketiganya diperbaiki di commit yang sama
dengan dokumen ini dan diukur ulang (§3).

## 1. Struktur Semantik

Kerangka bersama di `src/app/layout.tsx`: tautan "Lewati ke isi utama", `SiteHeader` (`header` + `nav`), `main
id="isi"`, dan `SiteFooter` (`footer`). Atribut `lang="id"` dipasang di `<html>`, dan setiap halaman punya
`<title>` sendiri lewat `metadata` ("Masuk · Tera", "Dasbor · Tera", …).

Landmark per halaman, dibaca dari DOM ter-render oleh skrip audit
([`audit-a11y.json`](bukti/modul-02/audit-a11y.json)):

| Halaman | banner | navigation | main | region (section berlabel) | contentinfo |
|---|---|---|---|---|---|
| Beranda `/` | `header` | `nav` "Navigasi utama" | `main` | "Cara kerja", "Apa yang tertangkap" | `footer` |
| Verifikasi `/verifikasi` | `header` | `nav` "Navigasi utama" | `main` | "Dengan kode", "Dengan berkas" | `footer` |
| Hasil `/verifikasi/{kode}` | `header` | `nav` "Navigasi utama" | `main` | judul hasil (mis. "Sertifikat ini asli dan masih berlaku.") | `footer` |
| Masuk `/masuk` | `header` | `nav` "Navigasi utama" | `main` | — | `footer` |
| Dasbor `/dasbor` (penerbit) | `header` | `nav` "Navigasi utama" | `main` | "Sertifikat terbaru", "Kegiatan" | `footer` |
| Buat kegiatan `/dasbor/kegiatan/baru` | `header` | `nav` "Navigasi utama" | `main` | — | `footer` |

`section` hanya menjadi landmark *region* bila punya label; Tera memberi label lewat `aria-labelledby` yang
menunjuk judul bagiannya (mis. `<section aria-labelledby="cara-kerja">` di `src/app/page.tsx:61`).

**Hierarki judul** (sesudah perbaikan): setiap halaman tepat satu `h1`, dan tidak ada lompatan tingkat di keenam
halaman (pemeriksaan otomatis `lompat` kosong).

```
Beranda
h1 Sertifikat yang dapat dibuktikan, bukan sekadar dipercaya.
├── h2 Periksa sertifikat
├── h2 Cara kerja
│   ├── h3 Penerbit menerbitkan
│   ├── h3 Penerima menyimpan
│   └── h3 Siapa pun memeriksa
└── h2 Apa yang tertangkap

Verifikasi                         Dasbor
h1 Verifikasi sertifikat           h1 Dasbor penerbit
├── h2 Dengan kode                 ├── h2 Sertifikat terbaru
└── h2 Dengan berkas               └── h2 Kegiatan
    └── h3 <hasil pemeriksaan berkas>
```

Elemen semantik lain yang dipakai: `ol` untuk tiga langkah "Cara kerja", `table` dengan `th scope` untuk
perbandingan dan daftar sertifikat, `dl`/`dt`/`dd` untuk pasangan label–nilai (rincian sertifikat, ringkasan
dasbor), `time` tidak dipakai karena tanggal ditampilkan sebagai teks terformat.

Tangkapan layar panel Accessibility DevTools: **[perlu diisi]** (diambil manual; isi tabel di atas berasal dari
DOM ter-render dan tidak bergantung pada tangkapan layar itu).

## 2. Tata Letak Responsif

Tangkapan layar halaman penuh pada tiga lebar yang diminta (build produksi, Chrome):

| | 360 px | 768 px | 1280 px |
|---|---|---|---|
| Beranda | ![Beranda 360](bukti/modul-02/beranda-360.jpg) | ![Beranda 768](bukti/modul-02/beranda-768.jpg) | ![Beranda 1280](bukti/modul-02/beranda-1280.jpg) |
| Dasbor penerbit | ![Dasbor 360](bukti/modul-02/dasbor-360.jpg) | ![Dasbor 768](bukti/modul-02/dasbor-768.jpg) | ![Dasbor 1280](bukti/modul-02/dasbor-1280.jpg) |

Gulir samping diukur di keenam halaman pada ketiga lebar: `document.documentElement.scrollWidth` selalu sama
dengan `clientWidth` (360, 768, 1280), jadi **tidak ada halaman yang bergulir ke samping**.

Perbedaan yang terlihat:

- **360 px**: semua bagian satu kolom; kartu "Periksa sertifikat" turun ke bawah teks pembuka; ringkasan dasbor
  menjadi kisi 2×2; tabel "Apa yang tertangkap" dan tabel sertifikat bergulir di dalam kotaknya sendiri, bukan
  seluruh halaman.
- **768 px**: beranda dua kolom (teks + kartu verifikasi), "Cara kerja" tiga kolom, ringkasan dasbor empat kolom
  sebaris; daftar sertifikat dan daftar kegiatan dasbor masih bertumpuk.
- **1280 px**: lebar isi dibatasi `max-w-6xl` (72 rem) di tengah; dasbor menampilkan tabel sertifikat dan daftar
  kegiatan berdampingan.

Kelas Tailwind dan alasannya:

| Kelas | Berkas | Alasan |
|---|---|---|
| `md:grid-cols-[1.15fr_0.85fr]` | `src/app/page.tsx:35` | Pembuka beranda: teks sedikit lebih lebar daripada kartu verifikasi; di bawah `md` satu kolom |
| `md:grid-cols-3` | `src/app/page.tsx:66` | Tiga langkah "Cara kerja" sejajar bila ruang cukup |
| `grid-cols-2 md:grid-cols-4` | `src/app/dasbor/page.tsx:49` | Empat angka ringkasan: 2×2 di ponsel agar angka tetap besar, sebaris di layar lebar |
| `lg:grid-cols-[1.5fr_1fr]` + `min-w-0` | `src/app/dasbor/page.tsx:77-78` | Tabel sertifikat dan daftar kegiatan berdampingan mulai `lg`. `min-w-0` mencegah anak grid melebar mengikuti lebar minimum tabel (cacat halaman bergulir samping di Milestone 1, diperbaiki di `1d856fd`) |
| `overflow-x-auto` + `min-w-[34rem]` | `src/components/tabel-sertifikat.tsx:27-28` | Tabel tidak dipaksa menyempit sampai kolomnya terpotong; ia bergulir di wadahnya sendiri |
| `flex flex-wrap` | `src/components/site-header.tsx:8`, `src/app/page.tsx:45` | Navigasi dan pasangan tombol turun ke baris berikutnya di layar sempit, bukan meluap |
| `text-4xl md:text-6xl` | `src/app/page.tsx:38` | Judul besar dikecilkan di ponsel agar tidak lebih dari empat baris |
| `mx-auto max-w-6xl px-5` | semua halaman | Panjang baris dibatasi di layar lebar; padding tepi 1,25 rem di layar sempit |
| `sr-only focus:not-sr-only focus:fixed …` | `src/app/layout.tsx:27` | Tautan lewati tersembunyi sampai mendapat fokus papan ketik |

Pendekatan *mobile-first*: gaya dasar untuk layar sempit, varian `sm:` / `md:` / `lg:` menambah kolom saat ruang
tersedia. `flex` dipakai untuk deretan satu dimensi (navigasi, tombol); `grid` untuk tata letak dua dimensi
(kolom halaman, ringkasan dasbor).

## 3. Audit Aksesibilitas

### 3.1 Lighthouse (kategori Accessibility)

Lighthouse 13.9.1, emulasi seluler bawaan, Chrome 159 headless. Ringkasan:
[`lighthouse.txt`](bukti/modul-02/lighthouse.txt); laporan halaman hasil:
[sebelum (JSON)](bukti/modul-02/lighthouse-hasil-sebelum.json), [sesudah (HTML)](bukti/modul-02/lighthouse-hasil-sesudah.html).

| Halaman | Sebelum | Audit gagal (sebelum) | Sesudah |
|---|---:|---|---:|
| `/` | 100 | `label-content-name-mismatch` (bobot 0) | 100, tanpa audit gagal |
| `/verifikasi` | 100 | `label-content-name-mismatch` (bobot 0) | 100, tanpa audit gagal |
| `/verifikasi/{kode}` | **91** | `definition-list`, `dlitem` (bobot 7 masing-masing), `label-content-name-mismatch` | 100, tanpa audit gagal |
| `/masuk` | 100 | `label-content-name-mismatch` (bobot 0) | 100, tanpa audit gagal |

Halaman dasbor tidak diaudit Lighthouse dalam putaran ini karena membutuhkan sesi; halaman itu diaudit dengan
axe-core di dalam sesi yang sudah masuk (§3.2). Bukti Milestone 1 (tag `v0.1`) mencatat
skor 100 di halaman hasil; baris "Sidik jari kunci publik" dengan pembungkus `div` bersarang baru masuk di commit
`5e733d1` (v0.3 bagian 1), sesuai `git log -S"Sidik jari kunci publik" -- src/components/hasil-verifikasi.tsx`.

### 3.2 axe-core

axe-core 4.14.1 disuntikkan ke halaman lewat Playwright, aturan bertanda `wcag2a`, `wcag2aa`, `wcag21a`,
`wcag21aa`, `wcag22aa`, dan `best-practice`. Dasbor dan buat kegiatan diuji dalam sesi Andi (PENERBIT).
Hasil mentah: [sebelum](bukti/modul-02/audit-a11y-sebelum.json), [sesudah](bukti/modul-02/audit-a11y.json).

| Halaman | Pelanggaran sebelum | Pelanggaran sesudah | Aturan lulus (sesudah) |
|---|---|---:|---:|
| `/` | `label-content-name-mismatch` (serious) | 0 | 48 |
| `/verifikasi` | `label-content-name-mismatch` (serious) | 0 | 41 |
| `/verifikasi/{kode}` | `definition-list`, `dlitem` (serious); `label-content-name-mismatch` (serious); `page-has-heading-one` (moderate) | 0 | 40 |
| `/masuk` | `label-content-name-mismatch` (serious) | 0 | 42 |
| `/dasbor` | `label-content-name-mismatch` (serious) | 0 | 46 |
| `/dasbor/kegiatan/baru` | `label-content-name-mismatch` (serious) | 0 | 41 |

**Perbaikan**

| Temuan | Penyebab | Perbaikan |
|---|---|---|
| `label-content-name-mismatch` di semua halaman (WCAG 2.5.3 *Label in Name*) | Tautan logo memakai `aria-label="Tera, ke beranda"`, sedangkan teks terlihatnya adalah monogram "T" ditambah "Tera"; nama aksesibel tidak memuat teks terlihat apa adanya, sehingga pengguna kendali suara yang mengucapkan "klik Tera" bisa gagal | `aria-label` dihapus; nama dibentuk dari isi: "Tera" terlihat + `<span class="sr-only">, ke beranda</span>`. Monogram tetap `aria-hidden` (`src/components/site-header.tsx`) |
| `definition-list`, `dlitem` di halaman hasil (WCAG 1.3.1) | Baris sidik jari dibungkus `div.sm:col-span-2 > div > dt/dd` (dua tingkat `div`) dan berisi `<p>` di dalam `dl`; HTML hanya mengizinkan satu tingkat `div` berisi `dt` lalu `dd` | `Baris` menerima `lebar` (kelas `sm:col-span-2` pada pembungkusnya sendiri) dan `catatan` yang dirender sebagai `<dd>` kedua (`src/components/hasil-verifikasi.tsx`) |
| `page-has-heading-one` di halaman hasil | `HasilVerifikasi` selalu memakai `h2`, padahal di `/verifikasi/[kode]` ia satu-satunya judul halaman | Tingkat judul menjadi prop wajib `judul`: `h1` di halaman hasil, `h3` di dalam bagian "Dengan berkas" yang sudah ber-`h2` |

### 3.3 Papan ketik

Diuji dengan menekan Tab dari awal beranda (Playwright, Chrome 1280 px), membaca elemen yang aktif dan gaya
`outline`-nya:

| Tab ke- | Elemen | Fokus terlihat |
|---:|---|---|
| 1 | Tautan "Lewati ke isi utama" (muncul di pojok kiri atas) | ya, garis 2 px warna `ember` |
| 2 | Tautan logo "Tera, ke beranda" | ya |
| 3–4 | Navigasi "Verifikasi", "Masuk" | ya |
| 5–6 | Tombol tautan "Terbitkan sertifikat", "Periksa berkas" | ya |
| 7 | Kolom "Kode sertifikat" | ya |
| 8 | Tombol "Periksa keaslian" | ya |
| 9 | Fokus keluar dari dokumen (footer tidak memuat tautan), lalu kembali ke nomor 1 | — |

Urutan fokus mengikuti urutan visual, dan tidak ada elemen interaktif yang terlewat atau terjebak.

| Fokus pada tautan lewati | Fokus pada tautan logo |
|---|---|
| ![Fokus tautan lewati](bukti/modul-02/fokus-lewati.jpg) | ![Fokus tautan logo](bukti/modul-02/fokus-logo.jpg) |

Uji tambahan:

- **Tautan lewati.** Sebelum perbaikan, Tab lalu Enter mengubah URL menjadi `#isi` tetapi `document.activeElement`
  tetap `body`, jadi pembaca layar tidak dipindahkan ke isi utama. Sesudah `main` diberi `tabIndex={-1}`
  (`src/app/layout.tsx`), elemen aktif menjadi `main#isi`, dan Tab berikutnya jatuh pada "Terbitkan sertifikat",
  elemen pertama di isi utama. `focus-visible:outline-none` pada `main` mencegah seluruh isi halaman dibingkai.
- **Verifikasi tanpa tetikus.** Di `/verifikasi`, kode sertifikat diketik dalam huruf kecil lalu Enter: halaman
  pindah ke `/verifikasi/{kode}` dan menampilkan "Sertifikat ini asli dan masih berlaku.".
- **Formulir.** Kolom yang salah diberi `aria-invalid`, dan galatnya terhubung lewat `aria-describedby` ke
  `#<kolom>-galat` yang ber-`role="alert"` (`src/components/ui/field.tsx`; uji galat di Dokumen Teknis Modul 5, §3).

Pembaca layar (NVDA/VoiceOver) tidak diuji dalam putaran ini.

## 4. Kendala dan Penyelesaian

| Kendala | Penyelesaian |
|---|---|
| Lighthouse memberi skor 100 di empat halaman walau `label-content-name-mismatch` gagal, karena audit itu berbobot 0 | axe-core dijalankan terpisah dengan aturan WCAG 2.x A/AA dan *best-practice*; temuan berbobot 0 tetap diperbaiki |
| Skor halaman hasil turun dari 100 (Milestone 1) ke 91 tanpa ada yang menyadari | Penyebabnya baris sidik jari yang ditambahkan kemudian; diperbaiki, dan audit ini sekarang dapat diulang dengan skrip yang sama |
| Tangkapan layar pertama "fokus tautan lewati" diambil setelah Enter, sehingga tautan sudah tidak terlihat | Diambil ulang tepat setelah Tab pertama dan kedua |
| Kode sertifikat untuk halaman hasil harus sah dan milik data sintetis | Diambil dari basis data pengembangan (sertifikat seed berstatus TERBIT); di dokumen ditulis `{kode}` |
| Setelah judul hasil menjadi `h1`, dua uji E2E gagal: `getByText("Sertifikat ini asli dan masih berlaku.")` menemukan dua elemen, yaitu judul dan `#__next-route-announcer__` (`role="alert"`). Pengumum rute Next.js kini membacakan judul hasil saat navigasi sisi klien, efek baik dari perbaikan | Tiga asersi di `tests/e2e/penerbit.spec.ts` dan `verifikasi.spec.ts` diganti `getByRole("heading", { level: 1, name: … })`, sekaligus menjaga perbaikan judul; E2E kembali 16/16 lulus |
| Placeholder `TERA-XXXX-XXXX-XXXX-XXXX` terpotong pada lebar 360 px | Terbuka, kosmetik: label dan petunjuk di bawah kolom tetap terbaca, dan kolom menerima kode utuh |

## 5. Catatan Pemanfaatan AI

| Alat | Perintah utama | Bagian yang digunakan | Cara memverifikasi |
|---|---|---|---|
| Claude Code (Claude Opus 5.5) | Permintaan pengguna (asli, bahasa Inggris): "Write it for all modul please, and draft the tugas pendahuluan" | Skrip audit Playwright + axe-core (di luar repositori), tiga perbaikan aksesibilitas di `site-header.tsx`, `hasil-verifikasi.tsx`, `layout.tsx`, dan teks dokumen ini | Audit dijalankan sebelum dan sesudah perbaikan pada build produksi; Lighthouse dijalankan ulang (91 → 100); typecheck dan lint bersih, `npm test` 194/194 dan E2E 16/16 lulus; tangkapan layar dibuka satu per satu |
