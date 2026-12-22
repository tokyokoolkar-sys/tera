# Dokumen Teknis Modul 6 — PostgreSQL dan Prisma ORM

Nama/NIM   : [perlu diisi]
Repositori : https://github.com/tokyokoolkar-sys/tera

Ditulis 22 Desember 2026 untuk Tera. Dokumen ini menggantikan Dokumen Teknis Modul 6 yang dikumpulkan 5 November 2026
untuk produk sebelumnya (HedgeHound), sebelum pergantian proyek. Stack: PostgreSQL 18.7 (Docker), Prisma ORM 7.10.1
dengan `@prisma/adapter-pg`, Next.js 16.5.3.

Semua bukti diambil hari ini pada basis data yang terpisah dari basis data pengembangan:
- **`tera_m06`** untuk migrasi, seed, `\d`, dan percobaan SQL. Basis data ini dibuat kosong untuk keperluan ini lalu
  dihapus.
- **`tera_test`** untuk uji otomatis dan tangkapan formulir, memakai akun sintetis.

Perubahan kode Modul 6 ada di commit `afd2e89`. Bukti di [`bukti/modul-06/`](bukti/modul-06/).

## 1. Rancangan Data

Dua entitas inti adalah **Kegiatan** (satu penerbit, misalnya seminar) dan **Sertifikat** (diterbitkan untuk satu
penerima pada satu kegiatan): relasi satu-ke-banyak. Sertifikat juga merujuk **KunciTanda**, kunci Ed25519 yang
menandatanganinya. Tabel `user` mengikuti skema inti Better Auth.

```mermaid
erDiagram
    user ||--o{ kegiatan : "menerbitkan (penerbitId, RESTRICT)"
    user ||--o{ kunci_tanda : "memiliki (pemilikId, RESTRICT)"
    kegiatan ||--o{ sertifikat : "dasar (kegiatanId, RESTRICT)"
    kunci_tanda ||--o{ sertifikat : "menandatangani (kunciId, RESTRICT)"
    user ||--o{ sertifikat : "salinan penerbit (penerbitId, RESTRICT)"
    user ||--o{ session : "CASCADE"
    user ||--o{ account : "CASCADE"

    user { text id PK
           text email UK }
    kegiatan { uuid id PK "uuid v7"
               varchar120 nama
               date tanggalMulai
               text penerbitId FK }
    sertifikat { uuid id PK
                 varchar24 kode UK "kode verifikasi publik"
                 uuid kegiatanId FK
                 varchar40 kunciId FK
                 text emailTerenkripsi "AES-256-GCM"
                 char64 emailIndeks "HMAC-SHA256"
                 text payload "JSON kanonis yang ditandatangani" }
    kunci_tanda { varchar40 id PK "kid"
                  text pemilikId FK "unik parsial bila AKTIF"
                  enum status "AKTIF | NONAKTIF | DICABUT" }
```

**Kunci dan constraint unik**

| Constraint | Kolom | Alasan |
|---|---|---|
| `user_email_key` | `user.email` | Identitas masuk dan kunci pencarian Better Auth; juga kunci `upsert` pada seed (§3). |
| `sertifikat_kode_key` | `sertifikat.kode` | Kode yang tercetak di sertifikat dan diketik pemeriksa di `/verifikasi`. Kode dibangkitkan acak (80 bit); bila bertabrakan, `create` gagal dengan P2002 dan layanan mengulang dengan kode baru (maksimal 3 kali). |
| `kunci_tanda_satu_aktif_per_pemilik` | `kunci_tanda(pemilikId) WHERE status = 'AKTIF'` | Invarian domain: satu penerbit hanya menandatangani dengan satu kunci. Indeks unik **parsial**; `schema.prisma` belum dapat menyatakannya, jadi ditulis manual di `migration.sql` (§2). |
| `session_token_key` | `session.token` | Bawaan Better Auth. |

Tidak ada constraint unik pada `kegiatan(penerbitId, nama)`. Penerbit wajar memakai nama yang sama untuk kegiatan
berulang (misalnya "Seminar Keamanan Siber" setiap tahun). Akibatnya seed tidak dapat memakai `upsert` untuk
kegiatan (§3).

**Aturan onDelete**

| Relasi | Aturan | Alasan, dikaitkan dengan data Tera |
|---|---|---|
| `sertifikat.kegiatanId → kegiatan` | RESTRICT | Sertifikat yang sudah dibagikan adalah bukti di tangan penerima. Dengan CASCADE, satu klik "hapus kegiatan" membuat semua kode sertifikatnya tiba-tiba "tidak terdaftar" saat diverifikasi, tanpa alasan. Penghapusan harus disengaja per sertifikat, atau lewat pencabutan yang tetap memberi pemeriksa alasannya. SET NULL tidak mungkin: kolom wajib, dan sertifikat tanpa kegiatan tidak dapat dicocokkan dengan payload bertanda tangan. |
| `sertifikat.kunciId → kunci_tanda` | RESTRICT | Kunci publik dibutuhkan untuk memverifikasi sertifikat lama. Kunci tidak pernah dihapus, hanya dirotasi (NONAKTIF) atau dicabut (DICABUT). |
| `kegiatan.penerbitId`, `kunci_tanda.pemilikId`, `sertifikat.penerbitId → user` | RESTRICT | Menghapus akun penerbit tidak boleh diam-diam menghapus riwayat penerbitan dan kuncinya. |
| `session.userId`, `account.userId → user` | CASCADE | Sesi dan kredensial tidak bermakna tanpa penggunanya. |

## 2. Skema dan Migrasi

### 2.1 `prisma/schema.prisma` (model domain)

Berkas lengkap: [`prisma/schema.prisma`](../../prisma/schema.prisma). Model Better Auth (`User`, `Session`,
`Account`, `Verification`) dan enum ada di berkas itu.

```prisma
model Kegiatan {
  id             String           @id @default(uuid(7)) @db.Uuid
  nama           String           @db.VarChar(120)
  deskripsi      String?          @db.VarChar(1000)
  kategori       KategoriKegiatan
  lokasi         String           @db.VarChar(120)
  tanggalMulai   DateTime         @db.Date
  tanggalSelesai DateTime?        @db.Date
  penerbitId     String
  penerbit       User             @relation(fields: [penerbitId], references: [id], onDelete: Restrict)
  sertifikat     Sertifikat[]
  dibuatPada     DateTime         @default(now())
  diperbaruiPada DateTime         @updatedAt

  @@index([penerbitId])
  @@map("kegiatan")
}

model Sertifikat {
  id               String           @id @db.Uuid
  kode             String           @unique @db.VarChar(24)
  kegiatanId       String           @db.Uuid
  kegiatan         Kegiatan         @relation(fields: [kegiatanId], references: [id], onDelete: Restrict)
  penerbitId       String
  penerbit         User             @relation("SertifikatPenerbit", fields: [penerbitId], references: [id], onDelete: Restrict)
  namaPenerima     String           @db.VarChar(100)
  peran            PeranSertifikat
  emailTerenkripsi String
  emailIndeks      String           @db.Char(64)
  status           StatusSertifikat @default(TERBIT)
  alasanCabut      String?          @db.VarChar(200)
  dicabutPada      DateTime?
  diterbitkanPada  DateTime
  payload          String
  tandaTangan      String           @db.VarChar(100)
  sidikJari        String           @db.Char(64)
  kunciId          String           @db.VarChar(40)
  kunci            KunciTanda       @relation(fields: [kunciId], references: [id], onDelete: Restrict)
  notifikasiStatus StatusNotifikasi @default(BELUM)
  notifikasiPada   DateTime?
  notifikasiGalat  String?          @db.VarChar(200)
  dibuatPada       DateTime         @default(now())
  diperbaruiPada   DateTime         @updatedAt

  @@index([kegiatanId])
  @@index([emailIndeks])
  @@index([kunciId])
  @@index([penerbitId, diterbitkanPada(sort: Desc)])
  @@map("sertifikat")
}

model KunciTanda {
  id                    String       @id @db.VarChar(40)
  pemilikId             String
  pemilik               User         @relation(fields: [pemilikId], references: [id], onDelete: Restrict)
  kunciPublik           String       @db.VarChar(64)
  kunciPrivatTerbungkus String
  status                StatusKunci  @default(AKTIF)
  dibuatPada            DateTime     @default(now())
  dinonaktifkanPada     DateTime?
  dicabutPada           DateTime?
  dicabutSejak          DateTime?
  alasanCabut           String?      @db.VarChar(200)
  sertifikat            Sertifikat[]

  @@index([pemilikId, status])
  @@map("kunci_tanda")
}
```

Indeks `@@index` pada setiap kolom foreign key ditulis sendiri karena PostgreSQL tidak membuatnya otomatis. Tanpa
indeks itu, daftar sertifikat per kegiatan dan pemeriksaan RESTRICT saat DELETE harus memindai seluruh tabel
sertifikat.

### 2.2 Folder migrasi

Ketiga migrasi ter-commit di `prisma/migrations/` dan diterapkan berurutan pada basis data kosong
([`migrasi.txt`](bukti/modul-06/migrasi.txt)):

```text
3 migrations found in prisma/migrations

Applying migration `20261217203527_awal`
Applying migration `20261217205733_notifikasi_email`
Applying migration `20261222113744_sertifikat_penerbit_terbaru`
...
All migrations have been successfully applied.
```

Potongan `20261217203527_awal/migration.sql`: foreign key RESTRICT hasil Prisma, ditambah indeks unik parsial yang
ditulis manual.

```sql
ALTER TABLE "sertifikat" ADD CONSTRAINT "sertifikat_kegiatanId_fkey" FOREIGN KEY ("kegiatanId")
  REFERENCES "kegiatan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Ditambahkan manual: satu penerbit hanya boleh memiliki satu kunci tanda tangan AKTIF.
-- Prisma belum dapat menyatakan indeks unik parsial di schema.prisma, jadi indeks ini
-- ditulis langsung dan ikut setiap `prisma migrate deploy`.
CREATE UNIQUE INDEX "kunci_tanda_satu_aktif_per_pemilik" ON "kunci_tanda" ("pemilikId") WHERE "status" = 'AKTIF';
```

Potongan `20261222113744_sertifikat_penerbit_terbaru/migration.sql` (Modul 14). SQL bawaan Prisma langsung menambah
kolom `NOT NULL` tanpa nilai bawaan, dan itu gagal di tabel yang sudah berisi. Migrasi ini diubah menjadi tiga
langkah:

```sql
ALTER TABLE "sertifikat" ADD COLUMN "penerbitId" TEXT;
UPDATE "sertifikat" AS s SET "penerbitId" = k."penerbitId" FROM "kegiatan" AS k WHERE k."id" = s."kegiatanId";
ALTER TABLE "sertifikat" ALTER COLUMN "penerbitId" SET NOT NULL;
```

### 2.3 Keluaran `\d` psql

Diambil dengan `psql` di container PostgreSQL. Berkas lengkap ada di [`psql-d.txt`](bukti/modul-06/psql-d.txt):
kolom, indeks, foreign key, dan "Referenced by" untuk ketiga tabel domain. Buktinya keluaran teks asli psql, bukan
gambar. [perlu diisi: tangkapan layar terminal psql bila diminta dalam bentuk gambar]

```text
tera_m06=# \d sertifikat
...
Indexes:
    "sertifikat_pkey" PRIMARY KEY, btree (id)
    "sertifikat_emailIndeks_idx" btree ("emailIndeks")
    "sertifikat_kegiatanId_idx" btree ("kegiatanId")
    "sertifikat_kode_key" UNIQUE, btree (kode)
    "sertifikat_kunciId_idx" btree ("kunciId")
    "sertifikat_penerbitId_diterbitkanPada_idx" btree ("penerbitId", "diterbitkanPada" DESC)
Foreign-key constraints:
    "sertifikat_kegiatanId_fkey" FOREIGN KEY ("kegiatanId") REFERENCES kegiatan(id) ON UPDATE CASCADE ON DELETE RESTRICT
    "sertifikat_kunciId_fkey" FOREIGN KEY ("kunciId") REFERENCES kunci_tanda(id) ON UPDATE CASCADE ON DELETE RESTRICT
    "sertifikat_penerbitId_fkey" FOREIGN KEY ("penerbitId") REFERENCES "user"(id) ON UPDATE CASCADE ON DELETE RESTRICT

tera_m06=# \d kunci_tanda
...
Indexes:
    "kunci_tanda_pkey" PRIMARY KEY, btree (id)
    "kunci_tanda_pemilikId_status_idx" btree ("pemilikId", status)
    "kunci_tanda_satu_aktif_per_pemilik" UNIQUE, btree ("pemilikId") WHERE status = 'AKTIF'::"StatusKunci"
```

## 3. Seed dan Prisma Client

### 3.1 Seed dijalankan dua kali

`npx prisma db seed` dijalankan dua kali berturut-turut pada `tera_m06`
([`seed-dua-kali.txt`](bukti/modul-06/seed-dua-kali.txt)):

```text
## Jalankan ke-1
Running seed command `tsx --conditions=react-server prisma/seed.ts` ...
{"waktu":"2026-12-22T13:17:45.371Z","peristiwa":"kunci_dirotasi","pengguna":"<id>","kidBaru":"kt_054wnsyy7v0y4bnt"}
{"waktu":"2026-12-22T13:17:45.454Z","peristiwa":"sertifikat_dicabut","pengguna":"<id>","sertifikat":"<id>"}
Seed selesai: 4 pengguna, 3 kegiatan, 7 sertifikat, 3 kunci.

## Jalankan ke-2
Running seed command `tsx --conditions=react-server prisma/seed.ts` ...
Seed selesai: 4 pengguna, 3 kegiatan, 7 sertifikat, 3 kunci.
```

Jumlah baris sama, dan jalankan kedua tidak mencatat rotasi atau pencabutan baru. Cara seed tetap aman diulang:

| Data | Cara | Alasan |
|---|---|---|
| Akun (4) | `user.upsert` dengan `where: { email }` | `email` unik, jadi `upsert` dapat memilih antara membuat dan memperbarui. Nama, peran, dan hash kata sandi diperbarui agar `SEED_PASSWORD` yang baru langsung berlaku. |
| Kegiatan (3) | `findFirst({ penerbitId, nama })`, buat bila tidak ada | Tidak ada kunci unik untuk `upsert` (§1). |
| Sertifikat (7) | Diterbitkan hanya bila kegiatannya belum punya sertifikat | Setiap penerbitan menghasilkan kode acak dan tanda tangan baru; tidak ada kunci alami untuk `upsert`. |
| Rotasi kunci Andi | Hanya bila Andi baru punya satu kunci | Tanpa syarat ini, setiap jalankan menambah satu kunci NONAKTIF. |

### 3.2 Mengapa seed Tera **mengimpor** `src/lib/db.ts`

Panduan modul memisahkan seed dari `lib/prisma.ts`. Modul aplikasi itu memuat `import "server-only"` dan singleton
`globalThis` untuk HMR, dua hal yang hanya bermakna di dalam Next.js. Seed Tera sengaja mengambil keputusan lain, dan
syaratnya dibuktikan di bawah.

- **Mengapa mengimpor.** Seed memanggil fungsi layanan yang sama dengan aplikasi (`buatKegiatan`,
  `terbitkanSertifikat`, `rotasiKunci`, `cabutSertifikat`). Fungsi itu memakai klien dari `src/lib/db.ts`. Sertifikat
  seed karena itu melewati jalur yang sama dengan data sungguhan: email dienkripsi AES-256-GCM, indeks HMAC dibuat,
  dan payload ditandatangani Ed25519 dengan kunci yang terbungkus. Seed yang menulis baris mentah lewat `PrismaClient`
  sendiri harus menyalin semua logika kriptografi itu. Salinan itu akan menyimpang diam-diam, dan sertifikat seed
  bisa gagal diverifikasi.
- **Syaratnya.** Perintah seed di `prisma.config.ts` adalah `tsx --conditions=react-server prisma/seed.ts`. Dengan
  kondisi itu, paket `server-only` memakai ekspor kosongnya, persis seperti di Server Component. Tanpa kondisi itu
  seed langsung gagal saat impor, sebelum satu kueri pun terkirim, dan jumlah baris tidak berubah
  ([`seed-tanpa-kondisi.txt`](bukti/modul-06/seed-tanpa-kondisi.txt)):

  ```text
  Error: This module cannot be imported from a Client Component module. It should only be used from a Server Component.
      at Object.<anonymous> (<repo>\node_modules\server-only\index.js:1:7)
  # kode keluar: 1
  # Jumlah baris sesudahnya (...): 4 pengguna, 7 sertifikat
  ```
- **Singleton dan koneksi.** Singleton `globalThis` tidak berpengaruh pada proses seed yang berjalan sekali. Seed
  menutup pool di `finally` (`db.$disconnect()`). `DATABASE_URL`, `SEED_PASSWORD`, dan `TERA_MASTER_KEY` dibaca dari
  environment (`dotenv/config`), tidak pernah ditulis di repositori.

## 4. Operasi CRUD

| Entitas | Aksi / halaman | Metode Prisma | Galat yang ditangani |
|---|---|---|---|
| Kegiatan | Buat: `/dasbor/kegiatan/baru`, `POST /api/v1/kegiatan` | `kegiatan.create` | Validasi Zod: pesan per kolom / 422 |
| Kegiatan | Baca: `/dasbor`, `/dasbor/kegiatan/{id}`, `GET /api/v1/kegiatan[/{id}]` | `findMany`, `findFirst({ id, penerbitId })` | `null` (tidak ada atau milik penerbit lain) → 404; id bukan UUID → 404, tidak diteruskan ke PostgreSQL |
| Kegiatan | Ubah: `/dasbor/kegiatan/{id}/ubah`, `PATCH /api/v1/kegiatan/{id}` | `findFirst` lalu `kegiatan.update` | Tanggal selesai < mulai → VALIDASI; **P2025** → 404 |
| Kegiatan | Hapus: tombol di `/dasbor/kegiatan/{id}`, `DELETE /api/v1/kegiatan/{id}` | `findFirst` (dengan `_count`) lalu `kegiatan.delete` | Masih punya sertifikat → 409; **P2003** (RESTRICT) → 409; **P2025** → 404 |
| Sertifikat | Terbitkan: formulir di `/dasbor/kegiatan/{id}`, `POST /api/v1/kegiatan/{id}/sertifikat` | `findFirst` kegiatan lalu `sertifikat.create` | **P2002** pada `kode` → coba lagi dengan kode baru (maks. 3 percobaan); **P2003** (kegiatan terhapus sebelum INSERT) → 404 |
| Sertifikat | Koreksi, cabut: `/dasbor/sertifikat/{id}`, `PATCH`, `POST .../cabut` | `findFirst` lalu `sertifikat.update` | Sudah dicabut → 409; **P2025** → 404 |
| Sertifikat | Hapus: `/dasbor/sertifikat/{id}`, `DELETE /api/v1/sertifikat/{id}` | `findFirst` lalu `sertifikat.delete` | **P2025** → 404 |
| KunciTanda | Rotasi: `/dasbor/kunci`, `POST /api/v1/kunci/rotasi` | `$transaction(updateMany + create)` | **P2002** (indeks unik parsial) → 409, seluruh transaksi dibatalkan |
| KunciTanda | Cabut: `/dasbor/kunci`, `POST /api/v1/kunci/{kid}/cabut` | `findFirst` lalu `kunciTanda.update` | Sudah dicabut → 409; **P2025** → 404 |

**Celah antara pemeriksaan dan penulisan.** Setiap ubah dan hapus memeriksa kepemilikan dengan `findFirst` lebih dulu,
karena `where: { id }` saja tidak memeriksa pemilik. Baris masih dapat berubah di antara pemeriksaan dan penulisan,
misalnya dihapus dari tab lain atau mendapat sertifikat baru. Sebelum commit `afd2e89`, galat Prisma di celah itu
sampai ke pengguna sebagai 500. Kini [`src/lib/layanan/galat-prisma.ts`](../../src/lib/layanan/galat-prisma.ts)
menerjemahkannya:
- P2025 menjadi TIDAK_DITEMUKAN (404, atau pesan formulir);
- P2003 saat DELETE kegiatan, dan P2002 pada rotasi kunci, menjadi KONFLIK (409);
- P2003 saat INSERT sertifikat (kegiatannya terhapus sesudah diperiksa) menjadi TIDAK_DITEMUKAN (404). Jalur ini terlewat
  di `afd2e89` dan baru ditutup sesudah dokumen ini pertama ditulis (skenario 15, §7).

Celah itu diuji secara pasti di [`tests/integrasi/transaksi.test.ts`](../../tests/integrasi/transaksi.test.ts). Uji
itu menyisipkan perubahan tepat setelah `findFirst` membaca dan sebelum layanan menulis (§6).

**Tangkapan pesan formulir** (build produksi lokal, basis data `tera_test`, sesi sintetis Andi;
[`tangkap-form.txt`](bukti/modul-06/tangkap-form.txt), skrip [`tangkap-form.cjs`](bukti/modul-06/tangkap-form.cjs)):

| Berkas | Skenario | Pesan di formulir |
|---|---|---|
| [`form-rotasi-bersamaan.png`](bukti/modul-06/form-rotasi-bersamaan.png) | **P2002**: "Ya, buat kunci baru" diklik bersamaan di dua tab. Tab lain berhasil (`?pesan=kunci-dirotasi`). | "Kunci sedang dirotasi oleh permintaan lain. Muat ulang halaman untuk melihat kunci aktif." |
| [`form-baris-hilang.png`](bukti/modul-06/form-baris-hilang.png) | Formulir ubah kegiatan dikirim setelah kegiatannya dihapus dari tab lain. | "Kegiatan tidak ditemukan" |
| [`form-hapus-kegiatan-bersertifikat.png`](bukti/modul-06/form-hapus-kegiatan-bersertifikat.png) | Halaman dibuka saat kegiatan belum punya sertifikat; sebuah sertifikat terbit dari tab lain sebelum "Ya, hapus permanen". | "Kegiatan masih memiliki 1 sertifikat. Hapus atau pindahkan sertifikatnya terlebih dahulu." |

Catatan kejujuran tentang tangkapan di atas:
- **Rotasi bersamaan.** Benturan rotasi dari dua tab tertangkap pada percobaan ke-7. Pada enam percobaan sebelumnya
  kedua rotasi berhasil berurutan. Pesannya hanya dapat muncul dari jalur P2002.
- **Ubah kegiatan yang sudah dihapus.** Pada tangkapan ini penghapusan terjadi sebelum `findFirst`. Pesannya karena
  itu datang dari pemeriksaan kepemilikan, bukan dari P2025. Bila penghapusan jatuh tepat di antara `findFirst` dan
  `UPDATE`, jalur P2025 menghasilkan pesan yang sama. Jalur itu dibuktikan oleh uji §6 no. 10, bukan oleh tangkapan
  layar.
- **Hapus kegiatan bersertifikat.** Pesannya juga datang dari pemeriksaan jumlah. Jalur P2003-nya dibuktikan oleh
  uji §6 no. 8.

## 5. Transaksi dan Rollback

### 5.1 Galat RESTRICT saat menghapus tanpa transaksi

DELETE langsung pada kegiatan yang punya dua sertifikat ([`psql-demo.txt`](bukti/modul-06/psql-demo.txt) bagian 1;
skrip [`demo.sql`](bukti/modul-06/demo.sql)):

```text
DELETE FROM kegiatan WHERE nama = 'Pelatihan Next.js Dasar';
ERROR:  update or delete on table "kegiatan" violates RESTRICT setting of foreign key constraint "sertifikat_kegiatanId_fkey" on table "sertifikat"
DETAIL:  Key (id)=(<id>) is referenced from table "sertifikat".
 kegiatan_masih_ada
--------------------
                  1
```

Lewat Prisma, galat yang sama muncul sebagai `PrismaClientKnownRequestError` kode **P2003**. Uji "DELETE kegiatan
yang masih punya sertifikat ditolak basis data (P2003); kedua baris utuh" memeriksanya.

Tera sengaja **tidak** membungkus "hapus sertifikat lalu hapus kegiatan" dalam satu transaksi. Transaksi semacam itu
justru menjalankan penghapusan beruntun yang hendak dicegah RESTRICT (§1).

### 5.2 Rollback: rotasi kunci

Rotasi kunci terdiri dari dua langkah: (1) kunci AKTIF menjadi NONAKTIF, lalu (2) kunci baru dibuat. Bila langkah 2
gagal tanpa transaksi, penerbit tertinggal tanpa kunci aktif. Percobaan SQL pada kunci Bunga, dengan langkah 2
sengaja dibuat gagal karena kolom `kunciPrivatTerbungkus` (NOT NULL) tidak diisi ([`psql-demo.txt`](bukti/modul-06/psql-demo.txt)
bagian 2–3):

| | Sebelum | Langkah 1 | Langkah 2 | Sesudah |
|---|---|---|---|---|
| Tanpa transaksi | AKTIF 1 | `UPDATE 1` | `ERROR: null value in column "kunciPrivatTerbungkus"` | **NONAKTIF 1, AKTIF 0**: langkah 1 tertinggal |
| `BEGIN` … `ROLLBACK` | AKTIF 1 | `UPDATE 1` | galat yang sama; `current transaction is aborted` | **AKTIF 1**: seluruhnya dibatalkan |

Di aplikasi, `rotasiKunci` memakai `db.$transaction(async (tx) => …)`. Uji "langkah kedua gagal → langkah pertama
dibatalkan" membuat pembangkitan pasangan kunci gagal di dalam transaksi. Hasilnya: tetap satu kunci, kunci yang sama,
status AKTIF, dan `dinonaktifkanPada` tetap `null`.

**Pilihan bentuk transaksi.**
- **Bentuk interaktif** `$transaction(async (tx) => …)` dipakai karena `buatKunciBaru` menerima klien transaksi. Fungsi
  yang sama dipakai untuk kunci pertama (di luar transaksi) dan untuk rotasi (di dalam transaksi). Pembangkitan kunci
  dan pembungkusan AES-GCM terjadi di dalam callback, jadi galat apa pun di situ ikut membatalkan langkah 1.
- **Bentuk larik** `$transaction([a, b])` sebenarnya juga atomik untuk dua langkah ini, asalkan kunci dibangkitkan
  sebelum transaksi dimulai.
- **Tingkat isolasi** tetap bawaan PostgreSQL (READ COMMITTED). Dua rotasi bersamaan tidak dicegah dengan
  SERIALIZABLE, tetapi oleh indeks unik parsial. Indeks itu menjaga invarian "satu kunci AKTIF" di semua jalur
  penulisan, termasuk pembuatan kunci pertama saat penerbitan, bukan hanya di fungsi rotasi. Transaksi yang kalah
  dibatalkan seluruhnya (P2002) dan dijawab 409 (§4).

Percobaan SQL bagian 4 menunjukkan indeks itu menolak kunci AKTIF kedua:

```text
ERROR:  duplicate key value violates unique constraint "kunci_tanda_satu_aktif_per_pemilik"
```

## 6. Skenario Uji

Uji otomatis berjalan pada `tera_test`: `npm test` 19 berkas, 227 uji lulus (22 Desember 2026). Kolom "Sebelum
`afd2e89`" adalah hasil uji yang sama pada layanan lama
([`transaksi-sebelum.txt`](bukti/modul-06/transaksi-sebelum.txt), [`transaksi-sesudah.txt`](bukti/modul-06/transaksi-sesudah.txt)).

| # | Skenario | Harapan | Hasil aktual | Sebelum `afd2e89` | Bukti | Lulus |
|---|---|---|---|---|---|---|
| 1 | `prisma migrate deploy` pada basis data kosong | 3 migrasi diterapkan | "All migrations have been successfully applied." | sama | `migrasi.txt` | ✓ |
| 2 | Seed pertama | Data sintetis lengkap | 4 pengguna, 3 kegiatan, 7 sertifikat, 3 kunci | sama | `seed-dua-kali.txt` | ✓ |
| 3 | Seed kedua | Tidak ada baris ganda | Jumlah sama; tidak ada rotasi atau pencabutan baru | sama | `seed-dua-kali.txt` | ✓ |
| 4 | Seed tanpa `--conditions=react-server` | Gagal sebelum menulis | Galat `server-only` saat impor, kode keluar 1, jumlah baris tetap | sama | `seed-tanpa-kondisi.txt` | ✓ |
| 5 | CRUD kegiatan: buat, baca, ubah, hapus | Semua berhasil | Lulus (`kegiatan.test.ts`) | sama | `npm test` | ✓ |
| 6 | DELETE kegiatan bersertifikat langsung di basis data | Ditolak RESTRICT, baris utuh | `ERROR … violates RESTRICT`, kegiatan masih 1; via Prisma: P2003 | sama | `psql-demo.txt` §1, `transaksi.test.ts` | ✓ |
| 7 | Hapus kegiatan lewat formulir setelah sertifikat terbit dari tab lain | Pesan konflik di formulir | "Kegiatan masih memiliki 1 sertifikat…" | sama | `form-hapus-kegiatan-bersertifikat.png` | ✓ |
| 8 | Sertifikat terbit di antara pemeriksaan jumlah dan DELETE | KONFLIK (409), kegiatan utuh | KONFLIK, kegiatan masih ada | **gagal**: P2003 mentah (500) | `transaksi.test.ts` | ✓ |
| 9 | Ubah kegiatan yang dihapus dari tab lain, lewat formulir | Pesan "tidak ditemukan" | "Kegiatan tidak ditemukan" | sama | `form-baris-hilang.png` | ✓ |
| 10 | Baris hilang tepat sebelum UPDATE/DELETE (kegiatan, sertifikat, cabut) | TIDAK_DITEMUKAN (404) | TIDAK_DITEMUKAN pada ketiganya | **gagal**: P2025 mentah (500) | `transaksi.test.ts` | ✓ |
| 11 | Rotasi tanpa transaksi, langkah 2 gagal | Memperlihatkan masalahnya | Langkah 1 tertinggal: NONAKTIF 1, AKTIF 0 | sama | `psql-demo.txt` §2 | ✓ |
| 12 | Rotasi dengan transaksi, langkah 2 gagal | Seluruhnya dibatalkan | Kunci lama tetap AKTIF, tidak ada kunci baru (SQL dan aplikasi) | sama | `psql-demo.txt` §3, `transaksi.test.ts` | ✓ |
| 13 | Menyisipkan kunci AKTIF kedua | Ditolak indeks unik parsial | `duplicate key value violates unique constraint "kunci_tanda_satu_aktif_per_pemilik"` | sama | `psql-demo.txt` §4 | ✓ |
| 14 | Empat rotasi bersamaan | Penolakan berupa KONFLIK; tepat satu AKTIF | Sesuai harapan; di UI tertangkap pada percobaan ke-7 | **gagal**: P2002 mentah (500 / error boundary) | `transaksi.test.ts`, `form-rotasi-bersamaan.png` | ✓ |
| 15 | Kegiatan terhapus di antara pemeriksaan kepemilikan dan INSERT sertifikat | TIDAK_DITEMUKAN (404), tidak ada sertifikat | TIDAK_DITEMUKAN, 0 sertifikat | **gagal**: P2003 mentah (500), juga sesudah `afd2e89` | [`p2003-terbit-sebelum.txt`](bukti/modul-06/p2003-terbit-sebelum.txt), [`-sesudah.txt`](bukti/modul-06/p2003-terbit-sesudah.txt) | ✓ |

**Kelulusan: 15 dari 15 (100%).** Pada layanan sebelum `afd2e89`: 11 dari 15 (73,3%). Keempat skenario yang gagal
berasal dari celah antara pemeriksaan dan penulisan. Skenario 15 ditambahkan kemudian; sesudah perbaikannya,
`npm test` 20 berkas, 241 uji lulus, dan E2E 21/21.

## 7. Kendala dan Penyelesaian

- **Galat Prisma mentah di celah pemeriksaan–penulisan.** Masalah ini ditemukan saat menyusun skenario 8, 10, dan 14.
  Uji ditulis lebih dulu dan gagal pada kode lama (4 gagal, 2 lulus). Pemetaan di `galat-prisma.ts` kemudian membuat
  keenamnya lulus. Aksi rotasi kunci juga belum menangkap galat layanan, sehingga konflik jatuh ke error boundary;
  kini aksi itu mengembalikannya ke formulir.
- **Satu jalur P2003 terlewat.** Pemetaan pertama hanya menangani P2003 pada DELETE kegiatan. Pemeriksaan ulang draf
  Tugas Pendahuluan Modul 7 terhadap kode menemukan arah sebaliknya: kegiatan dihapus tepat sebelum sertifikat
  disisipkan, sehingga foreign key menolak INSERT dan pengguna mendapat 500. Uji skenario 15 ditulis lebih dulu dan gagal
  dengan `P2003` mentah; `buatSertifikatBertanda` kini menerjemahkannya menjadi "Kegiatan tidak ditemukan". Kunci dan
  pengguna tidak pernah dihapus, jadi P2003 pada INSERT itu hanya dapat berasal dari kegiatan.
- **Celah yang bergantung pada waktu sulit diuji.** Benturan dua tab hanya tertangkap sekali dalam tujuh percobaan.
  Uji otomatis karena itu tidak mengandalkan waktu: `findFirst` dibungkus agar perubahan (hapus atau terbitkan)
  terjadi tepat setelah pembacaan.
- **Uji integrasi mengosongkan `tera_test`, termasuk tabel `session`.** Sesi Playwright yang tersimpan menjadi tidak
  sah, dan skrip tangkapan mendapat 401. Penyelesaian: jalankan E2E lebih dulu (global setup mengisi ulang data dan
  sesi), baru skrip tangkapan.
- **Indeks unik parsial tidak dapat dinyatakan di `schema.prisma`.** Indeks itu ditulis manual di `migration.sql`
  dengan komentar. Dikhawatirkan migrasi berikutnya akan menghapusnya, jadi hal ini diperiksa:
  `prisma migrate dev --create-only` pada `tera_m06` menghasilkan migrasi kosong ("-- This is an empty migration.").
  Prisma 7.10 tidak mencoba menghapus indeks itu
  ([`migrate-dev-indeks-parsial.txt`](bukti/modul-06/migrate-dev-indeks-parsial.txt)).

## 8. Catatan Pemanfaatan AI

| Alat | Perintah utama | Bagian yang digunakan | Cara memverifikasi |
|---|---|---|---|
| Claude Code (Claude Opus 5.5) | Permintaan pengguna (asli, bahasa Inggris): "Write it for all modul please, and draft the tugas pendahuluan" | `galat-prisma.ts` dan pemakaiannya di layanan, aksi rotasi, `transaksi.test.ts`, skrip `demo.sql` dan `tangkap-form.cjs`, teks dokumen ini. Skema, migrasi, dan seed dibuat pada milestone sebelumnya (lihat `AI_LOG.md`). | Uji baru dijalankan pada layanan lama (4 gagal) dan baru (6 lulus); `npm test` 227/227; E2E 21/21. Setiap keluaran di dokumen ini disalin dari berkas bukti hasil run hari ini, setelah penyamaran id. Tiga tangkapan layar dibuka dan diperiksa isinya. Klaim "seed gagal tanpa kondisi react-server" dibuktikan dengan menjalankannya, bukan dari dokumentasi. Jalur P2003 pada INSERT (skenario 15) dilaporkan subagen yang mencocokkan draf Tugas Pendahuluan dengan kode; laporan itu diperiksa dengan membaca `buatSertifikatBertanda` dan dengan uji yang gagal sebelum perbaikan. |
