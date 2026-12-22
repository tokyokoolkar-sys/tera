# Bukti Milestone 1 (v0.1): antarmuka, aksesibilitas, dan validasi klien

Bukti untuk Tugas 1 Pengembangan Aplikasi Web ("Antarmuka Web Responsif dan Aksesibel"), tag
[`v0.1`](https://github.com/tokyokoolkar-sys/tera/tree/v0.1) (commit `0a8dd32`).

> **Catatan waktu.** Produk ini berganti dari repository sebelumnya ke Tera dengan izin dosen. Kode v0.1 tidak
> diubah; tag `v0.1` tidak dipindahkan. Tangkapan layar dan laporan Lighthouse di bawah dibuat pada
> **19 Desember 2026** dari ekspor bersih tag `v0.1`, lalu ditambahkan ke cabang `main` sebagai bukti susulan.

## Peta bukti

| Ketentuan Tugas 1 | Bukti |
|---|---|
| Minimal tiga halaman yang saling terkait | Lima halaman: beranda `/`, verifikasi `/verifikasi`, hasil verifikasi `/verifikasi/[kode]`, dasbor penerbit `/dasbor`, masuk `/masuk` ([tangkapan layar](#tangkapan-layar-tiga-ukuran)) |
| Minimal lima komponen reusable | `Tombol`, `KolomTeks`/`KolomPilihan`/`KolomArea`, `StatusCap`, `Lencana`, `KepalaHalaman`, `HasilVerifikasi`, `TautanNav` (`src/components/` pada tag `v0.1`) |
| Formulir dengan validasi sisi klien dan pesan galat yang jelas | Formulir penerbitan sertifikat dan formulir masuk, skema Zod yang sama dengan server ([bukti](#validasi-sisi-klien)) |
| Responsif di ponsel, tablet, desktop | [Tangkapan layar tiga ukuran](#tangkapan-layar-tiga-ukuran), dengan satu cacat di `/dasbor` pada lebar ponsel ([temuan](#temuan-dari-tangkapan-layar)) |
| Lighthouse Accessibility minimal 85 beserta kondisinya | Skor 100 di kelima halaman, seluler dan desktop ([laporan](#lighthouse-accessibility)) |
| README | [`README.md` pada tag `v0.1`](https://github.com/tokyokoolkar-sys/tera/blob/v0.1/README.md): nama, masalah, pengguna, fitur awal, teknologi, struktur, cara menjalankan |

## Lighthouse Accessibility

### Kondisi pengujian

| Kondisi | Nilai |
|---|---|
| Alat | Lighthouse CLI 13.9.1 (`npx lighthouse@13.9.1`) |
| Mode | Navigation (bawaan CLI), hanya kategori Accessibility |
| Perangkat yang diemulasikan | Seluler: emulasi bawaan Lighthouse 412×823. Desktop: `--preset=desktop`, 1350×940 |
| Peramban | Google Chrome 158.0.8127.109, headless (`--headless=new`), profil sementara |
| Aplikasi | Ekspor bersih tag `v0.1`, `next build` lalu `next start` (mode produksi) di `http://localhost:3101` |
| Mesin | Windows 11, waktu uji 19 Desember 2026 sekitar 17.12 WIB |
| Halaman yang diuji | `/`, `/verifikasi`, `/verifikasi/TERA-5V14-E4RJ-JC22-F0J5`, `/dasbor`, `/masuk` |

Kode sertifikat contoh v0.1 dibangkitkan ulang setiap kali server dijalankan (data tiruan, ditandatangani
sungguhan). Kode di atas berasal dari proses server yang sama dengan tangkapan layar di bawah.

### Hasil

| Halaman | Seluler | Desktop | Laporan |
|---|---|---|---|
| Beranda `/` | 100 | 100 | [seluler](milestone-1/lighthouse/beranda-mobile.html) · [desktop](milestone-1/lighthouse/beranda-desktop.html) |
| Verifikasi `/verifikasi` | 100 | 100 | [seluler](milestone-1/lighthouse/verifikasi-mobile.html) · [desktop](milestone-1/lighthouse/verifikasi-desktop.html) |
| Hasil verifikasi `/verifikasi/[kode]` | 100 | 100 | [seluler](milestone-1/lighthouse/hasil-mobile.html) · [desktop](milestone-1/lighthouse/hasil-desktop.html) |
| Dasbor `/dasbor` | 100 | 100 | [seluler](milestone-1/lighthouse/dasbor-mobile.html) · [desktop](milestone-1/lighthouse/dasbor-desktop.html) |
| Masuk `/masuk` | 100 | 100 | [seluler](milestone-1/lighthouse/masuk-mobile.html) · [desktop](milestone-1/lighthouse/masuk-desktop.html) |

Tidak ada audit berbobot yang gagal di sepuluh laporan. Berkas laporan adalah HTML Lighthouse asli; unduh lalu
buka di peramban (GitHub menampilkannya sebagai teks). Lighthouse hanya memeriksa hal yang dapat diotomatisasi;
navigasi papan ketik dan pembaca layar tidak diuji dalam putaran ini.

## Tangkapan layar tiga ukuran

Seluruh halaman (bukan hanya layar pertama), rasio piksel 1. Ponsel 390×844, tablet 820×1180, desktop 1440×900.

| Halaman | Ponsel | Tablet | Desktop |
|---|---|---|---|
| Beranda | [beranda-ponsel](milestone-1/beranda-ponsel.webp) | [beranda-tablet](milestone-1/beranda-tablet.webp) | [beranda-desktop](milestone-1/beranda-desktop.webp) |
| Verifikasi | [verifikasi-ponsel](milestone-1/verifikasi-ponsel.webp) | [verifikasi-tablet](milestone-1/verifikasi-tablet.webp) | [verifikasi-desktop](milestone-1/verifikasi-desktop.webp) |
| Hasil verifikasi | [hasil-verifikasi-ponsel](milestone-1/hasil-verifikasi-ponsel.webp) | [hasil-verifikasi-tablet](milestone-1/hasil-verifikasi-tablet.webp) | [hasil-verifikasi-desktop](milestone-1/hasil-verifikasi-desktop.webp) |
| Dasbor | [dasbor-ponsel](milestone-1/dasbor-ponsel.webp) | [dasbor-tablet](milestone-1/dasbor-tablet.webp) | [dasbor-desktop](milestone-1/dasbor-desktop.webp) |
| Masuk | [masuk-ponsel](milestone-1/masuk-ponsel.webp) | [masuk-tablet](milestone-1/masuk-tablet.webp) | [masuk-desktop](milestone-1/masuk-desktop.webp) |

Beranda pada ponsel dan desktop:

<p>
  <img src="milestone-1/beranda-ponsel.webp" alt="Beranda Tera v0.1 pada lebar ponsel 390 piksel" width="220">
  <img src="milestone-1/beranda-desktop.webp" alt="Beranda Tera v0.1 pada lebar desktop 1440 piksel" width="560">
</p>

### Temuan dari tangkapan layar

Setiap gambar dibuka dan ukurannya diperiksa. Kode v0.1 tidak diperbaiki; temuan dicatat apa adanya.

| Halaman dan ukuran | Temuan | Penyebab |
|---|---|---|
| `/dasbor`, ponsel 390 px | **Cacat.** Halaman lebih lebar dari layar (gambar 564 px) sehingga bergulir ke samping; kolom status dan jumlah sertifikat terpotong di tepi kanan | Tabel "Sertifikat terbaru" memakai `min-w-[34rem]` di dalam `overflow-x-auto`, tetapi pembungkusnya adalah anak grid tanpa `min-w-0`, sehingga kolom grid melebar mengikuti tabel dan pengguliran internal tidak pernah aktif |
| Beranda, ponsel 390 px | Sesuai rancangan. Tabel "Apa yang tertangkap" bergulir ke samping di dalam kotaknya sendiri; kolom ketiga ("Sertifikat Tera") berada di luar layar pada tangkapan | `overflow-x-auto` dengan `min-w-[36rem]`; halaman sendiri tetap 390 px |
| Beranda, tablet 820 px | Kosmetik. Teks contoh di kolom kode pada kartu "Periksa sertifikat" terpotong ("TERA-XXXX-XXXX-XXXX-X") | Kartu di sisi kanan tata letak dua kolom lebih sempit dari teks contoh berhuruf monospace |

Gambar lain di folder ini (12 tangkapan halaman dan 3 tangkapan validasi) sesuai ukuran yang diminta dan tidak
menunjukkan konten terpotong.

**Tindak lanjut (22 Desember 2026).** Cacat `/dasbor` ternyata masih ada di cabang `main`: dasbor penerbit dan
halaman rincian kegiatan tampil 596 px pada lebar 360 dan 390 px. Keduanya diperbaiki di `main` dengan `min-w-0`
pada bagian grid (lihat `CHANGELOG.md`, bagian "Belum dirilis"). Tag `v0.1` tidak diubah, jadi tangkapan di
atas tetap menggambarkan kode v0.1 apa adanya.

## Validasi sisi klien

Formulir v0.1 memvalidasi di peramban dengan skema Zod yang sama dengan yang kelak dipakai server
(`src/lib/validasi/`). Galat tampil di bawah kolom terkait, kolom ditandai `aria-invalid`, dan pesan dihubungkan
lewat `aria-describedby`.

| No | Langkah | Hasil yang diharapkan | Hasil aktual | Bukti |
|---|---|---|---|---|
| 1 | Dasbor: kirim formulir penerbitan dalam keadaan kosong | Galat di nama, email, dan peran; formulir tidak terkirim | "Nama minimal 3 karakter", "Format email tidak valid", "Peran tidak dikenal", masing-masing di bawah kolomnya | ![Formulir penerbitan kosong ditolak](milestone-1/validasi-klien-kosong.webp) |
| 2 | Dasbor: isi nama dan peran, email `eka-bukan-email` | Hanya galat email yang tersisa | "Format email tidak valid" di bawah kolom email; nama dan peran tidak lagi bergalat | ![Email tidak sah ditolak](milestone-1/validasi-klien-email.webp) |
| 3 | Masuk: email `andi@`, kata sandi kosong | Galat di kedua kolom | "Format email tidak valid" dan "Kata sandi wajib diisi" | ![Formulir masuk ditolak](milestone-1/validasi-klien-masuk.webp) |

## Cara menjalankan ulang

```bash
mkdir ../tera-v01 && git archive v0.1 | tar -x -C ../tera-v01
cd ../tera-v01 && npm ci && npx next build && npx next start -p 3101
# terminal lain, dari folder repository utama:
npx lighthouse@13.9.1 http://localhost:3101/ --only-categories=accessibility --output=html --chrome-flags="--headless=new"
npx lighthouse@13.9.1 http://localhost:3101/ --only-categories=accessibility --output=html --preset=desktop --chrome-flags="--headless=new"
node scripts/tangkap-layar.mjs milestone-1 http://localhost:3101 docs/evaluasi/milestone-1
```

Uji unit v0.1 (71 uji) juga lulus dari ekspor bersih yang sama pada 19 Desember 2026 (`npm run test:unit`).
