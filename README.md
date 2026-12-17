# Tera — sertifikat kegiatan kampus yang dapat dibuktikan

Tera adalah aplikasi web untuk menerbitkan sertifikat kegiatan kampus (seminar, lomba, pelatihan,
kepanitiaan) yang **ditandatangani secara digital**, dan untuk memeriksa keaslian sertifikat itu
**tanpa akun**. Nama *Tera* diambil dari *cap tera*, segel resmi yang menandai alat ukur sudah diperiksa.

Produk bersama mata kuliah Pengembangan Aplikasi Web, Praktikum Pengembangan Aplikasi Web, dan
Kriptografi, Universitas Pertamina. Seluruh data contoh bersifat sintetis.

## Masalah dan pengguna

Sertifikat kegiatan kampus biasanya berupa PDF atau gambar. Nama, peran, atau tanggalnya mudah diedit,
dan pemeriksa (HRD, panitia beasiswa, dosen pembimbing) tidak punya cara cepat untuk memastikan sertifikat
itu benar diterbitkan oleh panitia dan belum dicabut.

| Pengguna | Kebutuhan |
|---|---|
| **Penerbit** (panitia, himpunan, dosen) | Menerbitkan sertifikat untuk banyak penerima, mencabut sertifikat yang salah |
| **Penerima** (mahasiswa) | Menyimpan dan membagikan sertifikat yang dapat dibuktikan keasliannya |
| **Pemeriksa** (siapa pun, tanpa akun) | Memastikan sertifikat asli, isinya tidak diubah, dan masih berlaku |

## Kebutuhan kriptografi

| Data | Tujuan keamanan | Prioritas | Mekanisme |
|---|---|---|---|
| Isi sertifikat (nama, peran, kegiatan, tanggal, penerbit) | Integritas dan keaslian asal | Tinggi | Tanda tangan Ed25519 atas JSON kanonis |
| Kode sertifikat | Tidak dapat ditebak (mencegah enumerasi penerima) | Tinggi | 80 bit CSPRNG, base32 Crockford |
| Email penerima | Kerahasiaan dan integritas saat tersimpan | Sedang | AES-256-GCM dengan AAD terikat baris (v0.2) |
| Kunci privat penerbit | Kerahasiaan, dapat dirotasi dan dicabut | Tinggi | Dibungkus AES-256-GCM dengan KEK turunan HKDF (v0.3) |

## Fitur v0.1 (Milestone 1)

- Beranda, halaman verifikasi (kode atau berkas `.tera.json`), hasil verifikasi, dasbor penerbit, dan masuk.
- Komponen reusable: `Tombol`, `KolomTeks`/`KolomPilihan`/`KolomArea`, `StatusCap`, `Lencana`,
  `KepalaHalaman`, `HasilVerifikasi`, `TautanNav`.
- Formulir dengan validasi sisi klien memakai skema Zod yang sama dengan server.
- Data tiruan (`src/lib/contoh.ts`) yang **ditandatangani sungguhan** dengan kunci Ed25519 sementara,
  sehingga verifikasi di halaman `/verifikasi/[kode]` sudah memakai kriptografi yang sebenarnya.
- Komponen kriptografi dasar pada `src/lib/kripto/` (hanya `node:crypto`, tanpa pustaka tambahan).

## Rancangan komponen kriptografi

| Komponen | Masukan | Proses | Keluaran |
|---|---|---|---|
| `kanonis()` | Objek berisi string | Urutkan kunci (subset RFC 8785), tanpa spasi; angka/boolean/larik ditolak | String JSON tunggal untuk data yang sama |
| `buatKodeSertifikat()` | — | 10 byte dari `crypto.randomBytes` (CSPRNG) → base32 Crockford | `TERA-XXXX-XXXX-XXXX-XXXX` |
| `sha256Hex()` | Payload kanonis | SHA-256 | Sidik jari 64 karakter hex |
| `tandatangani()` / `verifikasiTanda()` | Payload kanonis, kunci Ed25519 | `"tera-sertifikat-v1\0" ‖ payload` ditandatangani Ed25519 | Tanda tangan 64 byte (base64url) / `true`–`false` |
| `enkripsi()` / `dekripsi()` | Kunci 32 byte, teks, AAD | AES-256-GCM, nonce 96 bit acak, tag 128 bit | `v1.<nonce>.<ciphertext‖tag>` (base64url) |
| `turunkanSubkunci()` | Kunci induk 32 byte | HKDF-SHA256 dengan label `info` per tujuan | Subkunci 32 byte |

Sumber keacakan: `node:crypto.randomBytes` dan `generateKeyPairSync("ed25519")` (CSPRNG sistem operasi).

## Teknologi

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Zod 4, Vitest 5, `node:crypto`.

## Menjalankan

Prasyarat: Node.js 24 atau lebih baru.

```bash
npm install
npm run dev          # http://localhost:3000
npm run test:unit    # uji unit (kriptografi, validasi, verifikasi)
```

## Struktur

```
src/app/            halaman (App Router)
src/components/     komponen antarmuka reusable
src/lib/kripto/     komponen kriptografi murni (node:crypto)
src/lib/sertifikat/ payload kanonis dan penilaian verifikasi
src/lib/validasi/   skema Zod (dipakai klien dan server)
tests/unit/         uji unit Vitest
```

## Penggunaan AI

Lihat [`AI_LOG.md`](AI_LOG.md).
