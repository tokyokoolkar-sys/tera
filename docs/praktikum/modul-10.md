# Dokumen Teknis Modul 10 — Autentikasi dan Otorisasi

Nama/NIM   : [perlu diisi]
Repositori : https://github.com/tokyokoolkar-sys/tera
Pustaka    : better-auth 1.7.30

Ditulis 22 Desember 2026, setelah tenggat Modul 10. Autentikasi dan otorisasi Tera sudah dibangun untuk
Milestone 2–3 (rancangan lengkap di [`docs/keamanan.md`](../keamanan.md) §1–2). Bukti di dokumen ini diambil ulang
pada commit `82187fe` (build produksi, `next start`) dan disimpan di [`bukti/modul-10/`](bukti/modul-10/). Nilai
cookie dan kata sandi disamarkan; semua akun sintetis (`*.tera.test`).

Padanan istilah modul: **ADMIN** = **PENERBIT** (penyelenggara yang menerbitkan sertifikat), **USER** =
**PENERIMA**, *item* = **kegiatan** dan **sertifikat**.

## 1. Rancangan Autentikasi

| Aspek | Penerapan | Letak |
|---|---|---|
| Metode masuk | Email dan kata sandi (`emailAndPassword`); verifikasi email lewat tautan bertanda tangan, berlaku 1 jam | `src/lib/auth.ts` |
| Strategi sesi | Sesi basis data: token acak di cookie, baris sesi di tabel `session`, sehingga dapat dicabut di server (keluar, atau dihapus pengelola). Bukan JWT tanpa status | `src/lib/auth.ts`, `prisma/schema.prisma` |
| Masa berlaku | 7 hari (`expiresIn: 60 * 60 * 24 * 7`), diperpanjang paling sering sekali sehari (`updateAge: 60 * 60 * 24`) | `src/lib/auth.ts` |
| Atribut cookie | `better-auth.session_token`; `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=604800`; `Secure` otomatis bila diakses lewat HTTPS | Bukti: [`cookie-sesi.txt`](bukti/modul-10/cookie-sesi.txt) |
| Hash kata sandi | scrypt (bawaan Better Auth); kolom `account.password` berformat `garam:hash`. Uji "kata sandi tersimpan sebagai hash, bukan teks asli" memeriksa bahwa kolom itu tidak memuat kata sandi asli | `tests/integrasi/auth.test.ts` |
| Batas panjang | 10–128 karakter (`minPasswordLength: 10`, `maxPasswordLength: 128`); batas atas mencegah hash teks raksasa membebani server. Kata sandi yang pernah bocor (Pwned Passwords, k-anonymity: hanya 5 karakter awal hash SHA-1 yang dikirim) ditolak | `src/lib/auth.ts`, `src/lib/validasi/auth.ts` |
| Pembatasan laju | Per IP (Better Auth): masuk dan daftar 5/menit, kirim ulang verifikasi 3/menit. Per akun: 10 kata sandi salah dalam 15 menit mengunci email itu | `src/lib/auth.ts`, `src/lib/batas-masuk.ts` |

Keluaran `curl` saat masuk ([`cookie-sesi.txt`](bukti/modul-10/cookie-sesi.txt)):

```
HTTP/1.1 200 OK
set-cookie: better-auth.session_token=<disamarkan>; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax
```

**Cara akun PENERBIT (ADMIN) dibuat.** Tidak lewat formulir. Akun penerbit dibuat oleh pengelola: `prisma/seed.ts`
untuk lingkungan pengembangan, atau `UPDATE "user" SET role = 'PENERBIT'` langsung di basis data untuk akun
yang sudah diverifikasi. Pendaftaran publik selalu menghasilkan PENERIMA.

**Mengapa role tidak dapat diisi dari input.** Field `role` dideklarasikan sebagai
`{ type: "string", defaultValue: "PENERIMA", input: false }` di `additionalFields`. Dengan `input: false`, Better
Auth membuang nilai `role` dari body pendaftaran sebelum menyimpan akun. Bila role dapat diisi, siapa pun dapat
mendaftar sebagai penerbit dan menerbitkan sertifikat atas nama lembaga: celah *mass assignment* yang langsung
merusak tujuan produk. Hasil ujinya ada di §4.4.

## 2. Matriks Akses

Disalin juga di [`docs/keamanan.md` §2](../keamanan.md#2-otorisasi-dan-matriks-akses), yang memuat lapisan
penegakan per baris.

| Resource : aksi | Tamu | PENERIMA | PENERBIT |
|---|---|---|---|
| verifikasi : baca (kode atau berkas) | Ya | Ya | Ya |
| kunci-publik : baca (`GET /api/v1/kunci`) | Ya | Ya | Ya |
| sertifikat : daftar, cari | 401 | Hanya untuk emailnya, setelah terverifikasi | Hanya yang ia terbitkan |
| sertifikat : baca, unduh | 401 | Miliknya; lainnya 404 | Miliknya; lainnya 404 |
| sertifikat : terbitkan, koreksi, cabut, hapus, kirim ulang notifikasi | 401 | 403 | Di kegiatan miliknya; lainnya 404 |
| kegiatan : daftar, buat | 401 | 403 | Ya (daftar hanya miliknya) |
| kegiatan : baca, ubah, hapus | 401 | 403 | Miliknya; lainnya 404 |
| kunci-tanda-tangan : rotasi, cabut | 401 | 403 | Kunci miliknya; lainnya 404 |
| halaman `/dasbor` | Dialihkan ke `/masuk` | Ya | Ya |
| halaman `/dasbor/kegiatan/*`, `/dasbor/kunci` | Dialihkan ke `/masuk` | Dialihkan ke `/dasbor?pesan=peran` | Miliknya; lainnya halaman 404 |

**Aturan kepemilikan objek.** Kegiatan milik penerbit yang membuatnya (`kegiatan.penerbitId`). Sertifikat milik
penerbit kegiatannya, dan dapat dibaca penerima yang email terverifikasinya cocok dengan `sertifikat.emailIndeks`
(HMAC email, karena email penerima disimpan terenkripsi). Kunci tanda tangan milik penerbit yang membangkitkannya.

**Kode status penolakan**

| Keadaan | API (Route Handler) | Halaman | Server Action |
|---|---|---|---|
| Tanpa sesi, sesi kedaluwarsa, atau cookie palsu | 401 `tidak-terautentikasi` | 307 ke `/masuk?kembali=…` | Dialihkan ke `/masuk` |
| Peran tidak sesuai | 403 `dilarang` | Dialihkan ke `/dasbor?pesan=peran` | Dialihkan ke `/dasbor?pesan=peran` |
| Objek milik pengguna lain atau tidak ada | 404 `tidak-ditemukan` | Halaman 404 (`atau404()` di `src/lib/halaman.ts`) | Pesan formulir "Data tidak ditemukan atau bukan milik Anda." |
| Permintaan pengubah data dari Origin lain | 403 `asal-ditolak` | | Ditolak Next.js (pemeriksaan Origin bawaan Server Actions) |

## 3. Penegakan di Server

Setiap pintu masuk memeriksa sesi sendiri dengan membaca sesi dari basis data. Kepemilikan ditegakkan satu kali
di lapisan layanan (`src/lib/layanan/`): setiap kueri memuat `penerbitId` aktor atau `emailIndeks` penerima,
sehingga halaman, Server Action, dan Route Handler tidak dapat lupa memeriksanya.

| Pintu masuk | Sesi | Izin (peran) | Kepemilikan |
|---|---|---|---|
| Halaman `/dasbor` | `wajibMasuk()` (`src/lib/dal.ts`) | Tampilan menurut peran | `daftarKegiatan`, `daftarSertifikat` menyaring per aktor |
| Halaman `/dasbor/kegiatan/baru`, `/dasbor/kunci` | `wajibPenerbit()` | PENERBIT | `daftarKunciPemilik` |
| Halaman `/dasbor/kegiatan/[id]`, `/[id]/ubah` | `wajibPenerbit()` | PENERBIT | `ambilKegiatan(penerbitId, id)` → halaman 404 lewat `atau404()` |
| Halaman `/dasbor/sertifikat/[id]` | `wajibMasuk()` | Keduanya | `ambilSertifikat` dengan `filterAkses` → 404 |
| Server Actions di `src/app/dasbor/aksi.ts` (buat, ubah, hapus kegiatan; terbitkan, koreksi, cabut, hapus sertifikat; kirim ulang notifikasi; rotasi dan cabut kunci; 10 aksi) | `wajibPenerbit()` di baris pertama setiap aksi | PENERBIT | Fungsi layanan yang sama dengan API |
| Route Handler `/api/v1/kegiatan/**`, `/api/v1/kunci/rotasi`, `/api/v1/kunci/{kid}/cabut`, `PATCH`/`DELETE /api/v1/sertifikat/{id}`, `/cabut`, `/notifikasi` | `rute("penerbit", …)` (`src/lib/api/rute.ts`) | PENERBIT, selain itu 403 | Lapisan layanan |
| Route Handler `GET /api/v1/sertifikat`, `/{id}`, `/{id}/berkas` | `rute("masuk", …)` | Keduanya | `filterAkses` / `bolehAkses` |
| Route Handler `/api/v1/verifikasi/**`, `GET /api/v1/kunci` | `rute("publik", …)` | Publik | Tidak ada data pribadi di respons |
| Server Action `periksaBerkasAksi` (`src/app/verifikasi/aksi.ts`) | Tidak perlu (publik) | Publik | Hanya membaca berkas yang diunggah tamu; tidak menyentuh data milik akun |

`rute()` juga menolak metode pengubah data dari Origin lain (CSRF) dan mencatat setiap penolakan sebagai
`akses_ditolak` dengan alasan `tanpa_sesi`, `peran`, atau `asal_lain`.

**Peran `src/proxy.ts`.** Proxy (pengganti `middleware.ts` di Next.js 16) hanya berjalan untuk `/dasbor/:path*`
dan hanya memeriksa **ada tidaknya** cookie sesi (`getSessionCookie`), tanpa memvalidasinya ke basis data. Tujuannya
pengalihan cepat bagi tamu. Ini bukan kontrol akses: cookie dapat dipalsukan, sehingga pemeriksaan
sesungguhnya tetap di `wajibMasuk()` dan `rute()`.

**Uji cookie palsu** ([`curl-akses.txt`](bukti/modul-10/curl-akses.txt)):

| Permintaan | Hasil | Siapa yang menolak |
|---|---|---|
| `GET /dasbor` tanpa cookie | 307 → `/masuk?kembali=%2Fdasbor`, tanpa header render App Router | `proxy.ts` |
| `GET /dasbor` dengan `Cookie: better-auth.session_token=palsu.tandatanganpalsu` | 307 → `/masuk?kembali=%2Fdasbor`, dengan `Vary: rsc, …` dan `Content-Type: text/html` | Lolos `proxy.ts`; halaman mulai dirender lalu `wajibMasuk()` mengalihkan karena sesi tidak ditemukan |
| `GET /api/v1/kegiatan` dengan cookie palsu yang sama | 401 `application/problem+json` | `rute()` |

Header `Vary` dan `Content-Type` membedakan kedua pengalihan: tanpa cookie, proxy menjawab sebelum halaman
disentuh; dengan cookie palsu, proxy meloloskannya dan halaman sendiri yang menolak. Uji otomatis
"sesi dibaca dari cookie; tanpa cookie atau cookie palsu → tanpa aktor" (`tests/integrasi/auth.test.ts`) menguji
hal yang sama pada `aktorSaatIni()`.

## 4. Bukti Uji Akses Tidak Sah

### 4.1 Tabel skenario

| No | Peran | Permintaan | Diharapkan | Aktual | Bukti |
|---:|---|---|---|---|---|
| 1 | Tamu | `GET /api/v1/kegiatan` | 401 | 401 | curl, I-A |
| 2 | Cookie palsu | `GET /api/v1/kegiatan` | 401 | 401 | curl, I-A |
| 3 | Tamu | `GET /dasbor` | 307 ke `/masuk` | 307 | curl |
| 4 | PENERIMA (Citra) | `POST /api/v1/kegiatan` | 403 | 403 | curl, I-A |
| 5 | PENERIMA | terbitkan sertifikat, rotasi kunci | 403, 0 sertifikat tercipta | 403 | I-A |
| 6 | PENERBIT (Andi) | `GET /api/v1/kegiatan` | 200, hanya miliknya | 200 | curl |
| 7 | PENERBIT lain (Bunga) | `GET /api/v1/kegiatan/{id milik Andi}` | 404 | 404 | curl, I-A |
| 8 | PENERBIT lain | ubah, hapus kegiatan Andi; terbitkan di kegiatannya | 404 tanpa perubahan | 404 | I-A, I-K, `kegiatan-idor.test.ts` |
| 9 | PENERIMA lain | baca, unduh sertifikat orang lain | 404 | 404 | I-A, I-Au |
| 10 | PENERIMA, email belum terverifikasi | daftar sertifikat untuk email itu | Daftar kosong | Kosong | I-A |
| 11 | PENERIMA setelah keluar | `GET /api/v1/sertifikat` dengan cookie lama | 401 | 401 | curl, I-Au |
| 12 | Tamu | daftar dengan `role: "ADMIN"` / `"PENERBIT"` | Akun PENERIMA; aksi penerbit 403 | PENERIMA; 403 | curl, I-Au |
| 13 | PENERBIT, Origin lain | `POST /api/v1/kegiatan` dengan `Origin: https://situs-jahat.example` | 403 | 403 | I-A |

I-A = `tests/integrasi/api.test.ts`, I-Au = `tests/integrasi/auth.test.ts`, I-K = `tests/integrasi/kegiatan.test.ts`.
Tabel lebih panjang (23 skenario) ada di [`docs/keamanan.md` §4](../keamanan.md#4-pengujian-keamanan).

### 4.2 Keluaran `npx vitest run` (main)

[`vitest-main.txt`](bukti/modul-10/vitest-main.txt):

```
 Test Files  14 passed (14)
      Tests  183 passed (183)
```

### 4.3 Uji regresi: filter kepemilikan dilepas sementara

Di salinan lokal tanpa remote (cabang `lab/modul-10-regresi`, tidak pernah di-push), syarat `penerbitId`
dihapus dari `ambilKegiatan`, fungsi yang dipakai halaman, Server Action, dan API kegiatan:

```diff
 export async function ambilKegiatan(penerbitId: string, id: string) {
+  void penerbitId; // LAB MODUL 10 (REGRESI): filter kepemilikan dilepas sementara.
   const kegiatan = await db.kegiatan.findFirst({
-    where: { id: pastikanId(id, "Kegiatan"), penerbitId },
+    where: { id: pastikanId(id, "Kegiatan") },
```

Keluaran `npx vitest run` ([`vitest-regresi.txt`](bukti/modul-10/vitest-regresi.txt)):

```
 FAIL  tests/integrasi/api.test.ts > B. Pengujian keamanan akses > objek milik penerbit lain: baca, ubah, hapus kegiatan dan terbitkan di kegiatan itu → 404 tanpa perubahan
AssertionError: expected 200 to be 404 // Object.is equality
 FAIL  tests/integrasi/kegiatan-idor.test.ts > IDOR: PATCH /api/v1/kegiatan/{id} > Bunga (penerbit lain) mengubah kegiatan milik Andi → 404 dan nama tidak berubah
AssertionError: expected 200 to be 404 // Object.is equality
 FAIL  tests/integrasi/kegiatan.test.ts > CRUD kegiatan > penerbit lain mendapat TIDAK_DITEMUKAN untuk membaca, mengubah, dan menghapus
AssertionError: promise resolved "{ …(10) }" instead of rejecting

 Test Files  3 failed | 11 passed (14)
      Tests  3 failed | 180 passed (183)
```

Tiga uji di tiga berkas berbeda menangkap regresi itu: satu di lapisan layanan (yang juga dipakai Server
Actions) dan dua lewat HTTP. Perubahan tidak sengaja pada filter ini tidak akan lolos `npm test`.

### 4.4 Keluaran curl 401, 403, 200 dan injeksi role

Dari [`curl-akses.txt`](bukti/modul-10/curl-akses.txt) (cookie disimpan di berkas jar, nilainya tidak dicetak):

```
$ curl -i $U/api/v1/kegiatan   # tanpa sesi
HTTP/1.1 401 Unauthorized
content-type: application/problem+json

$ curl -i -X POST $U/api/v1/kegiatan -b citra.txt -H "$O" -H "$J" -d {...}   # PENERIMA membuat kegiatan
HTTP/1.1 403 Forbidden
content-type: application/problem+json

$ curl -i $U/api/v1/kegiatan -b andi.txt   # PENERBIT membaca kegiatannya
HTTP/1.1 200 OK
content-type: application/json; charset=utf-8

$ curl -i $U/api/v1/kegiatan/01a285bf-a295-7528-a5e6-946f9c9fed91 -b bunga.txt   # PENERBIT lain
HTTP/1.1 404 Not Found
```

Injeksi role saat pendaftaran ([`injeksi-role.txt`](bukti/modul-10/injeksi-role.txt)):

```
$ curl -i -X POST $U/api/auth/sign-up/email ... -d @daftar-admin.json   # body memuat role: "ADMIN"
HTTP/1.1 200 OK
{"token":"<disamarkan>","user":{"name":"Uji Peran Admin","email":"uji.admin@tera.test",…,"role":"PENERIMA",…}}
$ curl -i -X POST $U/api/v1/kegiatan -b uji-admin.txt ...
HTTP/1.1 403 Forbidden

$ psql -d tera -c "SELECT email, role FROM \"user\" WHERE email LIKE 'uji.%@tera.test'"
 uji.admin@tera.test    | PENERIMA
 uji.penerbit@tera.test | PENERIMA
```

Nilai `"ADMIN"` dan `"PENERBIT"` sama-sama diabaikan: akun tersimpan sebagai PENERIMA dan aksi penerbit ditolak
403. Kedua akun uji dihapus dari basis data pengembangan setelah pengambilan bukti.

## 5. Keputusan Teknis

**Better Auth, bukan Auth.js v5.** Alasan, beserta konsekuensinya bagi Tera sebagai produk bersama tiga mata
kuliah:

- Auth.js v5 masih berlabel beta (`next-auth@5.0.0-beta.x`), sedangkan Better Auth 1.x sudah stabil.
- Provider Credentials di Auth.js hanya dapat dipakai dengan sesi JWT
  ([dokumentasi Credentials](https://next-auth.js.org/providers/credentials); bila tidak, muncul galat
  `CALLBACK_CREDENTIALS_JWT_ERROR`). Tera butuh sesi basis data yang dapat dicabut: uji
  "keluar mencabut sesi di server; cookie lama tidak berlaku lagi" lulus karena sesi dihapus dari tabel
  `session`. Pada JWT tanpa status, token yang dicuri tetap berlaku sampai kedaluwarsa.
- Better Auth menyediakan hash scrypt, verifikasi email, pembatasan laju, dan `additionalFields` dengan
  `input: false` tanpa pustaka tambahan.
- Konsekuensi: skema Prisma memuat tabel `user`, `session`, `account`, dan `verification` milik Better Auth.
  Setiap permintaan terautentikasi membaca sesi dari basis data (satu kueri tambahan). Kode kriptografi Tera
  (tanda tangan, enkripsi email) tetap terpisah di `src/lib/kripto/`, sehingga penilaian Kriptografi tidak
  bergantung pada pustaka autentikasi.

**404, bukan 403, untuk objek milik pengguna lain.** 403 memberi tahu penyerang bahwa id itu ada, sehingga id
dapat dipetakan dengan mencoba satu per satu. 404 membuat objek milik orang lain tidak dapat dibedakan dari
objek yang tidak ada; respons keduanya identik (status, `type`, dan `detail` sama). 403 tetap dipakai untuk
penolakan **peran**, karena aturan peran bukan rahasia (semua orang tahu penerima tidak dapat membuat
kegiatan) dan pesan yang jelas membantu pengguna.

## 6. Kendala dan Penyelesaian

| Kendala | Penyelesaian |
|---|---|
| Batas masuk per IP dapat diakali: dengan `X-Forwarded-For` diganti setiap percobaan, 7 percobaan berturut-turut tetap 401 (uji manual 18 Des 2026). Better Auth mempercayai header itu bila `trustedProxies` tidak diatur | Batas kedua per akun di `src/lib/batas-masuk.ts`, tidak bergantung pada IP; diuji dengan IP palsu yang berganti |
| Permintaan masuk serentak dapat melewati batas per akun bila hitungan baru ditambah setelah kata sandi diperiksa | Setiap percobaan dihitung sebelum pemeriksaan; uji 30 percobaan serentak menghasilkan paling banyak 10 × 401, sisanya 429 |
| Pembatasan laju membuat uji integrasi gagal, karena semua uji datang dari IP yang sama | `TERA_UJI=1` (diset di `vitest.config.mts`) mematikan batas per IP hanya saat uji; batas per akun tetap diuji |
| Pendaftaran lewat `/api/auth/sign-up/email` langsung melewati validasi formulir | Skema Zod yang sama dijalankan di hook `before` Better Auth |

## 7. Catatan Pemanfaatan AI

| Alat | Perintah utama | Bagian yang digunakan | Cara memverifikasi |
|---|---|---|---|
| Claude Code (Claude Opus 5.5) | Implementasi autentikasi dan otorisasi: lihat entri Milestone 2–3 di `AI_LOG.md`. Dokumen ini: permintaan pengguna (asli, bahasa Inggris): "Write it for all modul please, and draft the tugas pendahuluan" | Konfigurasi `src/lib/auth.ts`, `src/lib/dal.ts`, `src/lib/api/rute.ts`, `src/lib/batas-masuk.ts`, uji integrasi autentikasi dan akses, perintah curl dan cabang regresi untuk bukti, teks dokumen ini | `npx vitest run` (183 lulus); perintah curl di `bukti/modul-10/` dijalankan ulang pada `npm run build && npm start`; regresi dibuat ulang dari diff di §4.3 dan uji gagal seperti tercatat |
