# Dokumen Teknis Modul 9 — Konsumsi Layanan dan Pengujian API

Nama/NIM   : [perlu diisi]
Repositori : https://github.com/tokyokoolkar-sys/tera

Ditulis 22 Desember 2026 untuk Tera. Dokumen ini menggantikan Dokumen Teknis Modul 9 yang dikumpulkan 11 Desember 2026
untuk produk sebelumnya (HedgeHound).

Stack: Next.js 16.5.3 (Turbopack, Cache Components tidak aktif), React 19.3.1, TypeScript 5.9.3, Vitest 5.1.2,
Playwright 1.66, PostgreSQL 18.7. Bukti diambil hari ini pada build produksi lokal dengan basis data uji `tera_test`
dan akun seed sintetis. Bukti cache akhir memakai build yang dibuat sesaat sebelum commit `34304b8` dari kode yang
identik dengan commit itu (`docs/` tidak ikut build). Berkasnya ada di
[`bukti/modul-09/`](bukti/modul-09/). Di bukti teks, kode sertifikat, id, cookie, dan kid disamarkan (`{kode}`, `<id>`,
`<cookie>`, `<kid>`, atau `K1`, `K2`, ... per berkas). Tangkapan layar menampilkan data sintetis apa adanya.

**Penyesuaian kerangka.** Kerangka modul memakai contoh layanan cuaca (`GET /api/v1/cuaca`) dan cache dengan Cache
Components. Tera tidak menambah endpoint cuaca karena tidak ada kebutuhan produk untuk itu. Layanan eksternalnya
sudah menjadi bagian fungsi produk: Pwned Passwords saat mendaftar dan Mailtrap untuk email pemberitahuan
sertifikat. Cache Components tetap tidak aktif (alasannya di [modul-04.md](modul-04.md) §2), sehingga cache memakai
`unstable_cache` dengan tag. Padanan setiap butir kerangka:

| Butir kerangka | Padanan di Tera | Bukti |
| --- | --- | --- |
| Layanan eksternal dengan batas waktu, validasi, fallback | Pwned Passwords (`src/lib/pwned.ts`), Mailtrap Email Sandbox (`src/lib/surel/mailtrap.ts`) | [`tiruan-verbose.txt`](bukti/modul-09/tiruan-verbose.txt), [`pwned-langsung.txt`](bukti/modul-09/pwned-langsung.txt), [`pwned-jaringan-mati.txt`](bukti/modul-09/pwned-jaringan-mati.txt) |
| curl `GET /api/v1/cuaca` 200 dan 503 | `GET /api/health` 200/503; `POST /api/v1/sertifikat/{id}/notifikasi` 200/502 | [`curl-produksi.txt`](bukti/modul-09/curl-produksi.txt), [`curl-dev.txt`](bukti/modul-09/curl-dev.txt), [`curl-db-mati.txt`](bukti/modul-09/curl-db-mati.txt) |
| Profil `cacheLife` dan tag | `unstable_cache(..., { tags: ["registri-kunci"], revalidate: 300 })` | `src/lib/data/registri-kunci.ts` |
| "Data diambil pukul" sebelum dan sesudah PATCH | `diambilPada` di `GET /api/v1/kunci` sebelum dan sesudah rotasi, pencabutan, penerbitan | [`cache-produksi.tsv`](bukti/modul-09/cache-produksi.tsv) |
| Kondisi sebagian (cuaca gagal) | Halaman sertifikat lengkap, bagian email pemberitahuan gagal | [`sebagian-produksi.png`](bukti/modul-09/sebagian-produksi.png) |

Catatan kejujuran: tidak ada keluaran curl di bawah yang memanggil Mailtrap sungguhan. Lingkungan ini tidak memiliki
token Mailtrap, dan token karangan tidak dikirim ke layanan pihak ketiga. Jalur Mailtrap dibuktikan dengan uji
tiruan (§4). Pwned Passwords dipanggil sungguhan (§1.4).

Skrip pembuat bukti ada di folder yang sama: [`uji-cache-produksi.cjs`](bukti/modul-09/uji-cache-produksi.cjs), [`uji-lapisan-cache.cjs`](bukti/modul-09/uji-lapisan-cache.cjs),
[`uji-restart.cjs`](bukti/modul-09/uji-restart.cjs), [`uji-pwned.cjs`](bukti/modul-09/uji-pwned.cjs), [`curl-layanan.cjs`](bukti/modul-09/curl-layanan.cjs), [`tangkap-sebagian.cjs`](bukti/modul-09/tangkap-sebagian.cjs), dan
[`status-openapi.py`](bukti/modul-09/status-openapi.py).

## 1. Layanan Eksternal

### 1.1 Layanan, dokumentasi, data, dan ketentuan

Ketentuan di bawah dibaca dari dokumentasi resmi pada 22 Desember 2026.

| | Pwned Passwords | Mailtrap Email Sandbox |
| --- | --- | --- |
| Dokumentasi | https://haveibeenpwned.com/API/v3#PwnedPasswords | https://docs.mailtrap.io/developers/email-sandbox/send-test-emails/send-email-including-templates |
| Endpoint | `GET https://api.pwnedpasswords.com/range/{5 karakter awal SHA-1}` | `POST https://sandbox.api.mailtrap.io/api/send/{sandbox_id}` |
| Dipakai untuk | Menolak kata sandi yang pernah bocor saat mendaftar (NIST SP 800-63B) | Email "sertifikat Anda telah terbit" ke penerima, dan email verifikasi akun |
| Data dikirim | Hanya 5 karakter awal hash SHA-1 (k-anonymity); kata sandi dan hash utuh tidak pernah keluar | Alamat penerima, subjek, isi teks dan HTML |
| Data diterima | Baris `SUFIKS:JUMLAH` untuk semua hash berawalan sama; dengan header `Add-Padding: true` jawaban diisi 800–1.000 baris, baris palsu berjumlah 0 | `{ "success": true, "message_ids": [...] }`; galat `{ "success": false, "errors": [...] }` |
| Autentikasi | Tidak perlu ("no authorisation required for the free Pwned Passwords API") | Header `Api-Token` (Bearer juga diterima) |
| Ketentuan | Tanpa batas laju; tidak ada kewajiban lisensi atau atribusi untuk Pwned Passwords. Lisensi CC BY 4.0 di halaman yang sama berlaku untuk API breach dan paste, yang tidak dipakai Tera | Paket gratis: 50 email uji per bulan; 429 berarti batas paket atau batas laju sandbox. Pesan masuk ke kotak sandbox. Dokumentasi API yang dibaca tidak menyebut penerusan ke penerima asli; di halaman harga, penerusan tidak termasuk paket gratis |

Kedua layanan hanya dipanggil dari server. `src/lib/surel/index.ts` mengimpor `server-only`, `pwned.ts` hanya dipakai
`src/lib/auth.ts`, dan token dibaca dari `process.env` di server. Tidak ada variabel `NEXT_PUBLIC_` di `src/`
maupun `.env.example`, jadi tidak ada nilai lingkungan yang ikut ke bundel klien.

### 1.2 Environment variable

Bagian terkait dari `.env.example` (berkas lengkap ada di repositori, tanpa nilai rahasia):

```
# Layanan email (Mailtrap Email Sandbox, gratis). Opsional: tanpa nilai ini, mode pengembangan
# mencetak email (termasuk tautan verifikasi) ke konsol server. Token: Settings > API Tokens.
MAILTRAP_API_TOKEN=
MAILTRAP_SANDBOX_ID=
SUREL_PENGIRIM=tera@tera.test

# Pemeriksaan kata sandi bocor (Pwned Passwords) aktif secara bawaan, tanpa kunci API.
# Isi "nonaktif" hanya untuk uji otomatis atau saat bekerja tanpa jaringan.
# TERA_HIBP=nonaktif
```

Pemilihan penyedia email (`src/lib/surel/index.ts`): token dan sandbox terisi → Mailtrap; tidak terisi di pengembangan
→ pengirim konsol (email dicetak ke log server); tidak terisi di produksi → `NONAKTIF` (status ditampilkan ke penerbit,
tidak ada yang terkirim).

### 1.3 Batas waktu, validasi, dan fallback

| | Pwned Passwords | Mailtrap |
| --- | --- | --- |
| Batas waktu | `AbortSignal.timeout(3000)` | `AbortSignal.timeout(8000)` |
| Validasi jawaban | HTTP 2xx, lalu **setiap** baris tidak kosong harus cocok `^[0-9A-F]{35}:\d+$`. Satu baris asing (halaman pemeliharaan, JSON galat, body kosong) membuat seluruh jawaban ditolak dengan `alasan: "format"` | HTTP 2xx, lalu body divalidasi Zod: `success: true` dan `message_ids` berisi minimal satu string. Body lain dianggap gagal sementara, bukan terkirim |
| Hasil bila gagal | `{ status: "tidak-tersedia", alasan }` dengan `alasan` = `batas-waktu`, `jaringan`, `format`, atau `http-NNN` | `{ ok: false, sementara, alasan }`: 400/401 permanen; 429, 5xx, jaringan, batas waktu, dan body tak dikenal sementara. Isi respons penyedia tidak diteruskan ke pengguna |
| Fallback | Gagal terbuka: pendaftaran tetap diproses dan peristiwa `layanan_eksternal_tidak_tersedia` dicatat bersama `alasan` | Sertifikat tetap terbit. Status `GAGAL` atau `NONAKTIF` beserta alasannya tersimpan, tampil di halaman sertifikat, dan dapat dikirim ulang. Endpoint kirim ulang menjawab 502 `layanan-eksternal` |

Validasi isi jawaban ditambahkan hari ini (commit `29060e1`), uji dulu. Sebelumnya, jawaban 200 Pwned yang bukan
daftar range dibaca sebagai "sufiks tidak ditemukan = aman", dan 200 Mailtrap dengan body apa pun dianggap
terkirim. Dua belas uji baru gagal sebelum perbaikan ([`validasi-sebelum.txt`](bukti/modul-09/validasi-sebelum.txt))
dan lulus sesudahnya ([`validasi-sesudah.txt`](bukti/modul-09/validasi-sesudah.txt)).

### 1.4 Bukti pada server yang berjalan

**Pwned Passwords sungguhan** ([`pwned-langsung.txt`](bukti/modul-09/pwned-langsung.txt), build produksi, pemeriksaan
aktif, jaringan normal):

```
POST /api/auth/sign-up/email, kata sandi "password123" → 400 KATA_SANDI_BOCOR "Kata sandi ini sudah muncul 2.266.677 kali
     dalam kebocoran data publik. Pilih kata sandi lain." (127 ms)
POST /api/auth/sign-up/email, kata sandi acak 24 karakter → 200 akun dibuat (197 ms)
```

**Jaringan keluar diputus** ([`pwned-jaringan-mati.txt`](bukti/modul-09/pwned-jaringan-mati.txt)). Build sama, dengan
`NODE_USE_ENV_PROXY=1` dan `HTTPS_PROXY` ke port tanpa proses, jadi setiap `fetch` ke luar ditolak. Kode aplikasi
tidak diubah:

```
POST /api/auth/sign-up/email, kata sandi "password123" → 200 akun dibuat (188 ms)
POST /api/auth/sign-up/email, kata sandi acak 24 karakter → 200 akun dibuat (74 ms)
{"peristiwa":"layanan_eksternal_tidak_tersedia","layanan":"pwned-passwords","alasan":"jaringan"}   (dua kali)
```

Baris pertama memperlihatkan harga keputusan gagal terbuka: selama Pwned Passwords tidak terjangkau, kata sandi bocor
lolos. Alasannya ada di §5.

**curl** (header keamanan dipangkas; keluaran lengkap di berkas bukti):

```
$ curl -s -i -X GET http://localhost:3120/api/health                         # curl-produksi.txt
HTTP/1.1 200 OK
{"status":"ok","basisData":"ok"}

$ curl -s -i -X GET http://localhost:3200/api/health                         # curl-db-mati.txt, basis data menolak koneksi
HTTP/1.1 503 Service Unavailable
{"status":"galat","basisData":"tidak-terjangkau"}

$ curl -s -i -X POST -H "Origin: http://localhost:3121" -H "cookie: <cookie>" \
    http://localhost:3121/api/v1/sertifikat/<id>/notifikasi                  # curl-dev.txt, next dev, pengirim konsol
HTTP/1.1 200 OK
{"id":"<id>","kode":"{kode}",...,"notifikasi":{"status":"TERKIRIM",...}}
log server: [surel:konsol] ke=uji-cache@tera.test subjek="Sertifikat Anda untuk Lokakarya Uji E2E 1797952762554"

$ curl -s -i -X POST -H "Origin: http://localhost:3120" -H "cookie: <cookie>" \
    http://localhost:3120/api/v1/sertifikat/<id>/notifikasi                  # curl-produksi.txt, produksi tanpa token
HTTP/1.1 502 Bad Gateway
content-type: application/problem+json
{"type":".../docs/api/masalah.md#layanan-eksternal","title":"Layanan eksternal gagal","status":502,
 "detail":"Layanan email belum dikonfigurasi di server"}
```

502 di atas berasal dari layanan email yang belum dikonfigurasi, bukan dari penolakan Mailtrap. 502 karena Mailtrap
menolak (429) dan 200 sesudah layanan pulih dibuktikan oleh uji integrasi "kirim ulang notifikasi: layanan gagal → 502
Problem Details; layanan pulih → 200 TERKIRIM" ([`api-test-verbose.txt`](bukti/modul-09/api-test-verbose.txt)).

## 2. Strategi Cache

### 2.1 next.config.ts

`next.config.ts` tidak memuat `cacheComponents`, jadi Cache Components tidak aktif. Isinya hanya `poweredByHeader: false`,
header keamanan (CSP dan lain-lain), aturan Turbopack untuk Tailwind, dan `output: "standalone"` khusus image Docker:

```ts
const nextConfig: NextConfig = {
  ...(process.env.TERA_STANDALONE === "1" ? { output: "standalone" as const } : {}),
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: headerKeamanan }];
  },
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
};
```

Tanpa Cache Components tidak ada `cacheLife`. Padanannya adalah opsi `revalidate` pada `unstable_cache`, yang menurut
dokumentasi Next.js 16 tetap tersedia (`node_modules/next/dist/docs/app/api-reference/functions/unstable_cache.md`).

### 2.2 Tabel data

| Data | Bersama / per pengguna | Di-cache | Profil | Tag | Pembatalan |
| --- | --- | --- | --- | --- | --- |
| Registri kunci publik (`GET /api/v1/kunci`) | Bersama: publik, sama untuk setiap pemanggil | Ya, `unstable_cache` | `revalidate: 300` detik | `registri-kunci` | `batalkanRegistriKunci()` = `revalidateTag("registri-kunci", { expire: 0 })` sesudah rotasi dan pencabutan (Route Handler dan Server Action); `pastikanKunciTerdaftar(kid)` sesudah penerbitan dan koreksi |
| Jawaban HTTP registri | Bersama | Di klien dan perantara | `Cache-Control: public, max-age=60` | — | Tidak dapat dibatalkan dari server; batas 60 detik ini didokumentasikan di OpenAPI |
| Hasil verifikasi (`/verifikasi/{kode}`, `/api/v1/verifikasi*`) | Bersama, tetapi harus selalu segar | Tidak | — | — | Pencabutan sertifikat harus langsung terlihat sebagai DICABUT |
| Dasbor, kegiatan, sertifikat, kunci milik penerbit | Per pengguna | Tidak | — | — | `revalidatePath("/dasbor", "layout")` sesudah Server Action hanya menyegarkan tampilan klien |

Isi registri: `{ diambilPada, keys }`. `diambilPada` adalah waktu registri dibaca dari basis data, dan nilainya sama
pada setiap jawaban yang berasal dari cache.

### 2.3 Pengamatan `diambilPada` pada build produksi

[`cache-produksi.tsv`](bukti/modul-09/cache-produksi.tsv), build `34304b8`, port 3120, basis data `tera_test`. Skripnya
[`uji-cache-produksi.cjs`](bukti/modul-09/uji-cache-produksi.cjs) membaca registri sesudah setiap langkah:

| Langkah | Aksi | `diambilPada` | Dibanding sebelumnya | Kunci Andi di registri |
| --- | --- | --- | --- | --- |
| 1 | GET pertama | 15:41:21.125Z | — | K1 AKTIF, K2 DICABUT, K3 NONAKTIF |
| 2 | GET lagi 1,5 detik kemudian | 15:41:21.125Z | sama | sama |
| 3 | Kontrol negatif: `UPDATE` `dibuatPada` K3 langsung di psql | 15:41:21.125Z | sama | registri masih 2026-12-22, basis data sudah 2026-12-21 |
| 4 | `POST /api/v1/kunci/rotasi` → 201, K4 | 15:41:25.619Z | **baru** | K4 AKTIF, K1 NONAKTIF; `dibuatPada` K3 kini 2026-12-21 |
| 5 | `POST /api/v1/kunci/K4/cabut` → 200 | 15:41:25.638Z | **baru** | K4 DICABUT |
| 6 | Terbit tanpa kunci aktif → kunci K5 dibuat diam-diam | 15:41:25.671Z | **baru** | K5 AKTIF |
| 7 | Terbit lagi dengan K5 | 15:41:25.671Z | sama | tidak berubah, cache dipakai |
| 8 | Klik "Rotasi kunci" di `/dasbor/kunci` (Server Action) | 15:41:26.411Z | **baru** | K6 AKTIF, K5 NONAKTIF |

Langkah 3 membuktikan registri sungguh berasal dari cache: perubahan di luar aplikasi tidak terlihat. Langkah 4
membuktikan pembatalan lewat aplikasi langsung berlaku, termasuk perubahan langkah 3 yang ikut terbaca. Langkah 7
membuktikan penerbitan biasa tidak membatalkan cache.

### 2.4 Dua cacat yang ditemukan pada build produksi, lalu diperbaiki

Uji integrasi semula lulus, tetapi pengamatan pada build produksi (commit `a770867`) menemukan dua cacat. Jalur API
pada build itu berperilaku sama seperti tabel §2.3 ([`cache-produksi-a770867.tsv`](bukti/modul-09/cache-produksi-a770867.tsv)). Keduanya
diperbaiki di commit `34304b8`, uji dulu.

**Cacat 1: penerbitan lewat dasbor tidak memasukkan kunci barunya ke registri.**
[`lapisan-cache-sebelum.tsv`](bukti/modul-09/lapisan-cache-sebelum.tsv) dan
[`lapisan-cache-sesudah.tsv`](bukti/modul-09/lapisan-cache-sesudah.tsv). Skenario: cabut kunci aktif, lalu terbitkan
lewat formulir dasbor (Server Action):

| Langkah 3 (terbit lewat dasbor) | `diambilPada` | Kunci AKTIF di basis data | Kunci AKTIF di registri |
| --- | --- | --- | --- |
| Sebelum (`a770867`) | sama dengan langkah 2 | K2 | tidak ada → **tidak cocok** |
| Sesudah (`34304b8`) | baru | K2 | K2 → cocok |

Penyebab: menurut dokumentasinya, `unstable_cache` memakai "the stringified version of your function" sebagai bagian
kunci cache. Hasil minify fungsi yang sama berbeda antara bundel Server Action (`.map(f.f)`) dan bundel Route Handler
(`.map(f.t)`) ([`bundel-kunci-cache.txt`](bukti/modul-09/bundel-kunci-cache.txt)). Akibatnya, `pastikanKunciTerdaftar`
di Server Action membaca entri cache lain dari entri `GET /api/v1/kunci`. Berkas ketiga di
[`cache-persisten-sebelum.txt`](bukti/modul-09/cache-persisten-sebelum.txt) adalah entri bundel itu. Perbaikannya: yang
di-cache adalah `muatRegistri.bind(null)`. Teks fungsi hasil `bind` selalu `function () { [native code] }`, jadi kunci
cache hanya ditentukan `keyParts`.

**Cacat 2: kunci yang dicabut tepat sebelum restart tampil AKTIF lagi.**
[`restart-sebelum.txt`](bukti/modul-09/restart-sebelum.txt) dan [`restart-sesudah.txt`](bukti/modul-09/restart-sesudah.txt):

```
sebelum (a770867): rotasi → X; GET → X AKTIF; cabut X (tanpa GET); restart;
                   GET → X AKTIF; basis data: DICABUT → TIDAK COCOK (dua kali berturut-turut)
sesudah (34304b8): langkah sama; GET → X DICABUT; basis data: DICABUT → cocok; GET kedua dari cache
```

Penyebab: entri cache tersimpan di `.next/cache/fetch-cache` dan bertahan saat restart. Catatan pembatalan tag hanya
ada di memori proses (`node_modules/next/dist/server/lib/incremental-cache/tags-manifest.external.js` berisi
`const tagsManifest = new Map()`). Perbaikannya: kunci cache memuat identitas proses (UUID di `globalThis`, sama untuk
semua bundel dalam satu proses). Server yang dimulai ulang tidak pernah memakai entri yang pembatalannya tidak ia ketahui.

Kode akhir (`src/lib/data/registri-kunci.ts`, komentar dipangkas):

```ts
const muatRegistriTanpaTeks = muatRegistri.bind(null);

function ambilRegistri() {
  return unstable_cache(muatRegistriTanpaTeks, ["registri-kunci-publik", identitasProses()], {
    tags: [TAG_REGISTRI_KUNCI],
    revalidate: UMUR_MAKS_DETIK, // 300
  })();
}

export function batalkanRegistriKunci() {
  revalidateTag(TAG_REGISTRI_KUNCI, { expire: 0 });
}

export async function pastikanKunciTerdaftar(kid: string) {
  const { keys } = await ambilRegistri();
  if (!keys.some((k) => k.kid === kid)) batalkanRegistriKunci();
}
```

Batas yang tersisa dan sengaja dibiarkan:

- **(a) Perubahan di luar aplikasi** tidak membatalkan cache, dan sesudah 300 detik Next.js masih menyajikan nilai lama
  sekali sambil memperbarui di latar (`web/spec-extension/unstable-cache.js`: "If the entry is stale we return it but
  revalidate the entry in the background"). Baris 1 [`lapisan-cache-sebelum.tsv`](bukti/modul-09/lapisan-cache-sebelum.tsv)
  memperlihatkannya pada build lama. Pada 15:33:18 registri masih menyajikan entri 15:20:31 dari proses sebelumnya,
  padahal seed E2E di antaranya sudah mengubah kunci langsung di basis data, sehingga kunci AKTIF di basis data tidak
  ada di registri. Pada build akhir entri proses lama tidak dibaca lagi, tetapi di dalam satu proses perilaku "basi
  sekali" ini tetap ada. Batas ini dituliskan di OpenAPI.
- **(b) Pembacaan yang berjalan bersamaan dengan perubahan.** Dari pembacaan kode (belum direproduksi): `unstable_cache`
  menyimpan hasil sesudah pembacaan basis data selesai (`cacheNewResult`), dan entri diberi waktu saat disimpan
  (`file-system-cache.js`). GET yang mulai membaca sebelum pencabutan dan selesai sesudahnya dapat menyimpan
  registri lama dengan waktu yang lebih baru dari pembatalan. Registri itu bisa bertahan hingga 300 detik atau sampai
  perubahan kunci berikutnya. Celahnya sesempit lama satu kueri (milidetik).
- **(c) Cache HTTP.** `Cache-Control: public, max-age=60` mengizinkan klien dan perantara menyimpan jawaban 60 detik,
  dan cache itu tidak dapat dibatalkan dari server.
- **(d) Satu berkas kecil yatim** di `.next/cache/fetch-cache` per restart.
- **(e) Lebih dari satu instans:** catatan pembatalan tidak dibagi antarproses, sehingga diperlukan cache handler
  bersama. Saat ini Tera berjalan satu instans.

Jadi jaminan "kunci yang dicabut langsung tampil DICABUT" berlaku untuk cache server pada permintaan sesudah
pencabutan selesai, dengan pengecualian (b) dan (c).

## 3. Kondisi Antarmuka

| Kondisi | Tangkapan layar | Keterangan |
| --- | --- | --- |
| Memuat | [`bukti/modul-04/loading-produksi.png`](bukti/modul-04/loading-produksi.png) | Kerangka `src/app/verifikasi/[kode]/loading.tsx` tampil 207 ms setelah navigasi, saat basis data menggantung (diambil untuk DT4 pada build `763072d`; antarmuka tidak berubah sejak itu) |
| Sebagian | [`bukti/modul-09/sebagian-produksi.png`](bukti/modul-09/sebagian-produksi.png) | Diambil hari ini, tanpa data rekayasa: build produksi tanpa token email. Data sertifikat, tanda tangan, dan formulir tampil lengkap; hanya bagian "Email pemberitahuan" yang gagal ("Layanan email belum dikonfigurasi") disertai tombol kirim ulang. Status dokumen 200 ([`sebagian-produksi.txt`](bukti/modul-09/sebagian-produksi.txt)) |
| Galat | [`bukti/modul-04/error-produksi.png`](bukti/modul-04/error-produksi.png) | `src/app/error.tsx` saat basis data menolak koneksi: hanya pesan umum dan kode rujukan `digest`, yang cocok dengan log server (DT4 §2) |

![Kondisi sebagian: data sertifikat lengkap, email pemberitahuan gagal](bukti/modul-09/sebagian-produksi.png)

Kondisi `GAGAL` karena Mailtrap menolak (429) diuji di uji integrasi "layanan email gagal (429) → sertifikat tetap 201,
notifikasi GAGAL dengan alasan yang dapat dipahami". Halaman sertifikat menampilkan status dan alasan itu dengan
komponen yang sama seperti tangkapan layar di atas.

## 4. Pengujian API

### 4.1 Endpoint × skenario × status harapan × hasil

Status harapan diambil dari `docs/api/openapi.yaml`. Kolom "Diuji" disalin dari nama uji di
`tests/integrasi/api.test.ts` ([`api-test-verbose.txt`](bukti/modul-09/api-test-verbose.txt), 36/36 lulus); 500 pada
`GET /api/v1/kunci` berasal dari curl dengan basis data mati. [`status-openapi.tsv`](bukti/modul-09/status-openapi.tsv)
mencocokkan keduanya, dan setiap status yang diuji terdokumentasi.

| Endpoint | Skenario berhasil → status | Skenario galat → status | Hasil |
| --- | --- | --- | --- |
| `POST /api/v1/kegiatan` | penerbit, data sah → 201 + `Location` | field wajib kosong → 422; `penerbitId` disisipkan → 422; bukan JSON → 400; jenis media → 415; body besar → 413; tanpa sesi → 401; penerima → 403; Origin lain → 403 | lulus |
| `GET /api/v1/kegiatan` | → 200, hanya milik penerbit | tanpa sesi → 401 | lulus |
| `PATCH /api/v1/kegiatan/{id}` | sebagian → 200 | tanggal selesai < mulai → 422; milik penerbit lain → 404 | lulus |
| `DELETE /api/v1/kegiatan/{id}` | kosong → 204 | masih punya sertifikat → 409; milik penerbit lain → 404 | lulus |
| `POST /api/v1/kegiatan/{id}/sertifikat` | → 201, tanda tangan tersimpan, email terkirim | email gagal (429) → tetap 201 dengan notifikasi GAGAL; penerima → 403; kegiatan orang lain → 404 | lulus |
| `POST /api/v1/sertifikat/{id}/notifikasi` | layanan pulih → 200 TERKIRIM | layanan gagal → 502 | lulus |
| `GET /api/v1/sertifikat/{id}` | penerbit → 200, email terdekripsi | sertifikat orang lain → 404 | lulus |
| `PATCH /api/v1/sertifikat/{id}` | koreksi → 200, tanda tangan berubah | — | lulus |
| `POST /api/v1/sertifikat/{id}/cabut` | → 200 | cabut lagi → 409 | lulus |
| `GET /api/v1/verifikasi/{kode}` | tanpa sesi → 200 SAH | tidak terdaftar → 404; format salah → 400 | lulus |
| `POST /api/v1/verifikasi` | berkas asli → 200 SAH; diubah → 200 PALSU | bukan JSON → 400 | lulus |
| `GET /api/v1/kunci` | → 200 JWK tanpa materi privat; cache (5 + 2 uji) | basis data mati → 500 (curl) | lulus |
| `POST /api/v1/kunci/rotasi` | → 201 kunci baru | tanpa sesi → 401; penerima → 403 | lulus |
| `POST /api/v1/kunci/{kid}/cabut` | → 200 | waktu bocor di masa depan → 422; ulangi → 409; kunci penerbit lain → 404 | lulus |
| `GET /api/health` | → 200 | basis data tidak menjawab → 503 dalam 2 detik; kueri gagal → 503 | lulus |

Hari ini juga ditemukan bahwa 500 (`galat-server`) hanya dijelaskan di `docs/api/masalah.md`, belum di operasi mana pun.
Respons bersama `GalatServer` kini dicantumkan di 20 operasi yang melewati `rute()` (commit `34304b8`).

### 4.2 Empat skenario layanan tiruan

[`tiruan-verbose.txt`](bukti/modul-09/tiruan-verbose.txt), `tests/unit/layanan-eksternal.test.ts`, 23/23 lulus:

| Skenario | Pwned Passwords | Mailtrap |
| --- | --- | --- |
| Berhasil | sufiks ada → bocor; tidak ada → aman; baris padding 0 tidak dianggap bocor; hanya 5 karakter awal dikirim | POST ke `/api/send/{sandbox_id}` dengan `Api-Token` dan body sesuai dokumentasi |
| Galat HTTP | 404 dan 503 → `tidak-tersedia` dengan `http-NNN`, bukan aman | 400 dan 401 → gagal permanen; 429 dan 500 → gagal sementara; isi respons penyedia tidak diteruskan |
| Batas waktu | layanan tidak pernah menjawab → dihentikan setelah 50 ms (batas diperkecil untuk uji) → `batas-waktu` | sama → gagal sementara |
| Jawaban tak dikenali | halaman HTML, JSON, body kosong, sufiks pendek, jumlah bukan angka → `format` | `success: false`, objek kosong, `message_ids` kosong, bukan JSON → gagal sementara |

### 4.3 Keluaran uji dan lint OpenAPI

- `npm test` (repositori ini memakai `npm test` = `vitest run`, padanan `npm run test:run` di modul): 20 berkas,
  **259/259 lulus** ([`npm-test.txt`](bukti/modul-09/npm-test.txt)).
- E2E Playwright 22/22 ([`e2e.txt`](bukti/modul-09/e2e.txt)).
- Lint OpenAPI: `openapi-spec-validator docs/api/openapi.yaml` → `OK`, kode keluar 0. Uji keterlacakan OpenAPI ↔ Route
  Handler 4/4 ([`openapi-lint.txt`](bukti/modul-09/openapi-lint.txt)): setiap operasi di kode terdokumentasi, setiap
  operasi di spesifikasi ada di kode, dan setiap jenis masalah punya bagian di `masalah.md`. Redocly CLI tidak dipasang
  karena memasang paket baru menunggu persetujuan. `[perlu diisi: keluaran npx @redocly/cli lint bila diwajibkan]`
- Koleksi Postman: `[perlu diisi]`. Repositori belum memiliki koleksi Postman. Pengujian otomatis yang setara ada di
  `tests/integrasi/api.test.ts`.

### 4.4 Uji mutasi

| Berkas | Kode yang dirusak | Hasil saat dirusak | Sesudah dikembalikan |
| --- | --- | --- | --- |
| [`mutasi.txt`](bukti/modul-09/mutasi.txt) | Validasi jawaban kedua layanan dimatikan | 9 gagal dari 23 | 23/23 |
| [`mutasi-cache.txt`](bukti/modul-09/mutasi-cache.txt) | M1 pembatalan sesudah rotasi dihapus; M2 sesudah pencabutan dihapus; M3 `pastikanKunciTerdaftar` tidak pernah membatalkan; M4 setiap penerbitan membatalkan | 1, 2, 2, 1 gagal | 5/5 |
| [`mutasi-perbaikan.txt`](bukti/modul-09/mutasi-perbaikan.txt) | M5 tanpa `bind`; M6 tanpa identitas proses; M7 profil `"max"` | 1, 1, 4 gagal | 7/7 |

Uji ditulis sebelum kodenya, jadi selain mutasi ada juga bukti merah lalu hijau:
[`validasi-sebelum.txt`](bukti/modul-09/validasi-sebelum.txt) (12 gagal),
[`cache-sebelum.txt`](bukti/modul-09/cache-sebelum.txt) (1 gagal), dan
[`lapisan-uji-sebelum.txt`](bukti/modul-09/lapisan-uji-sebelum.txt) (2 gagal), lalu lulus di
[`validasi-sesudah.txt`](bukti/modul-09/validasi-sesudah.txt), [`cache-sesudah.txt`](bukti/modul-09/cache-sesudah.txt), dan [`lapisan-uji-sesudah.txt`](bukti/modul-09/lapisan-uji-sesudah.txt).

## 5. Keputusan Teknis

**Data bersama dan per pengguna.** Hanya registri kunci yang di-cache. Isinya publik, sama untuk setiap pemanggil, dan
paling sering dibaca karena setiap verifikator luar memerlukannya. Data dasbor tidak pernah masuk cache bersama:
satu kesalahan kunci cache akan memperlihatkan data penerbit lain. Hasil verifikasi juga tidak di-cache walau
publik, karena pencabutan sertifikat harus langsung terlihat sebagai DICABUT.

**Profil 300 detik.** Setiap perubahan lewat aplikasi membatalkan cache secara eksplisit, jadi umur cache hanya jaring
pengaman untuk perubahan di luar aplikasi (seed, psql). Kontrol negatif di §2.3 langkah 3 memperlihatkan perubahan
seperti itu memang tidak terlihat sampai ada pembatalan. Umur lebih pendek menambah pembacaan basis data. Umur lebih
panjang memperlama perubahan di luar aplikasi, yang setelah kedaluwarsa masih tersaji sekali lagi (§2.4).

**`{ expire: 0 }`, bukan `"max"`.** Dokumentasi `revalidateTag` Next.js 16 merekomendasikan `"max"` dan menjelaskannya
sebagai stale-while-revalidate: permintaan pertama sesudah pembatalan masih menerima data lama. Untuk registri kunci, itu
berarti verifikator pertama sesudah pencabutan masih melihat kunci yang bocor sebagai AKTIF. Dengan `{ expire: 0 }`,
permintaan berikutnya menunggu pembacaan baru (beberapa milidetik). Mutasi M7 memperlihatkan bedanya pada tiruan yang
meniru kedua profil: dengan `"max"`, empat uji gagal karena kunci baru atau status DICABUT belum terlihat.

**Fungsi pembatalan di batas Route Handler dan Server Action.** `revalidateTag` melempar di luar permintaan Next.js,
sedangkan `src/lib/layanan` juga dipakai seed dan uji. Penerbitan memanggil `pastikanKunciTerdaftar`, bukan
membatalkan setiap kali. Pemeriksaan ini juga menangkap kunci yang dibuat oleh penerbitan yang kemudian gagal, dan
langkah 7 di §2.3 memperlihatkan penerbitan biasa tidak menghapus cache.

**`unstable_cache`, bukan `"use cache"`.** Cache Components tetap tidak aktif. Di DT4, mengaktifkannya mengubah 16 dari
45 kode status 307/404 menjadi 200 karena streaming.

**Teknik tiruan.**
- Klien layanan menerima `fetch` lewat parameter (`opsi.fetch`), sehingga uji unit tidak memakai jaringan, dan batas
  waktu diuji dengan `fetch` yang baru menolak saat dibatalkan.
- Uji integrasi mengganti penyedia email dengan `aturPengirimUji(pengirimPalsu)`, yang menyimpan pesan di kotak
  surel palsu dan dapat dibuat gagal (`gagalkanKirimanBerikut`).
- Uji integrasi pendaftaran (`tests/integrasi/auth.test.ts`) memanggil Better Auth yang memakai `fetch` global, jadi
  di sana dipakai `vi.stubGlobal("fetch", vi.fn(...))` dan dipulihkan dengan `vi.unstubAllGlobals()` sesudah setiap uji.
  Uji itu juga memeriksa bahwa hanya awalan hash yang dikirim.
- `next/cache` diganti tiruan lewat alias Vitest (`tests/stubs/next-cache.ts`), karena `unstable_cache` asli melempar
  "incrementalCache missing" tanpa server Next. Cacat di §2.4 lolos dari tiruan versi pertama yang hanya memakai
  `keyParts`. Tiruan kini meniru kunci cache (teks fungsi + `keyParts` + argumen), entri yang bertahan, dan catatan
  pembatalan di memori, sesuai kode Next.js yang dibaca. Perilaku cache sungguhan tetap diperiksa pada build produksi
  (§2.3, §2.4).

**Pwned Passwords gagal terbuka.** Bila layanan tidak terjangkau, menolak pendaftaran berarti fungsi utama bergantung pada
pihak ketiga yang tidak terikat perjanjian layanan dengan Tera. Risikonya terlihat di §1.4. Risiko itu dibatasi
panjang minimum 10 karakter, batas percobaan masuk per IP dan per akun, serta log `alasan` untuk pemantauan.

## 6. Kendala dan Penyelesaian

1. **Uji lulus, produksi salah.** Dua cacat cache (§2.4) tidak terlihat di Vitest karena tiruan pertama menyederhanakan
   kunci cache dan menghapus entri saat dibatalkan. Keduanya ditemukan oleh skrip pengamatan pada build produksi.
   Penyebabnya dipastikan dengan membaca bundel hasil build dan kode Next.js, lalu diperbaiki uji dulu.
2. **Restart menghapus pembatalan.** Pertama kali diuji, kasus restart tertutup cacat 1: registri tidak memuat kuncinya
   sama sekali. Skenario diubah menjadi rotasi → GET (kunci AKTIF masuk cache) → cabut tanpa GET → restart.
3. **`unstable_cache` dan `revalidateTag` asli melempar di luar server Next**, sehingga Route Handler tidak dapat diuji
   langsung. Solusinya alias `next/cache` ke tiruan, ditambah verifikasi terpisah di build produksi.
4. **Sesi uji kedaluwarsa.** Uji integrasi mengosongkan tabel sesi `tera_test`, sehingga cookie Playwright tidak berlaku
   lagi. E2E dijalankan ulang sebelum setiap skrip bukti yang memakai cookie.
5. **Dokumentasi Mailtrap.** Halaman HTML "Send email" tidak memuat isi API. Spesifikasi OpenAPI-nya ditemukan lewat
   `https://docs.mailtrap.io/llms.txt` dan versi `.md` halamannya, lalu endpoint, header, dan bentuk jawaban dicocokkan
   dengan skema Zod.
6. **Menguji jaringan putus tanpa mengubah kode.** Kegagalan jaringan sungguhan untuk Pwned Passwords dibuat dengan
   `NODE_USE_ENV_PROXY=1` dan proksi ke port mati. Fitur proksi bawaan `fetch` Node ini dicoba dulu dengan satu
   permintaan, yang gagal `ECONNREFUSED` seperti diharapkan.

## 7. Catatan Pemanfaatan AI

| Alat | Perintah utama | Bagian yang digunakan | Cara verifikasi |
| --- | --- | --- | --- |
| Claude Code (Claude Opus 5.5) di aplikasi desktop Claude | "Keep Cache Components off and write DT4 and DT9" | Validasi jawaban Pwned dan Mailtrap (uji dulu); cache registri kunci dan perbaikannya; tiruan `next/cache`; respons 500 di OpenAPI; skrip pengamatan produksi di `bukti/modul-09/`; draf dokumen ini | Uji merah sebelum kode dan hijau sesudahnya; 8 mutasi yang semuanya tertangkap uji; pengamatan pada build produksi termasuk kontrol negatif psql; penyebab cacat dipastikan dari bundel `.next/server` dan kode `node_modules/next`; ketentuan layanan dibaca dari dokumentasi resmi; `npm test` 259/259, E2E 22/22, `tsc`, lint, dan `openapi-spec-validator` lulus |
| Model peninjau kedua (advisor, dipanggil dari sesi yang sama) | Meninjau bukti sebelum dokumen ditulis | Menunjukkan kasus restart yang belum diuji, berkas cache ketiga yang belum dijelaskan, dan 500 yang tidak terdokumentasi | Setiap temuan diuji ulang: kasus restart direproduksi (§2.4), berkas ketiga dijelaskan dari bundel, 500 ditambahkan dan spesifikasi divalidasi ulang |

Nama/NIM, keluaran Redocly, dan koleksi Postman masih `[perlu diisi]` oleh mahasiswa.
