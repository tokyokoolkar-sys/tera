# Laporan pengujian otomatis

> Berkas ini dibuat otomatis oleh `npm run test:laporan` (`scripts/laporan-uji.mjs`) dari keluaran
> reporter JSON Vitest. Jangan disunting manual; jalankan ulang perintah untuk memperbaruinya.

- Waktu eksekusi: 2026-12-17T21:58:52.251Z
- Node.js: v26.12.1
- Ringkasan: **175 lulus**, 0 gagal, 0 dilewati, dari 175 uji dalam 12 berkas
- Uji unit berjalan tanpa basis data; uji integrasi berjalan terhadap PostgreSQL `tera_test` yang dikosongkan sebelum setiap uji.
- Layanan eksternal (Mailtrap, Pwned Passwords) diganti tiruan dalam uji agar hasil dapat diulang tanpa jaringan.

## Ringkasan per berkas

| Berkas | Lulus | Gagal | Total |
|---|---:|---:|---:|
| [`tests/integrasi/api.test.ts`](../../tests/integrasi/api.test.ts) | 26 | 0 | 26 |
| [`tests/integrasi/auth.test.ts`](../../tests/integrasi/auth.test.ts) | 15 | 0 | 15 |
| [`tests/integrasi/kegiatan.test.ts`](../../tests/integrasi/kegiatan.test.ts) | 5 | 0 | 5 |
| [`tests/integrasi/sertifikat.test.ts`](../../tests/integrasi/sertifikat.test.ts) | 20 | 0 | 20 |
| [`tests/unit/kripto/aead.test.ts`](../../tests/unit/kripto/aead.test.ts) | 12 | 0 | 12 |
| [`tests/unit/kripto/dasar.test.ts`](../../tests/unit/kripto/dasar.test.ts) | 17 | 0 | 17 |
| [`tests/unit/kripto/tanda.test.ts`](../../tests/unit/kripto/tanda.test.ts) | 13 | 0 | 13 |
| [`tests/unit/layanan-eksternal.test.ts`](../../tests/unit/layanan-eksternal.test.ts) | 11 | 0 | 11 |
| [`tests/unit/openapi.test.ts`](../../tests/unit/openapi.test.ts) | 4 | 0 | 4 |
| [`tests/unit/pagar.test.ts`](../../tests/unit/pagar.test.ts) | 22 | 0 | 22 |
| [`tests/unit/validasi.test.ts`](../../tests/unit/validasi.test.ts) | 17 | 0 | 17 |
| [`tests/unit/verifikasi.test.ts`](../../tests/unit/verifikasi.test.ts) | 13 | 0 | 13 |

## `tests/integrasi/api.test.ts`

| No | Skenario | Hasil yang diharapkan | Hasil aktual | Status |
|---:|---|---|---|---|
| 1 | A. Kegiatan: GET/POST /api/v1/kegiatan, GET/PATCH/DELETE /api/v1/kegiatan/{id} › POST kegiatan sah sebagai penerbit | 201, header Location, data tersimpan | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 2 | A. Kegiatan: GET/POST /api/v1/kegiatan, GET/PATCH/DELETE /api/v1/kegiatan/{id} › GET daftar kegiatan | 200 dan hanya berisi kegiatan milik penerbit itu | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 3 | A. Kegiatan: GET/POST /api/v1/kegiatan, GET/PATCH/DELETE /api/v1/kegiatan/{id} › POST tanpa field wajib | 422 Problem Details dengan daftar galat per field | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 4 | A. Kegiatan: GET/POST /api/v1/kegiatan, GET/PATCH/DELETE /api/v1/kegiatan/{id} › POST menyisipkan penerbitId (mass assignment) | 422, field ditolak | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 5 | A. Kegiatan: GET/POST /api/v1/kegiatan, GET/PATCH/DELETE /api/v1/kegiatan/{id} › POST body bukan JSON | 400; jenis media salah → 415; body > 16 KB → 413 | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 6 | A. Kegiatan: GET/POST /api/v1/kegiatan, GET/PATCH/DELETE /api/v1/kegiatan/{id} › PATCH sebagian | 200; tanggal selesai sebelum mulai → 422 | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 7 | A. Kegiatan: GET/POST /api/v1/kegiatan, GET/PATCH/DELETE /api/v1/kegiatan/{id} › DELETE kegiatan yang masih punya sertifikat | 409; setelah kosong → 204 | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 8 | A. Sertifikat dan layanan email eksternal › POST sertifikat | 201, tanda tangan tersimpan, email pemberitahuan terkirim ke penerima | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 9 | A. Sertifikat dan layanan email eksternal › layanan email gagal (429) | sertifikat tetap 201, notifikasi GAGAL dengan alasan yang dapat dipahami | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 10 | A. Sertifikat dan layanan email eksternal › kirim ulang notifikasi: layanan gagal | 502 Problem Details; layanan pulih → 200 TERKIRIM | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 11 | A. Sertifikat dan layanan email eksternal › GET detail sertifikat oleh penerbit | 200 dengan email terdekripsi, payload, dan tanda tangan | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 12 | A. Sertifikat dan layanan email eksternal › PATCH koreksi | 200 dan tanda tangan berubah; cabut → 200 lalu cabut lagi → 409 | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 13 | A. Verifikasi publik dan registri kunci › GET /verifikasi/{kode} tanpa sesi | 200 SAH beserta sidik jari kunci | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 14 | A. Verifikasi publik dan registri kunci › kode tidak terdaftar | 404; format kode salah → 400 (keduanya Problem Details) | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 15 | A. Verifikasi publik dan registri kunci › POST /verifikasi dengan berkas asli | SAH; berkas yang diubah → PALSU; bukan JSON → 400 | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 16 | A. Verifikasi publik dan registri kunci › GET /kunci (publik) | JWK OKP Ed25519 tanpa materi kunci privat | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 17 | A. Verifikasi publik dan registri kunci › rotasi | 201 kunci baru; cabut kunci dengan waktu bocor masa depan → 422; cabut sah → 200; ulang → 409 | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 18 | A. Verifikasi publik dan registri kunci › GET /api/health | 200 dengan basis data terjangkau | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 19 | B. Pengujian keamanan akses › tanpa sesi: GET /kegiatan, POST /kegiatan, GET /sertifikat, POST /kunci/rotasi | 401 | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 20 | B. Pengujian keamanan akses › cookie sesi palsu | 401 (sesi diperiksa di basis data, bukan hanya keberadaan cookie) | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 21 | B. Pengujian keamanan akses › peran tidak sesuai: penerima membuat kegiatan, menerbitkan, merotasi kunci | 403 | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 22 | B. Pengujian keamanan akses › objek milik penerbit lain: baca, ubah, hapus kegiatan dan terbitkan di kegiatan itu | 404 tanpa perubahan | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 23 | B. Pengujian keamanan akses › objek milik pengguna lain: penerima membaca sertifikat orang lain | 404; mencabut kunci penerbit lain → 404 | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 24 | B. Pengujian keamanan akses | penerima dengan email belum terverifikasi tidak melihat sertifikat untuk emailnya | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 25 | B. Pengujian keamanan akses › permintaan yang mengubah data dari asal (Origin) lain | 403, walau sesi sah (CSRF) | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 26 | B. Pengujian keamanan akses › id bukan UUID (mis. injeksi SQL) | 404, bukan 500 | Sesuai harapan; semua asersi terpenuhi | LULUS |

## `tests/integrasi/auth.test.ts`

| No | Skenario | Hasil yang diharapkan | Hasil aktual | Status |
|---:|---|---|---|---|
| 1 | autentikasi | pendaftaran yang menyisipkan role PENERBIT tetap menjadi PENERIMA | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 2 | autentikasi | pendaftaran divalidasi server: nama terlalu pendek dan kata sandi < 10 karakter ditolak | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 3 | autentikasi | kata sandi tersimpan sebagai hash, bukan teks asli | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 4 | autentikasi › kata sandi salah | 401 dengan pesan yang tidak membedakan email tak terdaftar | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 5 | autentikasi › 10 kata sandi salah untuk satu akun | percobaan ke-11 ditolak 429 walau kata sandinya benar, juga dengan X-Forwarded-For berganti; akun lain tidak terdampak | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 6 | autentikasi › masuk dengan benar tidak ikut terhitung: 12 kali berhasil | semua 200; 9 salah, 1 benar, 9 salah → masih dapat masuk | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 7 | autentikasi › 30 percobaan kata sandi salah serentak untuk satu akun | paling banyak 10 diperiksa (401), sisanya 429 | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 8 | autentikasi › sesi dibaca dari cookie; tanpa cookie atau cookie palsu | tanpa aktor | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 9 | autentikasi | keluar mencabut sesi di server; cookie lama tidak berlaku lagi | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 10 | unduh berkas (Route Handler) › tanpa sesi | 401 | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 11 | unduh berkas (Route Handler) › penerima lain | 404; penerima pemilik dengan email terverifikasi → 200 | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 12 | verifikasi email (layanan email eksternal dalam alur pendaftaran) › daftar | email verifikasi terkirim → tautan dibuka → email terverifikasi → sertifikat untuk email itu tampil | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 13 | verifikasi email (layanan email eksternal dalam alur pendaftaran) › token verifikasi yang diubah | ditolak, email tetap belum terverifikasi | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 14 | pemeriksaan kata sandi bocor (Pwned Passwords) saat pendaftaran › kata sandi yang ada di daftar bocor | 400 KATA_SANDI_BOCOR, akun tidak dibuat, hanya awalan hash yang dikirim | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 15 | pemeriksaan kata sandi bocor (Pwned Passwords) saat pendaftaran › layanan Pwned Passwords tidak tersedia | pendaftaran tetap berjalan (fail-open, dicatat di log) | Sesuai harapan; semua asersi terpenuhi | LULUS |

## `tests/integrasi/kegiatan.test.ts`

| No | Skenario | Hasil yang diharapkan | Hasil aktual | Status |
|---:|---|---|---|---|
| 1 | CRUD kegiatan | membuat, membaca, mengubah, lalu menghapus kegiatan tanpa sertifikat | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 2 | CRUD kegiatan | mode penuh mengosongkan field opsional yang tidak diisi | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 3 | CRUD kegiatan | tanggal selesai sebelum tanggal mulai yang tersimpan ditolak saat PATCH sebagian | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 4 | CRUD kegiatan | kegiatan yang masih memiliki sertifikat tidak dapat dihapus (KONFLIK) | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 5 | CRUD kegiatan | penerbit lain mendapat TIDAK_DITEMUKAN untuk membaca, mengubah, dan menghapus | Sesuai harapan; semua asersi terpenuhi | LULUS |

## `tests/integrasi/sertifikat.test.ts`

| No | Skenario | Hasil yang diharapkan | Hasil aktual | Status |
|---:|---|---|---|---|
| 1 | penerbitan dan verifikasi | sertifikat yang baru terbit diperiksa SAH lewat kode dan lewat berkas | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 2 | penerbitan dan verifikasi | email tersimpan sebagai ciphertext, bukan teks asli, dan dapat didekripsi kembali | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 3 | penerbitan dan verifikasi | berkas tidak memuat email penerima | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 4 | penerbitan dan verifikasi | ciphertext email yang dipindah ke baris lain gagal didekripsi (AAD mengikat id) | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 5 | pemalsuan › nama yang diubah langsung di basis data | PALSU | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 6 | pemalsuan › payload tersimpan yang diubah tanpa tanda tangan baru | PALSU | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 7 | pemalsuan › berkas yang satu karakternya diubah | PALSU | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 8 | koreksi dan pencabutan | koreksi menandatangani ulang: berkas lama TIDAK_SAH, kode tetap SAH dengan nama baru | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 9 | koreksi dan pencabutan › sertifikat dicabut | DICABUT beserta alasan; mencabut dua kali → KONFLIK | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 10 | siklus hidup kunci | setelah rotasi, sertifikat lama tetap SAH dan sertifikat baru memakai kid baru | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 11 | siklus hidup kunci › kunci dicabut sejak sebelum terbit | TIDAK_SAH; terbit sebelum waktu bocor → SAH dengan catatan | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 12 | siklus hidup kunci › manfaat penanganan kompromi (sebelum | sesudah): sertifikat penyusup tak terbedakan sebelum pencabutan, TIDAK_SAH sesudahnya; yang sah tetap SAH dan penerbit dapat lanjut dengan kunci baru | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 13 | siklus hidup kunci › pemulihan: sertifikat sah yang terbit dalam jendela kompromi ditandatangani ulang tanpa mengubah isi | SAH dengan kunci baru | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 14 | siklus hidup kunci | kunci yang sudah dicabut tidak dapat dicabut lagi (KONFLIK) dan waktu bocor di masa depan ditolak | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 15 | siklus hidup kunci | indeks unik parsial: satu penerbit tidak dapat memiliki dua kunci AKTIF | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 16 | siklus hidup kunci | penerbitan pertama yang bersamaan tetap menghasilkan satu kunci aktif | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 17 | siklus hidup kunci | kunci privat tersimpan terbungkus dan terikat pada pemiliknya | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 18 | kepemilikan | penerbit lain tidak dapat melihat, mengoreksi, atau mencabut sertifikat Andi (TIDAK_DITEMUKAN) | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 19 | kepemilikan | penerima hanya melihat sertifikat untuk emailnya, dan hanya bila email terverifikasi | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 20 | kepemilikan | id yang bukan UUID diperlakukan sebagai TIDAK_DITEMUKAN, bukan galat basis data | Sesuai harapan; semua asersi terpenuhi | LULUS |

## `tests/unit/kripto/aead.test.ts`

| No | Skenario | Hasil yang diharapkan | Hasil aktual | Status |
|---:|---|---|---|---|
| 1 | AES-256-GCM | dekripsi dengan kunci dan AAD yang sama mengembalikan teks asli | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 2 | AES-256-GCM | ciphertext tidak memuat teks asli dan berformat v1.<nonce>.<ct‖tag> | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 3 | AES-256-GCM | nonce tidak berulang pada 10.000 enkripsi dengan kunci yang sama | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 4 | AES-256-GCM | sapuan bit: membalik bit mana pun pada ciphertext atau tag selalu ditolak | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 5 | AES-256-GCM | kunci yang salah ditolak | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 6 | AES-256-GCM | AAD berbeda ditolak: ciphertext baris lain tidak dapat dipindahkan ke baris ini | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 7 | AES-256-GCM | tag yang dipotong menjadi 4 byte ditolak (authTagLength dipatok 16) | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 8 | AES-256-GCM | format rusak (versi tidak dikenal) ditolak sebagai GalatDekripsi | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 9 | AES-256-GCM | format rusak (bagian kurang) ditolak sebagai GalatDekripsi | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 10 | AES-256-GCM | format rusak (nonce 8 byte) ditolak sebagai GalatDekripsi | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 11 | AES-256-GCM | format rusak (base64url rusak) ditolak sebagai GalatDekripsi | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 12 | AES-256-GCM | kunci selain 32 byte ditolak sebelum enkripsi | Sesuai harapan; semua asersi terpenuhi | LULUS |

## `tests/unit/kripto/dasar.test.ts`

| No | Skenario | Hasil yang diharapkan | Hasil aktual | Status |
|---:|---|---|---|---|
| 1 | kanonis | mengurutkan kunci sehingga urutan masukan tidak memengaruhi hasil | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 2 | kanonis | meng-escape string seperti JSON standar | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 3 | kanonis | menolak angka agar tidak ada dua representasi untuk satu nilai | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 4 | kanonis | menolak boolean agar tidak ada dua representasi untuk satu nilai | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 5 | kanonis | menolak null agar tidak ada dua representasi untuk satu nilai | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 6 | kanonis | menolak larik agar tidak ada dua representasi untuk satu nilai | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 7 | kanonis | parseKanonis menolak JSON sah yang tidak kanonis (spasi atau urutan kunci) | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 8 | pembangkitan acak | kode sertifikat berformat TERA-XXXX-XXXX-XXXX-XXXX dan tidak berulang pada 5.000 percobaan | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 9 | pembangkitan acak | kid berformat kt_ + 16 karakter base32 huruf kecil | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 10 | pembangkitan acak › menormalkan kode ketikan: huruf kecil, spasi, O | 0, I/L→1 | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 11 | pembangkitan acak | base32 Crockford sesuai vektor yang dihitung manual | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 12 | pembangkitan acak | base64url menolak karakter asing dan bentuk tidak kanonis | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 13 | hash dan HMAC | SHA-256 cocok dengan vektor uji FIPS 180-4 untuk 'abc' | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 14 | hash dan HMAC | HMAC-SHA256 cocok dengan RFC 4231 test case 2 | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 15 | hash dan HMAC | normalisasi email membuat variasi huruf besar dan spasi menghasilkan indeks yang sama | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 16 | kunci induk | menolak kunci yang kosong, bukan base64, atau bukan 32 byte | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 17 | kunci induk | subkunci tiap tujuan berbeda satu sama lain dan berbeda dari kunci induk | Sesuai harapan; semua asersi terpenuhi | LULUS |

## `tests/unit/kripto/tanda.test.ts`

| No | Skenario | Hasil yang diharapkan | Hasil aktual | Status |
|---:|---|---|---|---|
| 1 | tanda tangan Ed25519 | tanda tangan 64 byte diverifikasi dengan kunci publik pasangannya | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 2 | tanda tangan Ed25519 | Ed25519 deterministik: payload sama menghasilkan tanda tangan sama (tidak butuh nonce acak) | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 3 | tanda tangan Ed25519 | sapuan bit: membalik bit mana pun pada tanda tangan membuat verifikasi gagal | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 4 | tanda tangan Ed25519 | mengubah satu karakter payload (nama penerima) membuat verifikasi gagal | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 5 | tanda tangan Ed25519 | kunci publik penerbit lain menolak tanda tangan | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 6 | tanda tangan Ed25519 | pemisah domain: tanda tangan atas payload mentah (tanpa awalan Tera) ditolak | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 7 | tanda tangan Ed25519 | masukan cacat (tanda tangan kosong) menghasilkan false tanpa melempar | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 8 | tanda tangan Ed25519 | masukan cacat (tanda tangan 63 byte) menghasilkan false tanpa melempar | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 9 | tanda tangan Ed25519 | masukan cacat (tanda tangan bukan base64url) menghasilkan false tanpa melempar | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 10 | tanda tangan Ed25519 | masukan cacat (kunci publik 31 byte) menghasilkan false tanpa melempar | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 11 | pembungkusan kunci privat (AES-256-GCM dengan KEK) | kunci yang dibuka kembali menghasilkan tanda tangan yang sah | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 12 | pembungkusan kunci privat (AES-256-GCM dengan KEK) | KEK yang salah ditolak (gagal tertutup) | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 13 | pembungkusan kunci privat (AES-256-GCM dengan KEK) | kunci terbungkus milik kid atau pemilik lain ditolak karena AAD berbeda | Sesuai harapan; semua asersi terpenuhi | LULUS |

## `tests/unit/layanan-eksternal.test.ts`

| No | Skenario | Hasil yang diharapkan | Hasil aktual | Status |
|---:|---|---|---|---|
| 1 | templat email | nama penerima di-escape di HTML (XSS di email) tetapi utuh di teks biasa | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 2 | Mailtrap Email Sandbox | mengirim POST ke /api/send/{sandbox_id} dengan header Api-Token dan body sesuai dokumentasi | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 3 | Mailtrap Email Sandbox › HTTP 401 | gagal (sementara=false) tanpa meneruskan isi respons penyedia | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 4 | Mailtrap Email Sandbox › HTTP 429 | gagal (sementara=true) tanpa meneruskan isi respons penyedia | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 5 | Mailtrap Email Sandbox › HTTP 500 | gagal (sementara=true) tanpa meneruskan isi respons penyedia | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 6 | Mailtrap Email Sandbox › HTTP 400 | gagal (sementara=false) tanpa meneruskan isi respons penyedia | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 7 | Mailtrap Email Sandbox › gangguan jaringan dan batas waktu | gagal sementara, tidak melempar | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 8 | Pwned Passwords (k-anonymity) | hanya 5 karakter awalan SHA-1 yang dikirim; kata sandi tidak pernah ada di permintaan | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 9 | Pwned Passwords (k-anonymity) | baris padding berjumlah 0 tidak dianggap bocor | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 10 | Pwned Passwords (k-anonymity) › sufiks tidak ada di daftar | aman | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 11 | Pwned Passwords (k-anonymity) › layanan gagal atau tidak terjangkau | tidak-tersedia (pemanggil memutuskan fail-open) | Sesuai harapan; semua asersi terpenuhi | LULUS |

## `tests/unit/openapi.test.ts`

| No | Skenario | Hasil yang diharapkan | Hasil aktual | Status |
|---:|---|---|---|---|
| 1 | keterlacakan OpenAPI ↔ Route Handler | membaca kedua sumber (bukan daftar kosong) | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 2 | keterlacakan OpenAPI ↔ Route Handler | setiap operasi di kode terdokumentasi di docs/api/openapi.yaml | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 3 | keterlacakan OpenAPI ↔ Route Handler | setiap operasi di docs/api/openapi.yaml ada di kode | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 4 | keterlacakan OpenAPI ↔ Route Handler | setiap jenis masalah yang dipakai kode punya bagian di docs/api/masalah.md | Sesuai harapan; semua asersi terpenuhi | LULUS |

## `tests/unit/pagar.test.ts`

| No | Skenario | Hasil yang diharapkan | Hasil aktual | Status |
|---:|---|---|---|---|
| 1 | jalurKembaliAman (open redirect) | menerima jalur relatif /dasbor | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 2 | jalurKembaliAman (open redirect) | menerima jalur relatif /dasbor/kegiatan/0193f0b2-7d1e-7c3a-9d1e-1a2b3c4d5e6f | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 3 | jalurKembaliAman (open redirect) | menerima jalur relatif /verifikasi?kode=TERA | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 4 | jalurKembaliAman (open redirect) | menolak //evil.example (skema-relatif) dan kembali ke /dasbor | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 5 | jalurKembaliAman (open redirect) | menolak /\evil.example (garis miring terbalik) dan kembali ke /dasbor | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 6 | jalurKembaliAman (open redirect) | menolak https://evil.example (URL absolut) dan kembali ke /dasbor | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 7 | jalurKembaliAman (open redirect) | menolak javascript:alert(1) (skema javascript) dan kembali ke /dasbor | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 8 | jalurKembaliAman (open redirect) | menolak /	evil (karakter kendali) dan kembali ke /dasbor | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 9 | jalurKembaliAman (open redirect) | menolak  (kosong) dan kembali ke /dasbor | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 10 | jalurKembaliAman (open redirect) | menolak null (null) dan kembali ke /dasbor | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 11 | jalurKembaliAman (open redirect) | menolak /aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa (terlalu panjang) dan kembali ke /dasbor | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 12 | pastikanBasisDataUji | menerima basis data berakhiran _test | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 13 | pastikanBasisDataUji | menolak postgresql://u:p@localhost:5432/tera | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 14 | pastikanBasisDataUji | menolak postgresql://u:p@localhost:5432/tera_test_prod | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 15 | pastikanBasisDataUji | menolak undefined | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 16 | dekodeSegmen | mendekode segmen yang sah dan mengembalikan nilai mentah untuk % yatim (bukan melempar) | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 17 | batas percobaan masuk per akun › 3 percobaan dihitung lalu terkunci: percobaan ke-4 | sisa 60 detik dan tidak dihitung | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 18 | batas percobaan masuk per akun | percobaan yang dibatalkan (bukan kata sandi salah) tidak ikut menghitung | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 19 | batas percobaan masuk per akun | email dinormalkan (huruf besar dan spasi tidak membuat kunci baru) | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 20 | batas percobaan masuk per akun | akun lain tidak ikut terkunci; berhasil masuk menghapus hitungan | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 21 | batas percobaan masuk per akun | kunci lepas setelah jendela berakhir | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 22 | batas percobaan masuk per akun | penyimpanan penuh oleh email acak tidak membuang kunci yang masih berlaku | Sesuai harapan; semua asersi terpenuhi | LULUS |

## `tests/unit/validasi.test.ts`

| No | Skenario | Hasil yang diharapkan | Hasil aktual | Status |
|---:|---|---|---|---|
| 1 | sertifikatBuatSchema | 1. masukan sah diterima apa adanya | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 2 | sertifikatBuatSchema | 2. nama 3 karakter (batas bawah) diterima | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 3 | sertifikatBuatSchema | 3. nama 100 karakter (batas atas) diterima | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 4 | sertifikatBuatSchema | 4. nama 101 karakter ditolak pada field namaPenerima | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 5 | sertifikatBuatSchema | 5. nama 2 karakter ditolak | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 6 | sertifikatBuatSchema | 6. spasi di tepi dibuang dan email dinormalkan ke huruf kecil | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 7 | sertifikatBuatSchema | 7. nama berisi tag HTML ditolak oleh pola huruf | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 8 | sertifikatBuatSchema | 8. email tanpa domain ditolak | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 9 | sertifikatBuatSchema | 9. peran di luar enum ditolak | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 10 | sertifikatBuatSchema | 10. field peran yang tidak dikirim ditolak | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 11 | sertifikatBuatSchema | 11. kunci tambahan (kunciId) ditolak untuk mencegah mass assignment | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 12 | sertifikatBuatSchema | nama beraksen dan berapostrof (nama Indonesia/asing) diterima | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 13 | kegiatanBuatSchema | masukan sah diterima dan deskripsi kosong menjadi undefined | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 14 | kegiatanBuatSchema | kategori yang tidak dikenal ditolak | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 15 | kegiatanBuatSchema | tanggal selesai sebelum tanggal mulai ditolak pada field tanggalSelesai | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 16 | kegiatanBuatSchema | tanggal tidak nyata (2026-02-30) ditolak | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 17 | kegiatanBuatSchema | pembaruan tanpa field apa pun ditolak | Sesuai harapan; semua asersi terpenuhi | LULUS |

## `tests/unit/verifikasi.test.ts`

| No | Skenario | Hasil yang diharapkan | Hasil aktual | Status |
|---:|---|---|---|---|
| 1 | nilaiSertifikat | sertifikat utuh dengan kunci aktif bernilai SAH | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 2 | nilaiSertifikat › nama penerima pada berkas diubah (payload tetap kanonis) | PALSU | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 3 | nilaiSertifikat › kid tidak dikenal | PALSU | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 4 | nilaiSertifikat › ditandatangani kunci lain yang mengaku memakai kid ini | PALSU | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 5 | nilaiSertifikat › nama di basis data diubah orang dalam tanpa tanda tangan baru | PALSU | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 6 | nilaiSertifikat › berkas versi lama (penerbit sudah mengoreksi dan menandatangani ulang) | TIDAK_SAH | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 7 | nilaiSertifikat › tanda tangan sah tetapi tidak tercatat (dihapus atau dibuat dengan kunci curian) | TIDAK_SAH | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 8 | nilaiSertifikat › kunci dicabut sejak sebelum sertifikat terbit | TIDAK_SAH | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 9 | nilaiSertifikat › kunci dicabut setelah sertifikat terbit | tetap SAH dengan catatan | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 10 | nilaiSertifikat › kunci nonaktif hasil rotasi tetap memverifikasi sertifikat lama | SAH | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 11 | nilaiSertifikat › sertifikat dicabut penerbit | DICABUT beserta alasannya | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 12 | bacaPayload | menolak payload yang tidak kanonis walau isinya sama | Sesuai harapan; semua asersi terpenuhi | LULUS |
| 13 | bacaPayload | menolak versi lain dan kunci tambahan | Sesuai harapan; semua asersi terpenuhi | LULUS |
