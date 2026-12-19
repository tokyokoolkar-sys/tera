# KEPUTUSAN — Catatan keputusan desain kriptografi Tera

Setiap keputusan memuat konteks, alternatif yang dibandingkan dengan kriteria, pilihan dan alasannya,
konsekuensi, pemicu peninjauan ulang, dan bukti (uji otomatis atau ukuran). Rancangan lengkap ada di
[`docs/kriptografi.md`](docs/kriptografi.md); hasil uji di [`EVALUASI.md`](EVALUASI.md).

| No | Keputusan | Pilihan | Tanggal |
|---|---|---|---|
| K1 | Algoritma tanda tangan sertifikat | Ed25519 | 2026-12-18 |
| K2 | Penanganan kompromi kunci | Pencabutan kunci dengan waktu dugaan bocor | 2026-12-18 |
| K3 | Penyimpanan kunci privat penerbit | Dibungkus AES-256-GCM dengan KEK turunan HKDF, di basis data | 2026-12-18 |
| K4 | Cara memastikan keaslian kunci publik | Registri publik + sidik jari diumumkan di luar jalur | 2026-12-18 |
| K5 | Kepemilikan kunci | Satu kunci aktif per penerbit, bukan satu kunci platform | 2026-12-18 |
| K6 | Perlindungan email penerima saat tersimpan (v0.2, Tugas 2 Kriptografi) | AES-256-GCM dengan AAD per baris + indeks buta HMAC-SHA256 | 2026-12-18, dicatat 2026-12-19 |

---

## K1. Algoritma tanda tangan: Ed25519

**Konteks.** Sertifikat harus dapat diperiksa keaslian dan keutuhannya oleh siapa pun. Tanda tangan ikut
tersimpan di berkas `.tera.json` dan basis data, dan diverifikasi setiap kali halaman hasil dibuka.

**Alternatif dan kriteria.** Ukuran diukur dengan [`scripts/ukur-tanda.mjs`](scripts/ukur-tanda.mjs)
(payload sertifikat 399 byte; Node v26.12.1, OpenSSL 3.5.9; laptop pengembang, 18 Des 2026; dijalankan dua
kali, laju tanda tangan dan verifikasi antarjalan berselisih < 3%).

| Kriteria | Ed25519 | ECDSA P-256 / SHA-256 | RSA-PSS 3072 / SHA-256 |
|---|---|---|---|
| Tingkat keamanan | ±128 bit | ±128 bit | ±128 bit |
| Risiko kesalahan penerapan | Rendah: tanpa nonce acak saat menandatangani, tanpa pilihan parameter (hash, encoding, salt) | Sedang: nonce acak per tanda tangan; nonce yang bocor atau berulang membuka kunci privat; ada pilihan encoding DER/P1363 | Sedang: harus memilih padding PSS, panjang salt, dan hash dengan benar |
| Deterministik (diukur) | Ya | Tidak (nonce acak) | Tidak (salt PSS acak) |
| Kunci publik, SPKI DER (diukur) | 44 byte (32 byte mentah) | 91 byte | 422 byte |
| Tanda tangan (diukur) | 64 byte | 64 byte (P1363) | 384 byte |
| Tanda tangan/detik (diukur) | 38.823 | 54.777 | 875 |
| Verifikasi/detik (diukur) | 14.178 | 21.743 | 34.808 |
| Standar | RFC 8032; NIST FIPS 186-5 | FIPS 186-5 | FIPS 186-5 |
| Dukungan `node:crypto` dan Web Crypto | Ya | Ya | Ya |

**Keputusan.** Ed25519. Ketiganya jauh melampaui kebutuhan kinerja (satu kegiatan kampus menerbitkan
puluhan sampai ratusan sertifikat), jadi kecepatan bukan penentu. ECDSA P-256 bahkan lebih cepat pada
mesin ini. Ed25519 dipilih karena paling sedikit peluang salah pakai (tidak ada nonce acak yang dapat
bocor, tidak ada parameter yang harus dipilih), kuncinya paling kecil (mudah ditampilkan sebagai sidik jari
dan disimpan di registri), dan sudah disetujui FIPS 186-5.

**Konsekuensi.**
- (+) Implementasi tanda tangan cukup `sign(null, pesan, kunci)`; tidak ada konfigurasi yang dapat keliru.
- (+) Tanda tangan dan kunci publik ringkas di berkas, basis data, dan JWK.
- (−) Verifikasi ±35% lebih lambat daripada ECDSA P-256 pada mesin uji; tidak berarti pada skala Tera.
- (−) Sebagian perangkat lama (HSM atau pustaka lama) hanya mendukung ECDSA/RSA; memindahkan kunci ke HSM
  seperti itu memerlukan algoritma lain.

**Pemicu peninjauan ulang.** Kunci harus dipindah ke HSM/KMS yang tidak mendukung Ed25519; volume
verifikasi melampaui ±10.000 per detik per instans; standar kampus atau mitra mewajibkan X.509 dengan
ECDSA/RSA; atau kebutuhan tahan komputer kuantum (ML-DSA, FIPS 204) menjadi persyaratan.

**Bukti.** Uji unit `tests/unit/kripto/tanda.test.ts`: "Ed25519 deterministik…", "sapuan bit: membalik bit
mana pun pada tanda tangan membuat verifikasi gagal", "kunci publik penerbit lain menolak tanda tangan",
"pemisah domain…". Ukuran di tabel atas.

---

## K2. Penanganan kompromi kunci: pencabutan dengan waktu dugaan bocor

**Konteks.** Bila akun penerbit dibobol atau kunci privat bocor, penyusup dapat membuat sertifikat dengan
tanda tangan sah. Penerbit biasanya tahu kira-kira *kapan* insiden terjadi, tetapi tidak tahu *sertifikat
mana* yang dibuat penyusup.

**Alternatif dan kriteria.**

| Kriteria | A. Cabut kunci dengan waktu dugaan bocor (dipilih) | B. Cabut kunci, semua sertifikatnya gugur | C. Hanya cabut sertifikat satu per satu (CRL per sertifikat) |
|---|---|---|---|
| Sertifikat penyusup yang tidak diketahui penerbit ikut gugur | Ya, semua yang ditandatangani sejak waktu itu | Ya | Tidak; hanya yang ditemukan |
| Sertifikat sah sebelum insiden tetap berlaku | Ya, dengan catatan | Tidak; semua harus diterbitkan ulang dan dibagikan ulang | Ya |
| Jumlah tindakan penerbit | Satu | Satu, ditambah penerbitan ulang massal | Sebanyak sertifikat palsu, dan bergantung pada menemukan semuanya |
| Kerumitan penerapan | Sedang: kolom `dicabutSejak` dan satu pembanding waktu pada verifikasi | Rendah | Rendah (sudah ada untuk kasus salah terbit) |
| Ketergantungan pada waktu terbit yang jujur | Ya (lihat konsekuensi) | Tidak | Tidak |

**Keputusan.** Alternatif A, dengan C tetap tersedia untuk kasus salah terbit biasa. A adalah satu-satunya
pilihan yang sekaligus menggugurkan sertifikat penyusup yang tidak diketahui dan mempertahankan sertifikat
sah yang sudah dibagikan. Ini sejalan dengan konsep *invalidity date* pada RFC 5280 §5.3.2: tanggal
dugaan kompromi dapat lebih awal daripada tanggal pencabutan.

**Konsekuensi.**
- (+) Satu tindakan di `/dasbor/kunci`; penerbitan berikutnya otomatis memakai kunci baru.
- (+) Pemeriksa melihat alasan yang jelas: "Kunci penanda tangan dinyatakan bocor sejak …".
- (−) Sertifikat sah yang terbit di dalam jendela ikut gugur dan harus ditandatangani ulang
  (lewat *Koreksi* tanpa mengubah isi; diuji).
- (−) Bergantung pada `diterbitkanPada` yang ditetapkan server. Penyusup yang memiliki kunci **dan** akses
  tulis basis data dapat memundurkan waktu; tidak ada stempel waktu tepercaya pihak ketiga (risiko residual).
- (−) Pemeriksaan pencabutan memerlukan verifikasi daring.

**Pemicu peninjauan ulang.** Ada kasus nyata penyusup dengan akses tulis basis data (perlu stempel waktu
RFC 3161 atau log transparansi); verifikasi luring menjadi kebutuhan utama (perlu daftar pencabutan yang
ditandatangani); atau penerbit sering salah memperkirakan waktu bocor sehingga penandatanganan ulang massal
perlu dibuat otomatis.

**Bukti.** `tests/integrasi/sertifikat.test.ts`: "manfaat penanganan kompromi (sebelum → sesudah)…",
"pemulihan: sertifikat sah yang terbit dalam jendela kompromi…", "kunci dicabut sejak sebelum terbit →
TIDAK_SAH; terbit sebelum waktu bocor → SAH dengan catatan". Unit `tests/unit/verifikasi.test.ts` kasus 8–9.

---

## K3. Penyimpanan kunci privat: dibungkus KEK di basis data

**Konteks.** Server harus menandatangani atas nama penerbit tanpa penerbit memegang perangkat khusus. Basis
data dicadangkan dan dapat bocor; environment server lebih terlindungi.

**Alternatif dan kriteria.**

| Kriteria | A. Dibungkus AES-256-GCM, KEK dari HKDF(kunci induk di env) (dipilih) | B. Kunci privat terbuka di basis data | C. Kunci dipegang penerbit di peramban (Web Crypto, tidak dapat diekspor) | D. KMS/HSM awan |
|---|---|---|---|---|
| Dump basis data membuka kunci | Tidak (perlu juga kunci induk) | Ya | Tidak | Tidak |
| Kunci terikat ke pemilik (tidak dapat ditukar baris) | Ya, AAD memuat `kid` dan pemilik | Tidak | Ya | Ya |
| Penerbit dapat menandatangani dari perangkat mana pun | Ya | Ya | Tidak; hilang bila data peramban dihapus | Ya |
| Biaya dan ketersediaan di lingkungan kuliah | Gratis, hanya `node:crypto` | Gratis | Gratis | Berbayar atau butuh akun awan |
| Rotasi dan pencabutan dari server | Ya | Ya | Sulit: server tidak memegang kunci | Ya |
| Perlindungan bila proses server disusupi | Tidak | Tidak | Ya | Sebagian (kunci tidak dapat diekspor) |

**Keputusan.** Alternatif A. B tidak dapat diterima karena satu kebocoran cadangan membuka semua kunci. C
paling aman terhadap server yang disusupi, tetapi membuat penerbit kehilangan kemampuan menandatangani bila
pindah perangkat atau membersihkan peramban, dan pencabutan menjadi sulit. D adalah arah yang benar untuk
produksi tetapi berbayar dan di luar lingkungan mata kuliah. A memberi perlindungan terhadap kebocoran basis
data dengan biaya nol, dan AAD mencegah kunci dipindah ke penerbit lain.

**Konsekuensi.**
- (+) Kebocoran basis data saja tidak membuka kunci privat.
- (+) HKDF memisahkan KEK dari kunci enkripsi email dan kunci indeks, walau berasal dari satu rahasia.
- (−) `TERA_MASTER_KEY` menjadi rahasia tunggal yang sangat penting; kehilangannya membuat kunci dan email
  tidak dapat dibuka, kebocorannya membuka semuanya.
- (−) Rotasi kunci induk (bungkus ulang) belum diterapkan.

**Pemicu peninjauan ulang.** Tera dideploy untuk lembaga sungguhan (pindah ke KMS, D); ada kebutuhan rotasi
kunci induk berkala; atau insiden kebocoran environment.

**Bukti.** `tests/integrasi/sertifikat.test.ts`: "kunci privat tersimpan terbungkus dan terikat pada
pemiliknya", "ciphertext email yang dipindah ke baris lain gagal didekripsi (AAD mengikat id)". Unit
`tests/unit/kripto/tanda.test.ts`: "KEK yang salah ditolak (gagal tertutup)", "kunci terbungkus milik kid
atau pemilik lain ditolak karena AAD berbeda".

---

## K4. Keaslian kunci publik: registri + sidik jari out-of-band

**Konteks.** Tanda tangan yang sah hanya berarti bila kunci publiknya benar milik penerbit yang diklaim.

**Alternatif dan kriteria.**

| Kriteria | A. Registri publik + sidik jari diumumkan penerbit di kanal resmi (dipilih) | B. Sertifikat X.509 dari CA kampus | C. Log transparansi (gaya Certificate Transparency) | D. Hanya mempercayai server Tera |
|---|---|---|---|---|
| Tahan terhadap server Tera yang menyajikan kunci palsu | Ya, bila pemeriksa mencocokkan sidik jari | Ya | Ya (terdeteksi) | Tidak |
| Butuh pihak ketiga | Tidak | CA kampus (belum ada) | Operator log | Tidak |
| Kerumitan | Rendah | Tinggi: penerbitan, rantai, CRL/OCSP | Tinggi | Sangat rendah |
| Beban pada pemeriksa | Mencocokkan 64 digit (atau beberapa kelompok awal) | Otomatis oleh pustaka | Otomatis | Tidak ada |

**Keputusan.** Alternatif A, dengan D sebagai perilaku bawaan bila pemeriksa tidak mencocokkan. B dan C
memberi jaminan lebih kuat tetapi membutuhkan infrastruktur yang tidak tersedia di kampus. Sidik jari
membuat jaminan itu dapat diperiksa manusia tanpa infrastruktur tambahan.

**Konsekuensi.**
- (+) Pemeriksa yang teliti dapat mendeteksi penggantian kunci walaupun server Tera disusupi.
- (−) Bergantung pada penerbit mengumumkan sidik jari; pemeriksa yang tidak mencocokkan hanya mempercayai server.

**Pemicu peninjauan ulang.** Kampus menyediakan CA internal; atau ada pihak yang perlu verifikasi otomatis
lintas instans.

**Bukti.** Sidik jari tampil di `/dasbor/kunci`, halaman hasil verifikasi, dan `GET /api/v1/kunci`; uji API
"GET /verifikasi/{kode} tanpa sesi → 200 SAH beserta sidik jari kunci" memeriksa formatnya (64 digit hex,
berkelompok empat).

---

## K5. Satu kunci aktif per penerbit, bukan satu kunci platform

**Konteks.** Tera melayani banyak penerbit (himpunan, panitia, dosen) pada satu instans.

| Kriteria | A. Kunci per penerbit (dipilih) | B. Satu kunci untuk seluruh platform |
|---|---|---|
| Dampak satu akun penerbit dibobol | Hanya kunci penerbit itu yang perlu dicabut | Kunci platform harus dicabut, semua penerbit terdampak |
| Tanda tangan bermakna "penerbit X", bukan hanya "Tera" | Ya | Tidak |
| Sidik jari dapat diumumkan per lembaga | Ya | Tidak |
| Kerumitan | Sedang: pembuatan saat dibutuhkan, satu aktif per penerbit | Rendah |

**Keputusan.** Alternatif A. Batas kerusakan dari satu insiden tetap di satu penerbit.

**Konsekuensi.** (−) Harus menjamin hanya ada satu kunci aktif per penerbit walau ada permintaan bersamaan;
diselesaikan dengan indeks unik parsial dan penanganan galat P2002.

**Pemicu peninjauan ulang.** Penerbit ingin beberapa kunci aktif (misalnya per unit atau per acara).

**Bukti.** "indeks unik parsial: satu penerbit tidak dapat memiliki dua kunci AKTIF", "penerbitan pertama yang
bersamaan tetap menghasilkan satu kunci aktif", uji API "objek milik pengguna lain: … mencabut kunci penerbit
lain → 404".

---

## K6. Perlindungan email penerima: AES-256-GCM dengan AAD per baris + indeks buta HMAC

Keputusan ini diambil dan diterapkan pada v0.2 (commit `7abfbf1`, tag `v0.2`), tetapi baru dicatat di berkas
ini pada 19 Desember 2026. Kode yang dijelaskan tidak berubah sejak v0.2 (`src/lib/layanan/rahasia.ts`,
`src/lib/kripto/aead.ts`, `src/lib/kripto/kunci-induk.ts`, `src/lib/kripto/hash.ts`).

**Konteks.** Setiap sertifikat menyimpan email penerima. Email dipakai untuk dua hal: penerbit melihatnya di
rincian sertifikat, dan penerima yang masuk melihat daftar sertifikat untuk emailnya. Email tidak tercetak di
sertifikat dan tidak ikut ditandatangani. Basis data dicadangkan dan dapat bocor; environment server lebih
terlindungi (lihat K3).

**Kebutuhan → mekanisme → alasan.**

| Kebutuhan | Mekanisme | Alasan |
|---|---|---|
| Email tidak terbaca dari dump atau cadangan basis data | AES-256-GCM, kunci 256 bit turunan HKDF dari `TERA_MASTER_KEY` yang ada di environment, bukan di repository | Kebocoran basis data saja tidak cukup untuk membaca email |
| Perubahan pada ciphertext atau tag terdeteksi | Tag autentikasi 128 bit; `authTagLength` dipatok 16 byte saat dekripsi | AEAD memberi kerahasiaan dan integritas sekaligus; tag yang dipotong tidak diterima |
| Ciphertext tidak dapat dipindah ke sertifikat lain | AAD `tera:sertifikat:<id>:emailPenerima:v1` (tidak disimpan, disusun ulang saat dekripsi) | Orang dalam yang menukar kolom antarbaris membuat dekripsi gagal, bukan menampilkan email orang lain |
| Penerima dapat menemukan sertifikatnya tanpa mendekripsi seluruh tabel | Indeks buta HMAC-SHA256 atas email yang dinormalkan (`trim` + huruf kecil), dengan subkunci terpisah | Pencarian kesamaan dengan satu indeks; tanpa kunci HMAC, indeks tidak dapat dicocokkan dengan daftar email |
| Setiap tujuan memakai kunci berbeda | HKDF-SHA256 (RFC 5869), garam tetap `tera-hkdf-garam-v1`, label `info` per tujuan | Satu rahasia di environment, tetapi kunci enkripsi, kunci indeks, dan KEK (K3) saling terpisah |
| Kegagalan tidak boleh menghasilkan data | Setiap ketidaksesuaian format, versi, panjang nonce, tag, kunci, atau AAD melempar `GalatDekripsi` | Gagal tertutup |

**Parameter.**

| Parameter | Nilai |
|---|---|
| Algoritma | AES-256-GCM (NIST SP 800-38D) lewat `node:crypto` |
| Panjang kunci | 256 bit; kunci selain 32 byte ditolak sebelum enkripsi |
| Nonce | 96 bit, dari `crypto.randomBytes` (CSPRNG), baru untuk setiap enkripsi |
| AAD | `tera:sertifikat:<id sertifikat>:emailPenerima:v1` |
| Tag | 128 bit |
| Format tersimpan | `v1.<nonce base64url>.<ciphertext‖tag base64url>` |
| Subkunci | HKDF-SHA256, panjang 32 byte; `info` = `tera/aead/email-penerima/v1` (enkripsi) dan `tera/hmac/indeks-email/v1` (indeks) |
| Kunci induk | `TERA_MASTER_KEY`, 32 byte acak dalam base64, dibangkitkan dengan `npm run kunci:baru` (`crypto.randomBytes`); disimpan di `.env` yang tidak di-commit; nilai selain 32 byte ditolak saat dimuat |

Nonce acak 96 bit aman selama jumlah enkripsi per kunci jauh di bawah 2³² (batas NIST SP 800-38D untuk nonce
acak); satu email per sertifikat membuat jumlah itu kecil.

**Alternatif dan kriteria.**

| Kriteria | A. AES-256-GCM per baris + indeks buta HMAC (dipilih) | B. Email teks biasa, hanya dilindungi hak akses basis data | C. Enkripsi deterministik (AES-SIV) tanpa indeks terpisah | D. Enkripsi di basis data dengan `pgcrypto` |
|---|---|---|---|---|
| Dump basis data membuka email | Tidak | Ya | Tidak | Tidak, bila kunci tidak ikut tersimpan |
| Ciphertext terikat ke baris | Ya (AAD) | Tidak relevan | Bisa, tetapi AAD per baris menghilangkan sifat deterministiknya | Tidak secara bawaan |
| Pencarian sertifikat milik penerima | Ya, lewat indeks | Ya | Ya, karena email sama menghasilkan ciphertext sama | Harus mendekripsi di kueri |
| Kunci keluar dari proses aplikasi | Tidak | Tidak ada kunci | Tidak | Ya: kunci dikirim ke server basis data di setiap kueri dan dapat tercatat di log |
| Ketersediaan | `node:crypto`, tanpa pustaka tambahan | — | `node:crypto` (diuji 19 Des 2026 di Node 26.12.1 / OpenSSL 3.5.9: kunci 64 byte, IV `null`; bulat-balik berhasil dan hasilnya deterministik) | Ekstensi PostgreSQL |

**Keputusan.** Alternatif A. B gagal pada kebutuhan pertama. C menggabungkan pencarian dan enkripsi dalam satu
kolom, tetapi hanya selama AAD-nya sama untuk semua baris. Begitu AAD memuat id baris agar ciphertext tidak dapat
dipindah, email yang sama tidak lagi menghasilkan ciphertext yang sama dan pencarian hilang. A memisahkan kedua
kebutuhan itu: AAD per baris untuk keterikatan, indeks HMAC untuk pencarian. Kesamaan email tetap terlihat di
kedua alternatif. D memindahkan kunci ke server basis data, padahal tujuannya justru melindungi dari kebocoran di
sisi itu.
AES-256-GCM dipilih di antara mode AEAD karena standar NIST, tersedia di `node:crypto`, dan dipercepat
perangkat keras (AES-NI); ChaCha20-Poly1305 juga layak dan akan dipilih bila server tanpa AES-NI.

**Konsekuensi.**
- (+) Kebocoran basis data saja tidak membuka email; menukar ciphertext antarbaris terdeteksi.
- (+) Berkas `.tera.json` yang dibagikan tidak memuat email sama sekali.
- (−) Indeks buta memperlihatkan kesamaan: siapa pun yang membaca basis data dapat melihat bahwa dua sertifikat
  dimiliki email yang sama, walau tidak tahu emailnya.
- (−) `TERA_MASTER_KEY` adalah rahasia tunggal (lihat K3); rotasi kunci email (enkripsi ulang) belum diterapkan.

**Pemicu peninjauan ulang.** Perlu pencarian selain kesamaan email; perlu rotasi kunci induk berkala; atau Tera
dipindah ke KMS (K3, alternatif D).

**Bukti.** Uji v0.2, dijalankan ulang dari ekspor bersih tag `v0.2` pada 19 Desember 2026 (118 dari 118 lulus;
[`docs/evaluasi/milestone-2.md`](docs/evaluasi/milestone-2.md)):
- `tests/unit/kripto/aead.test.ts`: dekripsi dengan kunci dan AAD yang sama mengembalikan teks asli; nonce tidak
  berulang pada 10.000 enkripsi; membalik bit mana pun pada ciphertext atau tag selalu ditolak; kunci yang salah
  ditolak; AAD berbeda ditolak; tag yang dipotong menjadi 4 byte ditolak; kunci selain 32 byte ditolak.
- `tests/unit/kripto/dasar.test.ts`: HMAC-SHA256 cocok dengan RFC 4231 test case 2; normalisasi email; subkunci
  tiap tujuan berbeda; kunci induk yang kosong, bukan base64, atau bukan 32 byte ditolak.
- `tests/integrasi/sertifikat.test.ts`: email tersimpan sebagai ciphertext dan dapat didekripsi kembali; berkas
  tidak memuat email penerima; ciphertext email yang dipindah ke baris lain gagal didekripsi.
