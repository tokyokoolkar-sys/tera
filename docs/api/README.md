# API Tera v0.3

Spesifikasi lengkap: [`openapi.yaml`](openapi.yaml) (OpenAPI 3.1). Jenis galat: [`masalah.md`](masalah.md).

## Resource dan endpoint

| Resource | Metode dan jalur | Akses | Sukses | Galat yang mungkin |
|---|---|---|---|---|
| Kegiatan | `GET /api/v1/kegiatan` | Penerbit | 200 | 401, 403, 422 |
| | `POST /api/v1/kegiatan` | Penerbit | 201 + `Location` | 400, 401, 403, 413, 415, 422 |
| | `GET /api/v1/kegiatan/{id}` | Penerbit pemilik | 200 | 401, 403, 404 |
| | `PATCH /api/v1/kegiatan/{id}` | Penerbit pemilik | 200 | 400, 401, 403, 404, 413, 415, 422 |
| | `DELETE /api/v1/kegiatan/{id}` | Penerbit pemilik | 204 | 401, 403, 404, 409 |
| Sertifikat | `GET /api/v1/kegiatan/{id}/sertifikat` | Penerbit pemilik | 200 | 401, 403, 404, 422 |
| | `POST /api/v1/kegiatan/{id}/sertifikat` | Penerbit pemilik | 201 + `Location` | 400, 401, 403, 404, 413, 415, 422 |
| | `GET /api/v1/sertifikat` | Masuk (penerbit/penerima) | 200 | 401, 422 |
| | `GET /api/v1/sertifikat/{id}` | Pemilik | 200 | 401, 404 |
| | `PATCH /api/v1/sertifikat/{id}` | Penerbit pemilik | 200 | 400, 401, 403, 404, 409, 413, 415, 422 |
| | `DELETE /api/v1/sertifikat/{id}` | Penerbit pemilik | 204 | 401, 403, 404 |
| | `POST /api/v1/sertifikat/{id}/cabut` | Penerbit pemilik | 200 | 400, 401, 403, 404, 409, 413, 415, 422 |
| | `POST /api/v1/sertifikat/{id}/notifikasi` | Penerbit pemilik | 200 | 401, 403, 404, 409, **502** |
| | `GET /api/v1/sertifikat/{id}/berkas` | Pemilik | 200 (lampiran) | 401, 404 |
| Verifikasi | `GET /api/v1/verifikasi/{kode}` | Publik | 200 | 400, 404 |
| | `POST /api/v1/verifikasi` | Publik | 200 | 400, 403, 404, 413, 415 |
| Kunci | `GET /api/v1/kunci` | Publik | 200 | — |
| | `POST /api/v1/kunci/rotasi` | Penerbit | 201 | 401, 403, 409 (rotasi bersamaan) |
| | `POST /api/v1/kunci/{kid}/cabut` | Penerbit pemilik | 200 | 400, 401, 403, 404, 409, 413, 415, 422 |
| Sistem | `GET /api/health` | Publik | 200 | 503 |
| | `POST /api/vitals` | Publik (laporan Web Vitals peramban) | 204 | 403, 413, 415, 422, 429 |

## Alasan desain

- **Resource mengikuti domain, bukan tabel.** Sertifikat dibuat di bawah kegiatannya
  (`POST /kegiatan/{id}/sertifikat`) karena sertifikat tidak bermakna tanpa kegiatan, tetapi dibaca,
  dikoreksi, dan dicabut lewat `/sertifikat/{id}` karena penerima tidak mengenal kegiatan sebagai pintu masuk.
- **Tindakan yang bukan CRUD menjadi sub-resource POST** (`/cabut`, `/notifikasi`, `/rotasi`). Pencabutan
  bukan sekadar `PATCH status`: ia membutuhkan alasan, tidak dapat dibatalkan, dan mengubah hasil verifikasi
  publik. Jalur terpisah membuat niat itu eksplisit dan mudah diaudit.
- **`PATCH` untuk kegiatan bersifat sebagian**; untuk sertifikat `PATCH` berarti koreksi yang ditandatangani
  ulang. Field yang tidak dikenal ditolak 422 agar klien tidak dapat menyisipkan `penerbitId`, `status`,
  atau `kunciId` (mass assignment).
- **201 + `Location`** untuk pembuatan, **204** untuk penghapusan, **409** untuk konflik keadaan (masih ada
  sertifikat, sudah dicabut).
- **Objek milik orang lain dijawab 404, bukan 403**, agar penyerang tidak dapat memetakan id yang ada.
  403 dipakai hanya untuk peran yang salah, karena peran adalah informasi yang sudah diketahui pemilik sesi.
- **Verifikasi `GET /verifikasi/{kode}` menjawab 200 untuk PALSU, TIDAK_SAH, dan DICABUT**, karena pemeriksaan
  berhasil dilakukan dan hasilnya adalah data. 404 hanya untuk kode yang tidak terdaftar, 400 untuk format salah.
- **Registri kunci mengikuti bentuk JWK** (RFC 7517/8037) agar dapat dipakai pustaka lain untuk verifikasi
  mandiri, ditambah status siklus hidup dan sidik jari untuk dicocokkan secara out-of-band.
- **Daftar dipaginasi dengan kursor**: `?batas=` (1–100, bawaan 50) dan `?setelah=` berisi `berikutnya` dari
  halaman sebelumnya; halaman berikutnya juga diumumkan di header `Link: <…>; rel="next"` (RFC 8288). Kursor
  dipilih daripada `offset` agar baris yang ditambah atau dihapus saat klien membaca tidak membuat baris lain
  terlewat atau terulang. Konsekuensinya: bila baris kursor itu sendiri dihapus, `setelah` dijawab 422 dan klien
  mulai lagi dari halaman pertama. Alasan batas 100: [`../praktikum/modul-08.md`](../praktikum/modul-08.md) §6.
- **Galat RFC 9457** dengan `type` yang menunjuk ke dokumentasi; `detail` dalam bahasa pengguna tanpa detail
  internal; ekstensi `errors` untuk galat per field.
- **Server Actions dan API memanggil lapisan layanan yang sama** (`src/lib/layanan/`), sehingga aturan
  kepemilikan, validasi, dan penandatanganan tidak diduplikasi. Antarmuka web memakai Server Actions; API
  melayani klien lain dan pengujian.

## Layanan eksternal

| Layanan | Dipakai pada | Konfigurasi | Bila gagal |
|---|---|---|---|
| **Mailtrap Email Sandbox** (gratis: 50 email/bulan, 1 email/10 detik) | Email verifikasi akun penerima; pemberitahuan sertifikat terbit; kirim ulang | `MAILTRAP_API_TOKEN`, `MAILTRAP_SANDBOX_ID`, `SUREL_PENGIRIM` di `.env` | Penerbitan tetap berhasil; status `GAGAL` beserta alasan tampil di dasbor; tombol kirim ulang; API kirim ulang → 502 |
| **Pwned Passwords** (Have I Been Pwned, tanpa kunci API) | Pendaftaran: menolak kata sandi yang pernah bocor | Tanpa rahasia. `TERA_HIBP=nonaktif` mematikannya (dipakai dalam uji) | Gagal terbuka: pendaftaran tetap berjalan dan peristiwa `layanan_eksternal_tidak_tersedia` dicatat |

Pwned Passwords dipanggil dengan model *k-anonymity*: hanya 5 karakter awal hash SHA-1 kata sandi yang
dikirim, dengan header `Add-Padding: true`; pencocokan sufiks dilakukan di server Tera. Batas waktu 3 detik
(Pwned Passwords) dan 8 detik (Mailtrap) mencegah permintaan pengguna menggantung.

Tanpa token Mailtrap, mode pengembangan memakai pengirim **konsol** (email dicetak ke log server) dan status
pemberitahuan tetap `TERKIRIM` walau tidak ada email yang benar-benar dikirim; di produksi tanpa konfigurasi,
statusnya `NONAKTIF`.

## Keterlacakan endpoint ↔ uji

Semua uji ada di [`tests/integrasi/api.test.ts`](../../tests/integrasi/api.test.ts) kecuali disebut lain.
Hasil terakhir: [`docs/evaluasi/laporan-uji.md`](../evaluasi/laporan-uji.md). Kesesuaian daftar endpoint
antara kode dan `openapi.yaml` diperiksa otomatis oleh [`tests/unit/openapi.test.ts`](../../tests/unit/openapi.test.ts).

| Endpoint | Uji (judul) | Status yang dibuktikan |
|---|---|---|
| `POST /kegiatan` | POST kegiatan sah sebagai penerbit; POST tanpa field wajib; POST menyisipkan penerbitId; POST body bukan JSON / jenis media salah / > 16 KB; tanpa sesi; peran tidak sesuai; asal lain | 201, 422, 422, 400/415/413, 401, 403, 403 |
| `GET /kegiatan` | GET daftar kegiatan hanya milik penerbit; tanpa sesi; cookie palsu | 200, 401, 401 |
| `GET/PATCH/DELETE /kegiatan/{id}` | PATCH sebagian dan tanggal terbalik; DELETE dengan/ tanpa sertifikat; objek milik penerbit lain; id bukan UUID | 200, 422, 409, 204, 404, 404 |
| `POST /kegiatan/{id}/sertifikat` | POST sertifikat dan email terkirim; layanan email gagal (429); peran tidak sesuai; kegiatan milik penerbit lain | 201, 201 + GAGAL, 403, 404 |
| `GET /sertifikat` | tanpa sesi; penerima email belum terverifikasi; penerima lain | 401, 200 kosong, 200 kosong |
| `GET/PATCH /sertifikat/{id}` | detail oleh penerbit; koreksi; penerima membaca sertifikat orang lain | 200, 200, 404 |
| `DELETE /sertifikat/{id}` | DELETE kegiatan yang masih punya sertifikat (langkah hapus sertifikat) | 204 |
| `POST /sertifikat/{id}/cabut` | cabut lalu cabut lagi | 200, 409 |
| `POST /sertifikat/{id}/notifikasi` | layanan gagal lalu pulih | 502, 200 |
| `GET /sertifikat/{id}/berkas` | `tests/integrasi/auth.test.ts`: tanpa sesi; penerima lain; penerima terverifikasi | 401, 404, 200 |
| `GET /verifikasi/{kode}` | kode sah; kode tidak terdaftar; format salah | 200 SAH, 404, 400 |
| `POST /verifikasi` | berkas asli; berkas diubah; bukan JSON | 200 SAH, 200 PALSU, 400 |
| `GET /kunci` | JWK tanpa materi kunci privat | 200 |
| `POST /kunci/rotasi` | rotasi; tanpa sesi; peran tidak sesuai | 201, 401, 403 |
| `POST /kunci/{kid}/cabut` | waktu bocor di masa depan; cabut sah; cabut ulang; kunci penerbit lain | 422, 200, 409, 404 |
| `GET /api/health` | basis data terjangkau | 200 |
