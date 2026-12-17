# EVALUASI — Skenario uji kriptografi (Tugas 3 Kriptografi, v0.3)

Semua skenario di bawah adalah uji otomatis Vitest yang dapat dijalankan ulang. Hasil aktual diambil dari
eksekusi terakhir; keluaran lengkap per uji (skenario, harapan, hasil aktual, status) ada di
[`docs/evaluasi/laporan-uji.md`](docs/evaluasi/laporan-uji.md).

## Cara menjalankan ulang

```bash
docker compose up -d          # PostgreSQL lokal (basis data tera_test dipakai uji integrasi)
npm run test:unit             # tanpa basis data
npm run test:integrasi        # terhadap tera_test; tabel dikosongkan sebelum setiap uji
npm run test:laporan          # semua uji + menulis ulang docs/evaluasi/laporan-uji.md
```

Kunci, kode, dan data dibangkitkan ulang setiap uji (data sintetis, domain `tera.test`), jadi hasil tidak
bergantung pada urutan atau eksekusi sebelumnya. Layanan email diganti tiruan di uji integrasi.

Singkatan berkas: **I-S** = `tests/integrasi/sertifikat.test.ts`, **I-A** = `tests/integrasi/api.test.ts`,
**U-T** = `tests/unit/kripto/tanda.test.ts`, **U-V** = `tests/unit/verifikasi.test.ts`.

## A3. Skenario uji alur utama

Alur utama: penerbit menerbitkan sertifikat bertanda tangan Ed25519 → penerima menyimpan berkas atau kode →
pemeriksa memverifikasi.

| No | Jenis | Skenario dan masukan | Hasil yang diharapkan | Hasil aktual | Status | Uji otomatis |
|---:|---|---|---|---|---|---|
| 1 | Positif | Sertifikat diterbitkan lewat layanan penerbitan, lalu diperiksa lewat kode dan lewat berkas `.tera.json` | Keduanya SAH | SAH lewat kode dan lewat berkas | LULUS | I-S "sertifikat yang baru terbit diperiksa SAH lewat kode dan lewat berkas" |
| 2 | Positif | Pemeriksa tanpa akun memanggil `GET /api/v1/verifikasi/{kode}` | 200, status SAH, nama penerima benar, sidik jari kunci 64 digit hex berkelompok empat | 200 SAH dengan payload dan sidik jari sesuai format | LULUS | I-A "GET /verifikasi/{kode} tanpa sesi → 200 SAH beserta sidik jari kunci" |
| 3 | **Negatif** | Berkas yang satu karakternya diubah (`PESERTA` → `PEMENANG`) dikirim ke `POST /api/v1/verifikasi` | PALSU (tanda tangan tidak cocok) | Berkas asli SAH; berkas diubah PALSU | LULUS | I-A "POST /verifikasi dengan berkas asli → SAH; berkas yang diubah → PALSU…"; I-S "berkas yang satu karakternya diubah → PALSU" |
| 4 | **Negatif** | Tanda tangan dibuat dengan **kunci publik lain** (kunci penyerang yang mengaku memakai `kid` penerbit) | PALSU | PALSU | LULUS | U-V "ditandatangani kunci lain yang mengaku memakai kid ini → PALSU"; U-T "kunci publik penerbit lain menolak tanda tangan" |
| 5 | **Negatif** | Nama penerima diubah langsung di basis data oleh orang dalam, tanpa tanda tangan baru | PALSU (catatan berbeda dari payload bertanda tangan) | PALSU | LULUS | I-S "nama yang diubah langsung di basis data → PALSU" |
| 6 | **Negatif** | Tanda tangan sah atas payload yang **tidak tercatat** (misalnya dibuat dengan kunci curian) | TIDAK_SAH | TIDAK_SAH | LULUS | U-V "tanda tangan sah tetapi tidak tercatat (dihapus atau dibuat dengan kunci curian) → TIDAK_SAH" |
| 7 | **Negatif** | Tanda tangan atas payload tanpa awalan domain `tera-sertifikat-v1\0` | Ditolak (`false`) | Ditolak | LULUS | U-T "pemisah domain: tanda tangan atas payload mentah (tanpa awalan Tera) ditolak" |
| 8 | **Negatif** (gagal tertutup) | Masukan cacat: tanda tangan kosong, 63 byte, bukan base64url; kunci publik 31 byte | `false` tanpa melempar galat | `false` pada keempatnya | LULUS | U-T "masukan cacat (…) menghasilkan false tanpa melempar" (4 uji) |
| 9 | **Negatif** | Membalik setiap bit pada tanda tangan (sapuan 512 bit) | Setiap variasi ditolak | Semua ditolak | LULUS | U-T "sapuan bit: membalik bit mana pun pada tanda tangan membuat verifikasi gagal" |
| 10 | Positif | Penerbit mengoreksi nama; sertifikat ditandatangani ulang | Kode tetap SAH dengan nama baru; berkas versi lama TIDAK_SAH | Sesuai | LULUS | I-S "koreksi menandatangani ulang: berkas lama TIDAK_SAH, kode tetap SAH dengan nama baru" |
| 11 | Positif | Penerbit mencabut sertifikat dengan alasan | DICABUT beserta alasan; cabut kedua kali → KONFLIK | Sesuai | LULUS | I-S "sertifikat dicabut → DICABUT beserta alasan; mencabut dua kali → KONFLIK" |

Ringkasan: 11 skenario, 11 berhasil, 7 di antaranya uji negatif.

Demonstrasi manual (peramban, 18 Des 2026, akun uji sintetis yang dihapus setelahnya): sertifikat diterbitkan
lewat `POST /api/v1/kegiatan/{id}/sertifikat` → `GET /api/v1/verifikasi/{kode}` menghasilkan SAH, dan sidik
jari pada hasil sama dengan sidik jari di `/dasbor/kunci`.

## B4. Uji fitur (sebelum dan sesudah)

Fitur: siklus hidup kunci penanda tangan dengan penanganan kompromi (rancangan di
[`docs/kriptografi.md` §B1](docs/kriptografi.md#b1-rancangan-fitur-siklus-hidup-kunci-dan-penanganan-kompromi)).

### Manfaat bagi pengguna: sebelum dan sesudah fitur dipakai

Uji I-S "manfaat penanganan kompromi (sebelum → sesudah)…". Andi menerbitkan sertifikat sah untuk Citra,
lalu (setelah waktu bocor) penyusup menerbitkan sertifikat "Pemenang" atas nama Andi.

| Sertifikat | Sebelum pencabutan kunci | Sesudah pencabutan dengan `sejak` = waktu bocor |
|---|---|---|
| Citra (sah, terbit sebelum bocor) | SAH | **SAH**, dengan catatan "kunci … sudah dicabut" |
| Penyusup (terbit sesudah bocor) | **SAH** (tidak dapat dibedakan) | **TIDAK_SAH**, alasan "Kunci penanda tangan dinyatakan bocor sejak …" |
| Sertifikat baru setelah insiden | — | SAH, ditandatangani kunci baru (`kid` berbeda) |

Tanpa fitur ini, pemeriksa melihat dua sertifikat SAH dan penerbit harus menemukan sertifikat penyusup satu
per satu. Dengan fitur ini, satu tindakan menggugurkan semua yang dibuat sejak insiden tanpa mengganggu
sertifikat yang sudah dibagikan.

### Tabel uji fitur

| No | Jenis | Skenario dan masukan | Hasil yang diharapkan (spesifik) | Hasil aktual | Status | Uji otomatis |
|---:|---|---|---|---|---|---|
| 1 | Positif | Sebelum/sesudah kompromi (di atas) | Sebelum: keduanya SAH. Sesudah: sah → SAH + catatan; penyusup → TIDAK_SAH dengan alasan memuat "bocor sejak"; sertifikat baru memakai `kid` lain dan SAH | Sesuai pada ketiga baris | LULUS | I-S "manfaat penanganan kompromi (sebelum → sesudah)…" |
| 2 | Positif | Sertifikat sah yang terbit di dalam jendela kompromi ditandatangani ulang lewat koreksi tanpa mengubah isi | TIDAK_SAH sebelum pemulihan; SAH sesudahnya dengan `kid` baru dan nama tetap | Sesuai | LULUS | I-S "pemulihan: sertifikat sah yang terbit dalam jendela kompromi…" |
| 3 | Positif | Rotasi kunci | Sertifikat lama tetap SAH; sertifikat baru memakai `kid` baru; API rotasi → 201 dengan `kid` berbeda | Sesuai | LULUS | I-S "setelah rotasi, sertifikat lama tetap SAH…"; I-A "rotasi → 201 kunci baru…" |
| 4 | **Negatif** | Pencabutan dengan waktu dugaan bocor besok | Ditolak: layanan → VALIDASI; API → 422 `validasi` | Sesuai | LULUS | I-S "kunci yang sudah dicabut tidak dapat dicabut lagi (KONFLIK) dan waktu bocor di masa depan ditolak"; I-A "…cabut kunci dengan waktu bocor masa depan → 422…" |
| 5 | **Negatif** | Mencabut kunci yang sudah dicabut | Layanan → KONFLIK; API → 409 `konflik` | Sesuai | LULUS | Uji yang sama dengan no. 4 |
| 6 | **Negatif** | Penerbit Bunga mencoba mencabut kunci milik Andi lewat API | 404 `tidak-ditemukan`; kunci Andi tetap AKTIF | Sesuai | LULUS | I-A "objek milik pengguna lain: … mencabut kunci penerbit lain → 404" |
| 7 | **Negatif** | Membuka kunci privat terbungkus dengan KEK yang salah, atau memindah kunci terbungkus ke `kid`/pemilik lain | Ditolak (galat dekripsi), tidak menghasilkan kunci | Sesuai | LULUS | U-T "KEK yang salah ditolak (gagal tertutup)", "kunci terbungkus milik kid atau pemilik lain ditolak karena AAD berbeda" |
| 8 | **Negatif** | Menyisipkan kunci AKTIF kedua untuk penerbit yang sama langsung ke basis data | Ditolak basis data (P2002, indeks unik parsial) | Sesuai | LULUS | I-S "indeks unik parsial: satu penerbit tidak dapat memiliki dua kunci AKTIF" |
| 9 | Positif | Lima penerbitan pertama bersamaan untuk penerbit baru | Tepat satu kunci AKTIF | Sesuai | LULUS | I-S "penerbitan pertama yang bersamaan tetap menghasilkan satu kunci aktif" |
| 10 | Positif | Registri publik `GET /api/v1/kunci` | JWK `OKP`/`Ed25519`, tanpa `d`, tanpa kunci terbungkus | Sesuai | LULUS | I-A "GET /kunci (publik) → JWK OKP Ed25519 tanpa materi kunci privat" |

Ringkasan: 10 uji fitur, 10 berhasil, 5 uji negatif dengan hasil yang diharapkan spesifik.

Demonstrasi manual (peramban, 18 Des 2026): rotasi dari `/dasbor/kunci` → kunci baru tampil dengan sidik jari;
pencabutan dengan waktu besok → pesan "Waktu dugaan bocor tidak boleh di masa depan"; pencabutan dengan waktu
sebelum sertifikat terbit → halaman verifikasi sertifikat itu menampilkan TIDAK SAH dengan alasan dan waktu WIB.
