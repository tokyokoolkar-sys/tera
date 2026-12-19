# Bukti Milestone 2 (v0.2): CRUD, relasi data, dan validasi server

Bukti untuk Tugas 2 Pengembangan Aplikasi Web ("Logika Server dan Pengelolaan Data Produk"), tag
[`v0.2`](https://github.com/tokyokoolkar-sys/tera/tree/v0.2) (commit `7abfbf1`). Keputusan kriptografi v0.2
untuk Tugas 2 Kriptografi dicatat di [`KEPUTUSAN.md` K6](../../KEPUTUSAN.md).

> **Catatan waktu.** Produk ini berganti dari repository sebelumnya ke Tera dengan izin dosen. Kode v0.2 tidak
> diubah; tag `v0.2` tidak dipindahkan. Skenario, tangkapan layar, dan hasil uji di bawah dibuat pada
> **19 Desember 2026** dari ekspor bersih tag `v0.2`, lalu ditambahkan ke cabang `main` sebagai bukti susulan.

## Lingkungan uji

| Kondisi | Nilai |
|---|---|
| Kode | Ekspor bersih tag `v0.2` (`git archive v0.2`), `npm ci` |
| Basis data | PostgreSQL 18 (`postgres:18-alpine`, Docker), basis data sementara `tera_v02` untuk aplikasi dan `tera_v02_test` untuk uji otomatis; keduanya dihapus setelah pengujian |
| Skema | Migrasi `20261217203527_awal` diterapkan dengan `prisma migrate deploy` |
| Data | `npm run db:seed`: 4 pengguna, 3 kegiatan, 7 sertifikat, 3 kunci (semua sintetis, domain `tera.test`) |
| Aplikasi | `next build` lalu `next start` (mode produksi) di `http://localhost:3102` |
| Akun | Penerbit seed `andi.penerbit@tera.test`; kata sandi dari `SEED_PASSWORD` di `.env` (tidak di-commit) |
| Peramban | Google Chrome 158.0.8127.109 headless lewat `scripts/tangkap-layar.mjs`, desktop 1440×900 |

**Catatan reproduksi.** README pada tag `v0.2` tidak menyebut `npx prisma generate`, dan `package.json` v0.2 belum
menjalankannya saat instalasi. Mengikuti README v0.2 apa adanya membuat seed gagal dengan
`Cannot find module '@/generated/prisma/client'`. Jalankan `npx prisma generate` setelah `npm ci`. Sejak v0.3,
`npm install` menjalankan `prisma generate` otomatis.

## Model data

Entitas produk dan relasinya (`prisma/schema.prisma` pada tag `v0.2`):

| Entitas | Relasi | Aturan hapus |
|---|---|---|
| `User` (penerbit atau penerima) | memiliki banyak `Kegiatan` dan `KunciTanda` | `Restrict` dari `Kegiatan` dan `KunciTanda` |
| `Kegiatan` | milik satu `User` (penerbit); memiliki banyak `Sertifikat` | `Restrict`: kegiatan yang masih memiliki sertifikat tidak dapat dihapus |
| `Sertifikat` | milik satu `Kegiatan`; ditandatangani satu `KunciTanda` | `Restrict` ke `Kegiatan` dan `KunciTanda` |
| `KunciTanda` | milik satu `User` | `Restrict` |

`Session`, `Account`, dan `Verification` adalah tabel Better Auth.

## Sepuluh skenario pengujian

Delapan skenario CRUD (kegiatan dan sertifikat) dan dua skenario relasi data. Setiap skenario dijalankan lewat
antarmuka sebagai penerbit Andi dan dicocokkan dengan uji otomatis v0.2 yang memeriksa hal yang sama. Langkah
antarmuka dijalankan berurutan oleh `scripts/tangkap-layar.mjs`, yang berhenti bila hasil yang diharapkan tidak
muncul; semua langkah berhasil.

| No | Jenis | Skenario dan langkah | Hasil yang diharapkan | Hasil aktual | Status | Bukti |
|---|---|---|---|---|---|---|
| 1 | Create | Kegiatan baru: isi nama "Lokakarya Uji Bukti v0.2", kategori Pelatihan, lokasi, 20–21 Des 2026, deskripsi; simpan | Tersimpan; dialihkan ke rincian kegiatan | Dialihkan ke `/dasbor/kegiatan/<uuid>`; nama, kategori, lokasi, dan tanggal tampil | Lulus | [02](milestone-2/02-kegiatan-dibuat.webp); uji "membuat, membaca, mengubah, lalu menghapus kegiatan tanpa sertifikat" |
| 2 | Read | Buka dasbor setelah masuk | Daftar kegiatan milik penerbit dan sertifikat terbaru beserta nama kegiatannya | Dua kegiatan milik Andi dengan jumlah sertifikatnya; tabel sertifikat terbaru dengan kolom kegiatan dan status | Lulus | [01](milestone-2/01-dasbor-daftar.webp); uji yang sama (bagian membaca) |
| 3 | Update | Ubah kegiatan: nama menjadi "Lokakarya Uji Bukti v0.2 (revisi)"; simpan perubahan | Tersimpan; pesan konfirmasi; nama baru tampil | "Perubahan kegiatan tersimpan. Sertifikat yang sudah terbit tidak berubah." dan judul baru | Lulus | [03](milestone-2/03-kegiatan-diubah.webp); uji "mode penuh mengosongkan field opsional yang tidak diisi" |
| 4 | Delete | Kegiatan tanpa sertifikat: "Hapus kegiatan", lalu "Ya, hapus permanen" | Konfirmasi dua langkah; kegiatan hilang dari daftar | Dialihkan ke dasbor dengan "Kegiatan telah dihapus."; kegiatan tidak ada lagi di daftar | Lulus | [09](milestone-2/09-kegiatan-dihapus.webp); uji "membuat, membaca, mengubah, lalu menghapus…" |
| 5 | Create | Terbitkan sertifikat untuk "Eka Saputra", `eka@tera.test`, Peserta | Sertifikat terbit dan ditandatangani; email disimpan terenkripsi | "Sertifikat TERA-ESWD-0GAY-94KN-N0ER untuk Eka Saputra telah terbit."; muncul di daftar sertifikat kegiatan berstatus TERBIT | Lulus | [04](milestone-2/04-sertifikat-terbit.webp); uji "sertifikat yang baru terbit diperiksa SAH…", "email tersimpan sebagai ciphertext…" |
| 6 | Read | Buka rincian sertifikat | Status, kode, email (didekripsi untuk penerbit), kegiatan, kid, sidik jari, tanda tangan | Semua tampil; email dengan keterangan "Didekripsi untuk Anda; tersimpan sebagai ciphertext AES-256-GCM" | Lulus | [06](milestone-2/06-sertifikat-rincian.webp); uji "penerima hanya melihat sertifikat untuk emailnya…" |
| 7 | Update | Koreksi nama penerima menjadi "Eka Saputra Putri"; simpan koreksi | Ditandatangani ulang; berkas lama tidak sah | "Sertifikat telah dikoreksi dan ditandatangani ulang. Berkas versi lama kini tidak sah." dan nama baru | Lulus | [07](milestone-2/07-sertifikat-dikoreksi.webp); uji "koreksi menandatangani ulang: berkas lama TIDAK_SAH…" |
| 8 | Delete | Rincian sertifikat: "Hapus sertifikat", lalu "Ya, hapus permanen" | Sertifikat terhapus; kembali ke kegiatan | "Sertifikat telah dihapus permanen."; daftar sertifikat kegiatan menjadi kosong (0) | Lulus | [08](milestone-2/08-sertifikat-dihapus.webp) (antarmuka; v0.2 belum punya uji otomatis untuk hapus sertifikat) |
| 9 | Relasi | Buka kegiatan yang memiliki satu sertifikat | Kegiatan tidak dapat dihapus selama masih memiliki sertifikat | Tombol hapus tidak ditampilkan; "Kegiatan ini memiliki 1 sertifikat sehingga tidak dapat dihapus." Di server, layanan menolak dengan KONFLIK dan basis data menahan dengan `onDelete: Restrict` | Lulus | [05](milestone-2/05-relasi-hapus-diblokir.webp); uji "kegiatan yang masih memiliki sertifikat tidak dapat dihapus (KONFLIK)" |
| 10 | Relasi | Penerbit lain mengakses kegiatan dan sertifikat milik Andi | Data terikat ke pemiliknya lewat relasi; penerbit lain mendapat TIDAK_DITEMUKAN | Membaca, mengubah, menghapus kegiatan, serta melihat, mengoreksi, dan mencabut sertifikat Andi semuanya TIDAK_DITEMUKAN | Lulus | uji "penerbit lain mendapat TIDAK_DITEMUKAN untuk membaca, mengubah, dan menghapus", "penerbit lain tidak dapat melihat, mengoreksi, atau mencabut sertifikat Andi" |

Ringkasan: 10 dari 10 skenario lulus (ketentuan minimal 9).

## Tiga bukti validasi server

Formulir kegiatan dan sertifikat di v0.2 memakai atribut `noValidate` dan tidak memvalidasi di peramban.
Datanya dikirim ke Server Action (`src/app/dasbor/aksi.ts`), yang memvalidasi dengan skema Zod
(`kegiatanBuatSchema`, `sertifikatBuatSchema`) lalu mengembalikan galat per kolom. Jadi pesan di bawah berasal
dari server.

| No | Masukan tidak sah | Galat dari server | Bukti |
|---|---|---|---|
| V1 | Formulir kegiatan dikirim kosong | "Nama kegiatan wajib diisi", "Kategori wajib dipilih", "Lokasi wajib diisi", "Tanggal mulai wajib diisi" | ![Kolom wajib ditolak server](milestone-2/v1-kegiatan-kosong.webp) |
| V2 | Tanggal selesai 19 Des 2026, sebelum tanggal mulai 20 Des 2026 | "Tanggal selesai tidak boleh sebelum tanggal mulai" di kolom tanggal selesai; isian lain dipertahankan | ![Tanggal selesai ditolak server](milestone-2/v2-kegiatan-tanggal.webp) |
| V3 | Email penerima `eka-bukan-email` | "Format email tidak valid" di kolom email; nama dan peran dipertahankan | ![Email penerima ditolak server](milestone-2/v3-sertifikat-email.webp) |

Uji otomatis v0.2 yang memeriksa validasi server: "tanggal selesai sebelum tanggal mulai ditolak pada field
tanggalSelesai", "tanggal selesai sebelum tanggal mulai yang tersimpan ditolak saat PATCH sebagian", dan
"pendaftaran divalidasi server: nama terlalu pendek dan kata sandi < 10 karakter ditolak".

## Uji otomatis v0.2

Seluruh uji v0.2 dijalankan dari ekspor bersih pada 19 Desember 2026 (`npx vitest run`): **118 dari 118 lulus**,
9 berkas.

| Berkas | Uji | Status |
|---|---|---|
| `tests/integrasi/auth.test.ts` | 8 | lulus |
| `tests/integrasi/kegiatan.test.ts` | 5 | lulus |
| `tests/integrasi/sertifikat.test.ts` | 18 | lulus |
| `tests/unit/pagar.test.ts` | 15 | lulus |
| `tests/unit/validasi.test.ts` | 17 | lulus |
| `tests/unit/verifikasi.test.ts` | 13 | lulus |
| `tests/unit/kripto/aead.test.ts` | 12 | lulus |
| `tests/unit/kripto/dasar.test.ts` | 17 | lulus |
| `tests/unit/kripto/tanda.test.ts` | 13 | lulus |

## Cara menjalankan ulang

```bash
mkdir ../tera-v02 && git archive v0.2 | tar -x -C ../tera-v02
cp .env ../tera-v02/.env              # ganti nama basis data di DATABASE_URL menjadi tera_v02, BETTER_AUTH_URL ke port 3102
cp .env.test ../tera-v02/.env.test    # ganti nama basis data menjadi tera_v02_test
docker exec tera-db-1 psql -U tera -d tera -c "CREATE DATABASE tera_v02 OWNER tera;" -c "CREATE DATABASE tera_v02_test OWNER tera;"
cd ../tera-v02 && npm ci && npx prisma generate && npx prisma migrate deploy && npm run db:seed
npx vitest run                        # 118 uji
npx next build && npx next start -p 3102
# terminal lain, dari folder repository utama:
node scripts/tangkap-layar.mjs milestone-2 http://localhost:3102 docs/evaluasi/milestone-2
```

Setelah selesai, hapus basis data sementara:
`docker exec tera-db-1 psql -U tera -d tera -c "DROP DATABASE tera_v02;" -c "DROP DATABASE tera_v02_test;"`.
