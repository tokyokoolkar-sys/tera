# Kriptografi Tera — kunci publik dan pengelolaan kunci (Tugas 3 Kriptografi, v0.3)

Dokumen ini menjelaskan mekanisme kunci publik pada alur utama (Bagian A) dan fitur pengelolaan kunci
beserta penanganan kompromi (Bagian B). Keputusan dan alternatifnya ada di [`KEPUTUSAN.md`](../KEPUTUSAN.md);
skenario uji dan hasilnya ada di [`EVALUASI.md`](../EVALUASI.md).

## Peta bukti

| Kriteria | Bukti |
|---|---|
| A1 Mekanisme kunci publik di alur utama | [Bagian A1](#a1-tanda-tangan-ed25519-pada-alur-utama); kode `src/lib/kripto/tanda.ts`, `src/lib/layanan/sertifikat.ts` (`tandatanganiIsi`, `terbitkanSertifikat`), `src/lib/sertifikat/verifikasi.ts` |
| A2 Peran kunci dan alur data | [Tabel peran kunci](#a2-peran-kunci), [diagram alur data](#alur-data), [keaslian kunci publik](#keaslian-kunci-publik) |
| A3 Skenario uji alur utama | [`EVALUASI.md` §A3](../EVALUASI.md#a3-skenario-uji-alur-utama) |
| B1 Rancangan fitur | [Bagian B1](#b1-rancangan-fitur-siklus-hidup-kunci-dan-penanganan-kompromi) |
| B2 Keputusan dan alternatif | [`KEPUTUSAN.md`](../KEPUTUSAN.md) |
| B3 Implementasi dan siklus hidup kunci | [Bagian B3](#b3-siklus-hidup-kunci); kode `src/lib/layanan/kunci.ts`, `src/app/dasbor/kunci/page.tsx`, `src/app/api/v1/kunci/` |
| B4 Uji fitur | [`EVALUASI.md` §B4](../EVALUASI.md#b4-uji-fitur-sebelum-dan-sesudah) |

---

## Bagian A — Mekanisme kunci publik pada alur utama

### A1. Tanda tangan Ed25519 pada alur utama

**Kebutuhan.** Pemeriksa (HRD, panitia beasiswa) harus dapat memastikan bahwa sertifikat benar diterbitkan
oleh penerbitnya dan isinya tidak diubah, tanpa akun dan tanpa mempercayai PDF. Ini kebutuhan **integritas
dan keaslian asal**, bukan kerahasiaan, sehingga mekanisme yang tepat adalah **tanda tangan digital**.
Pertukaran kunci atau enkripsi hibrida tidak menjawab kebutuhan ini.

**Alur utama dari masukan sampai keluaran yang dapat diperiksa:**

1. Penerbit mengisi nama, email, dan peran penerima di dasbor (`/dasbor/kegiatan/{id}`) atau lewat
   `POST /api/v1/kegiatan/{id}/sertifikat`. Masukan divalidasi Zod di server.
2. Server menyusun **payload kanonis** (`src/lib/sertifikat/payload.ts`): JSON dengan kunci terurut, tanpa
   spasi, hanya string dan objek (subset RFC 8785), berisi versi, kode, `kid`, waktu terbit, peran, nama
   penerima, kegiatan, dan penerbit. Email **tidak** masuk payload karena payload dapat dibaca siapa pun.
3. Server membuka kunci privat Ed25519 aktif milik penerbit (lihat B3) dan menandatangani
   `"tera-sertifikat-v1\0" ‖ payload` dengan `crypto.sign(null, pesan, kunciPrivat)`.
4. Payload, tanda tangan (64 byte, base64url), `kid`, dan sidik jari SHA-256 payload disimpan.
5. Penerima mengunduh berkas `.tera.json` (`{format, versi, payload, tandaTangan}`), atau membagikan kodenya.
6. Pemeriksa membuka `/verifikasi`, memasukkan kode atau mengunggah berkas (atau memanggil
   `GET /api/v1/verifikasi/{kode}` / `POST /api/v1/verifikasi`). Server menilai ulang setiap kali.
7. Keluaran: status **SAH**, **DICABUT**, **TIDAK SAH**, atau **PALSU** beserta alasan, isi sertifikat,
   `kid`, dan sidik jari kunci publik penanda tangan.

**Algoritma dan parameter sesuai dokumentasi resmi.**

| Hal | Nilai | Rujukan |
|---|---|---|
| Algoritma | Ed25519 (PureEdDSA, tanpa prehash) | RFC 8032 §5.1; disetujui NIST FIPS 186-5 §7 |
| Implementasi | `node:crypto` (`generateKeyPairSync("ed25519")`, `sign(null, …)`, `verify(null, …)`), yang memakai OpenSSL 3 | Dokumentasi Node.js `crypto.sign`: algoritma `null` untuk Ed25519 |
| Kunci publik | 32 byte mentah, base64url (anggota `x` JWK) | RFC 8037 §2 |
| Tanda tangan | 64 byte, base64url | RFC 8032 §5.1.6 |
| Keamanan | ±128 bit | RFC 8032 |
| Pemisah domain | Awalan `tera-sertifikat-v1\0` sebelum payload | Mencegah tanda tangan dipakai ulang di konteks lain |
| Keacakan | Tidak butuh nonce acak saat menandatangani (deterministik); pembangkitan kunci memakai CSPRNG OpenSSL | RFC 8032 §5.1.5–5.1.6 |

**Gagal tertutup.** Penilaian (`src/lib/sertifikat/verifikasi.ts`) berjalan berurutan dan setiap langkah yang
gagal menghasilkan status tidak sah, bukan galat atau SAH:

| Urutan | Pemeriksaan | Bila gagal |
|---|---|---|
| 0 | Masukan: format kode, ukuran ≤ 8 KB, JSON berkas, payload kanonis sesuai skema versi 1 | MASUKAN_TIDAK_SAH (400) |
| 1 | `kid` dikenal di registri | PALSU |
| 2 | Tanda tangan Ed25519 sah untuk kunci itu; galat apa pun dari impor kunci atau verifikasi → `false` | PALSU |
| 3 | Kode terdaftar | TIDAK_SAH (tanda tangan sah tetapi tidak tercatat, mis. dari kunci curian) |
| 4 | Payload dan tanda tangan sama dengan versi tercatat; kolom tercatat sama dengan isi payload | TIDAK_SAH (versi lama) / PALSU (catatan diubah) |
| 5 | Kunci tidak dicabut sejak sebelum sertifikat ditandatangani | TIDAK_SAH |
| 6 | Sertifikat tidak dicabut penerbit | DICABUT |
| — | Semua lolos | SAH (dengan catatan bila kunci dicabut setelah sertifikat terbit) |

Pada sisi penandatanganan, kunci privat yang gagal dibuka (KEK salah, AAD tidak cocok, ciphertext rusak)
melempar galat dan penerbitan dibatalkan; tidak ada jalur yang menerbitkan sertifikat tanpa tanda tangan.

### A2. Peran kunci

| Kunci | Jenis | Pembuat | Pemegang | Tujuan | Tempat penyimpanan | Masa berlaku |
|---|---|---|---|---|---|---|
| Kunci privat penerbit (`kt_…`) | Ed25519, privat | Server Tera (`buatPasanganKunci`) saat penerbitan pertama atau rotasi | Server, atas nama satu penerbit; tidak pernah dikirim ke klien | Menandatangani payload sertifikat | Tabel `kunci_tanda.kunciPrivatTerbungkus`: PKCS#8 DER yang dibungkus AES-256-GCM dengan KEK; AAD `tera:kunci-tanda:{kid}:{pemilikId}:v1` | Sampai dirotasi (NONAKTIF) atau dicabut (DICABUT) |
| Kunci publik penerbit | Ed25519, publik | Bersama kunci privat | Publik | Memverifikasi tanda tangan | `kunci_tanda.kunciPublik`; disajikan di `GET /api/v1/kunci` (JWK) | Tetap disimpan selama ada sertifikat yang merujuknya (`onDelete: Restrict`) |
| Kunci induk `TERA_MASTER_KEY` | 32 byte acak | Pengelola server (`npm run kunci:baru`) | Pengelola server | Sumber HKDF untuk tiga subkunci di bawah | Environment variable; **tidak** di basis data atau repositori | Sampai diganti manual (lihat batas) |
| KEK pembungkus kunci | AES-256, simetris | Diturunkan HKDF-SHA256 dari kunci induk, `info = tera/kek/kunci-tanda/v1` | Proses server (di memori) | Membungkus/membuka kunci privat penerbit | Tidak disimpan; diturunkan saat dibutuhkan | Mengikuti kunci induk |
| Kunci enkripsi email | AES-256, simetris | HKDF, `info = tera/aead/email-penerima/v1` | Proses server | Enkripsi email penerima (AAD terikat id sertifikat) | Tidak disimpan | Mengikuti kunci induk |
| Kunci indeks email | HMAC-SHA256 | HKDF, `info = tera/hmac/indeks-email/v1` | Proses server | Indeks buta untuk mencari sertifikat milik penerima | Tidak disimpan | Mengikuti kunci induk |
| `BETTER_AUTH_SECRET` | Rahasia simetris | Pengelola server | Pengelola server | Menandatangani cookie sesi | Environment variable | Sampai diganti (semua sesi menjadi tidak sah) |

### Alur data

```mermaid
flowchart LR
  subgraph Penerbit
    F[Formulir / API<br/>nama, email, peran]
  end
  subgraph "Server Tera"
    V[Validasi Zod] --> P[Payload kanonis<br/>tanpa email]
    K[(kunci_tanda<br/>privat terbungkus)] -->|buka dengan KEK<br/>HKDF dari TERA_MASTER_KEY| S[Ed25519 sign]
    P --> S
    S --> DB[(sertifikat:<br/>payload, tandaTangan, kid,<br/>email AES-GCM, indeks HMAC)]
    R[Registri /api/v1/kunci<br/>JWK + sidik jari]
    Q[Penilaian verifikasi<br/>gagal tertutup]
  end
  subgraph Penerima
    B[Berkas .tera.json<br/>atau kode]
  end
  subgraph Pemeriksa
    H[Hasil: SAH / DICABUT /<br/>TIDAK SAH / PALSU<br/>+ sidik jari kunci]
  end
  F --> V
  DB -->|unduh| B
  B -->|kode / berkas| Q
  DB --> Q
  K -->|kunci publik + status| Q
  K --> R
  Q --> H
  R -. "sidik jari dicocokkan<br/>dengan pengumuman penerbit" .-> H
```

Kunci privat tidak pernah meninggalkan server dalam bentuk terbuka: ia hanya dibuka di memori proses
untuk satu operasi tanda tangan. Kunci publik didistribusikan lewat registri dan ditampilkan bersama
setiap hasil verifikasi.

### Keaslian kunci publik

Registri dan halaman verifikasi berasal dari server yang sama. Mencocokkan sidik jari di halaman hasil
dengan sidik jari di registri **tidak** membuktikan apa pun bila server itu sendiri disusupi, karena
penyusup dapat mengganti keduanya. Karena itu Tera memakai **sidik jari yang diumumkan di luar jalur
(out-of-band)**:

1. Sidik jari = SHA-256 atas 32 byte kunci publik mentah, ditulis heksadesimal besar berkelompok empat
   (`488A D3A6 8AB2 …`, 64 digit). Fungsi: `sidikJariKunci()` di `src/lib/kripto/tanda.ts`.
2. Penerbit melihat sidik jari kunci aktifnya di `/dasbor/kunci` dan mengumumkannya di kanal resmi
   lembaganya (situs himpunan, unggahan media sosial resmi, atau surat tugas panitia).
3. Pemeriksa membandingkan sidik jari pada hasil verifikasi dengan pengumuman tersebut. Bila berbeda, kunci
   itu bukan milik penerbit yang diklaim, walaupun tanda tangannya sah secara matematis.
4. Registri `GET /api/v1/kunci` (bentuk JWK, RFC 8037) memungkinkan pihak ketiga menyimpan salinan dan
   memverifikasi tanda tangan secara mandiri, serta mendeteksi bila kunci untuk `kid` yang sama pernah diganti.

Pilihan ini dan alternatifnya (sertifikat X.509 dari CA, log transparansi) dibahas di `KEPUTUSAN.md` K4.

---

## Bagian B — Fitur: siklus hidup kunci penanda tangan dan penanganan kompromi

### B1. Rancangan fitur siklus hidup kunci dan penanganan kompromi

**Masalah.** Tanda tangan hanya sekuat kerahasiaan kuncinya. Bila akun panitia dibobol (kata sandi bocor, sesi
di laptop yang hilang) atau kunci privat bocor dari cadangan server, penyusup dapat menerbitkan sertifikat
yang tanda tangannya sah, misalnya "Juara 1 Lomba CTF" atas nama siapa pun. Tanpa fitur ini, pemeriksa tidak
dapat membedakan sertifikat penyusup dari sertifikat asli, dan satu-satunya jalan keluar bagi panitia adalah
mencabut sertifikat satu per satu, padahal mereka tidak tahu sertifikat mana yang dibuat penyusup.

**Pengguna yang dilayani.**

| Pengguna | Kebutuhan terhadap fitur |
|---|---|
| Penerbit (panitia, himpunan) | Satu tindakan untuk menggugurkan semua yang mungkin dibuat penyusup sejak waktu kejadian, tanpa membatalkan ratusan sertifikat sah yang sudah dibagikan; tetap dapat menerbitkan setelahnya; dapat mengganti kunci secara rutin |
| Penerima (mahasiswa) | Sertifikat sahnya tetap SAH setelah insiden di pihak panitia |
| Pemeriksa | Tahu bila sertifikat ditandatangani kunci yang sudah dinyatakan bocor; dapat mencocokkan kunci dengan pengumuman resmi penerbit |

**Ancaman yang dihadapi.**

| Ancaman | Contoh | Kontrol dalam fitur |
|---|---|---|
| Penyusup menerbitkan sertifikat palsu dengan akun/kunci penerbit | Akun dibobol, sertifikat "Pemenang" diterbitkan | Pencabutan kunci dengan waktu dugaan bocor (`dicabutSejak`): semua tanda tangan sejak waktu itu TIDAK SAH |
| Penyusup mengubah sertifikat yang sudah ada | Koreksi nama/peran lewat akun yang dibobol | Koreksi menandatangani ulang dengan waktu baru, sehingga ikut gugur bila masuk jendela kompromi; berkas lama tetap TIDAK SAH karena berbeda dari catatan |
| Kunci privat bocor dari basis data atau cadangan | Dump tabel `kunci_tanda` | Kunci privat dibungkus AES-256-GCM dengan KEK yang tidak ada di basis data; AAD mengikat kunci ke `kid` dan pemiliknya sehingga tidak dapat dipindah ke penerbit lain |
| Pemakaian kunci terlalu lama memperbesar dampak kebocoran | Satu kunci dipakai bertahun-tahun | Rotasi: kunci lama NONAKTIF (masih memverifikasi), kunci baru menandatangani |
| Pemalsuan kunci publik | Server palsu menyajikan kunci lain atas nama penerbit | Sidik jari diumumkan out-of-band; registri publik |
| Dua kunci aktif akibat permintaan bersamaan | Penerbitan pertama paralel | Indeks unik parsial `kunci_tanda_satu_aktif_per_pemilik` + penanganan galat P2002 |

**Cara kerja.**

- **Pembangkitan:** kunci dibuat otomatis saat penerbit pertama kali menerbitkan, atau saat rotasi.
- **Rotasi** (`/dasbor/kunci` → *Rotasi kunci*, atau `POST /api/v1/kunci/rotasi`): dalam satu transaksi, kunci
  AKTIF menjadi NONAKTIF dan kunci baru dibuat. Sertifikat lama tetap SAH.
- **Pencabutan karena kompromi** (`/dasbor/kunci` → *Cabut kunci ini…*, atau `POST /api/v1/kunci/{kid}/cabut`):
  penerbit memasukkan alasan dan **waktu dugaan bocor** (opsional, default sekarang, tidak boleh di masa depan;
  diisi dalam zona waktu peramban dan dikirim sebagai ISO 8601 UTC).
  - Sertifikat yang ditandatangani **sejak** waktu itu → **TIDAK SAH**, dengan alasan "Kunci penanda tangan
    dinyatakan bocor sejak …".
  - Sertifikat yang ditandatangani **sebelum** waktu itu → tetap **SAH** dengan catatan bahwa kuncinya kini dicabut.
  - Penerbitan berikutnya otomatis memakai kunci baru.
- **Pemulihan:** sertifikat sah yang kebetulan terbit di dalam jendela kompromi ditandatangani ulang dengan kunci
  baru melalui *Koreksi* tanpa mengubah isinya; hasilnya SAH kembali (diuji).
- **Registri dan sidik jari:** setiap kunci (aktif, nonaktif, dicabut) tersedia di registri publik beserta statusnya.

**Asumsi.**

1. Server Tera dan proses Node.js-nya dipercaya selama berjalan; kunci privat dibuka di memori proses itu.
2. `TERA_MASTER_KEY` hanya ada di environment server dan tidak bocor bersama basis data.
3. Waktu `diterbitkanPada` ditetapkan server dan disertakan dalam payload bertanda tangan; jam server akurat.
4. Penerbit dapat memperkirakan waktu dugaan bocor. Bila ragu, memilih waktu lebih awal lebih aman (lebih
   banyak sertifikat gugur, tetapi dapat dipulihkan dengan tanda tangan ulang).
5. Pemeriksa memverifikasi secara daring ke instans Tera yang benar, atau membandingkan sidik jari dengan
   pengumuman resmi penerbit.

**Batas keamanan (yang tidak dijamin).**

- **Penyusup yang menguasai proses server saat berjalan** dapat menandatangani apa pun selama ia berkuasa.
  Pencabutan membatasi dampaknya setelah insiden diketahui, bukan mencegahnya.
- **Penyusup dengan akses tulis ke basis data dan kunci privat** dapat menulis baris sertifikat dengan waktu
  terbit mundur, sebelum jendela kompromi. Tera tidak memakai stempel waktu tepercaya pihak ketiga (RFC 3161)
  atau log transparansi; ini risiko residual.
- **Pemeriksaan pencabutan memerlukan koneksi ke Tera.** Berkas yang diverifikasi luring dengan salinan
  registri lama tidak mengetahui pencabutan yang lebih baru.
- **Kompromi `TERA_MASTER_KEY`** membuka semua kunci privat dan email. Rotasi kunci induk (membungkus ulang
  semua kunci dan mengenkripsi ulang email) belum diterapkan; prosedurnya dicatat sebagai pekerjaan Final Project.
- **Keaslian kunci publik bergantung pada penerbit mengumumkan sidik jarinya.** Tera tidak dapat memaksa ini;
  tanpa pengumuman, pemeriksa mempercayai server Tera.
- Algoritma tidak diciptakan sendiri: hanya primitif standar dari OpenSSL melalui `node:crypto`.

### B3. Siklus hidup kunci

```mermaid
stateDiagram-v2
  [*] --> AKTIF: dibangkitkan (penerbitan pertama / rotasi)
  AKTIF --> NONAKTIF: rotasi (kunci baru menjadi AKTIF)
  AKTIF --> DICABUT: dugaan kompromi (alasan, sejak)
  NONAKTIF --> DICABUT: dugaan kompromi (alasan, sejak)
  NONAKTIF --> NONAKTIF: tetap memverifikasi sertifikat lama
  DICABUT --> DICABUT: tetap memverifikasi yang terbit sebelum waktu bocor (dengan catatan)
```

| Tahap | Implementasi | Bukti uji |
|---|---|---|
| Pembangkitan | `generateKeyPairSync("ed25519")` saat dibutuhkan; `kid` = `kt_` + 16 karakter base32 acak (80 bit). Permintaan bersamaan menghasilkan satu kunci (indeks unik parsial, galat P2002 → ambil kunci yang sudah ada) | "penerbitan pertama yang bersamaan tetap menghasilkan satu kunci aktif"; "indeks unik parsial…" |
| Penyimpanan | Kunci privat PKCS#8 DER dibungkus AES-256-GCM (nonce 96 bit acak) dengan KEK hasil HKDF; AAD memuat `kid` dan pemilik. Kunci publik disimpan terbuka | "kunci privat tersimpan terbungkus dan terikat pada pemiliknya"; unit "KEK yang salah ditolak", "kunci terbungkus milik kid atau pemilik lain ditolak" |
| Penggunaan | Dibuka di memori hanya untuk satu tanda tangan; tidak pernah dikirim ke klien atau API (`kunciPublikDto` hanya berisi kunci publik) | API "GET /kunci (publik) → JWK OKP Ed25519 tanpa materi kunci privat" |
| Rotasi | Transaksi: AKTIF → NONAKTIF (`dinonaktifkanPada`), kunci baru AKTIF. Dicatat di log (`kunci_dirotasi`) | "setelah rotasi, sertifikat lama tetap SAH dan sertifikat baru memakai kid baru"; API rotasi → 201 |
| Pencabutan | `status = DICABUT`, `dicabutPada`, `dicabutSejak`, `alasanCabut`; hanya pemilik (lainnya 404); tidak dapat dicabut dua kali (409); `sejak` di masa depan ditolak (422). Dicatat di log (`kunci_dicabut`) | Lihat B4 di `EVALUASI.md` |
| Penanganan kompromi | Jendela waktu pada verifikasi; penerbitan selanjutnya memakai kunci baru; pemulihan sertifikat sah dengan tanda tangan ulang | "manfaat penanganan kompromi (sebelum → sesudah)…"; "pemulihan: …" |
| Pengarsipan | Kunci tidak pernah dihapus selama ada sertifikat yang merujuknya (`onDelete: Restrict`) agar sertifikat lama tetap dapat diverifikasi | Skema `prisma/schema.prisma` |

### Prosedur bila kunci diduga bocor

1. Masuk sebagai penerbit, buka **Kunci tanda tangan** (`/dasbor/kunci`).
2. Pada kunci aktif, pilih **Cabut kunci ini karena diduga bocor…**, isi alasan dan waktu paling awal yang
   mungkin menjadi awal kebocoran. Kirim.
3. Bila akun yang dibobol, keluar dari semua perangkat dan minta pengelola Tera mengatur ulang kata sandi.
   Halaman ganti kata sandi dan pencabutan semua sesi dari antarmuka belum ada di v0.3 (lihat
   `docs/keamanan.md`, keterbatasan).
4. Periksa daftar sertifikat yang terbit sejak waktu tersebut. Yang sah: buka sertifikatnya dan simpan
   **Koreksi** tanpa mengubah isi untuk menandatanganinya ulang dengan kunci baru. Yang dibuat penyusup:
   biarkan (sudah TIDAK SAH) atau cabut agar alasannya tampil.
5. Umumkan sidik jari kunci baru di kanal resmi lembaga.
