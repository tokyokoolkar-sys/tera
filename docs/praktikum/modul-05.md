# Dokumen Teknis Modul 5 — Formulir, Validasi, Session, dan Cookie

Nama/NIM   : [perlu diisi]
Repositori : https://github.com/tokyokoolkar-sys/tera

Ditulis 22 Desember 2026 untuk Tera (produk praktikum sejak pergantian proyek; Dokumen Teknis Modul 5 belum
pernah dikumpulkan). Formulir utama yang dibahas: **buat kegiatan** (`/dasbor/kegiatan/baru`) dan **terbitkan
sertifikat** (`/dasbor/kegiatan/{id}`). Semua uji dijalankan pada build produksi lokal (`next start`) dengan akun
sintetis Andi (PENERBIT); data yang dibuat uji dihapus lagi lewat API. Bukti di [`bukti/modul-05/`](bukti/modul-05/).

## 1. Skema Validasi

Skema Zod di `src/lib/validasi/kegiatan.ts` dan `src/lib/validasi/sertifikat.ts`, dipakai bersama oleh Server
Action dan Route Handler, sehingga formulir dan API tidak dapat berbeda aturan.

**Formulir kegiatan** (`kegiatanBuatSchema`, `z.strictObject`):

| Kolom | Aturan Zod | Pesan galat |
|---|---|---|
| `nama` | `string().trim().min(5).max(120)` | "Nama kegiatan wajib diisi" / "…minimal 5 karakter" / "…maksimal 120 karakter" |
| `kategori` | `enum(KATEGORI_KEGIATAN)`: SEMINAR, LOMBA, PELATIHAN, KEPANITIAAN, LAINNYA | "Kategori wajib dipilih" / "Kategori tidak dikenal" |
| `lokasi` | `string().trim().min(3).max(120)` | "Lokasi wajib diisi" / "Lokasi minimal 3 karakter" / "…maksimal 120 karakter" |
| `tanggalMulai` | `iso.date()` | "Tanggal mulai wajib diisi" / "Tanggal harus berformat YYYY-MM-DD" |
| `tanggalSelesai` (opsional) | `iso.date().optional()` + `refine`: tidak sebelum `tanggalMulai` | "Tanggal harus berformat YYYY-MM-DD" / "Tanggal selesai tidak boleh sebelum tanggal mulai" |
| `deskripsi` (opsional) | `string().trim().max(1000)`, kosong → `undefined` | "Deskripsi maksimal 1000 karakter" |

**Formulir sertifikat** (`sertifikatBuatSchema`, `z.strictObject`):

| Kolom | Aturan Zod | Pesan galat |
|---|---|---|
| `namaPenerima` | `string().trim().min(3).max(100).regex(/^\p{L}[\p{L} .'-]*$/u)` | "Nama minimal 3 karakter" / "…maksimal 100 karakter" / "Nama hanya boleh berisi huruf, spasi, titik, apostrof, dan tanda hubung" |
| `emailPenerima` | `string().trim().toLowerCase().pipe(z.email().max(254))` | "Format email tidak valid" / "Email terlalu panjang" |
| `peran` | `enum(PESERTA, PEMBICARA, PANITIA, PEMENANG)` | "Peran wajib dipilih" / "Peran tidak dikenal" |

Sebelum diparsing, `ambilField()` (`src/lib/form.ts`) hanya mengambil kunci yang terdaftar (`FIELD_KEGIATAN`,
`FIELD_SERTIFIKAT`) dan mengubah isian kosong atau spasi saja menjadi `undefined`. Akibatnya, kolom wajib yang
dikosongkan mendapat pesan "wajib diisi", bukan "minimal N karakter".

**Aturan semantik di server** (lapisan layanan, `src/lib/layanan/`, dijalankan setelah skema lulus):

| Aturan | Letak | Alasan tidak cukup di skema |
|---|---|---|
| Kegiatan dan sertifikat hanya dapat diubah pemiliknya; milik orang lain → "Data tidak ditemukan atau bukan milik Anda." | `ambilKegiatan(penerbitId, id)`, `sertifikatMilikPenerbit` | Butuh identitas dari sesi dan data di basis data |
| Kegiatan yang sudah punya sertifikat tidak dapat dihapus (KONFLIK) | `hapusKegiatan` | Bergantung pada keadaan basis data saat aksi dijalankan, bukan saat halaman dibuka (§3, kasus 14) |
| Perubahan sebagian (`PATCH`) yang hanya mengirim `tanggalSelesai` dibandingkan dengan `tanggalMulai` yang **tersimpan** | `ubahKegiatan` | Skema hanya melihat field yang dikirim |
| Sertifikat yang sudah dicabut tidak dapat dikoreksi atau dicabut lagi (KONFLIK) | `koreksiSertifikat`, `cabutSertifikat` | Bergantung pada status tersimpan |
| `penerbitId` selalu dari sesi, tidak pernah dari formulir | `buatKegiatan(aktor.id, data)` | Mencegah *mass assignment* (kasus 10) |

## 2. Alur Server Action

Contoh `buatKegiatanAksi` (`src/app/dasbor/aksi.ts`; kodenya sama dengan sumber, komentar bernomor ditambahkan untuk dokumen ini):

```ts
export async function buatKegiatanAksi(_sebelum: KeadaanForm, data: FormData): Promise<KeadaanForm> {
  const aktor = await wajibPenerbit();                      // 1. sesi + peran (dialihkan bila gagal)
  const nilai = ambilField(data, FIELD_KEGIATAN);           // 2. hanya kunci yang dikenal
  const hasil = kegiatanBuatSchema.safeParse(nilai);        // 3. validasi bentuk
  if (!hasil.success) return { galat: galatPerField(hasil.error), nilai };

  let id: string;
  try {
    id = (await buatKegiatan(aktor.id, hasil.data)).id;     // 4. validasi semantik + mutasi (lapisan layanan)
  } catch (galat) {
    return dariGalat(galat, nilai);                         //    GalatLayanan → pesan formulir; galat lain dilempar ulang
  }
  revalidatePath("/dasbor");                                // 5. data dasbor dimuat ulang
  redirect(`/dasbor/kegiatan/${id}`);                       // 6. di luar try/catch
}
```

Urutannya: **sesi → validasi bentuk → validasi semantik → mutasi → `revalidatePath` → `redirect`**. Pemeriksaan
sesi paling awal karena Server Action adalah endpoint `POST` yang dapat dipanggil langsung tanpa membuka
halamannya. `redirect()` bekerja dengan melempar galat khusus Next.js, sehingga ditaruh di luar `try/catch` agar
tidak tertangkap `dariGalat`. Nilai yang dikirim (`nilai`) dikembalikan saat gagal agar kolom tidak kosong lagi.
`dariGalat` hanya mengubah `GalatLayanan` (galat yang dapat diperbaiki pengguna) menjadi pesan formulir; galat lain
dilempar ulang ke batas galat Next.js. Saat dokumen ini pertama ditulis Tera belum memiliki `error.tsx` sendiri, sehingga
yang tampil adalah halaman galat bawaan Next.js. Sejak commit `2b4f6b9` (branch `praktikum/modul-07`) galat itu
ditampilkan `src/app/error.tsx`; lihat Dokumen Teknis Modul 7, galat 1.

**Pembagian berkas**

| Peran | Berkas | Isi |
|---|---|---|
| Server Component | `src/app/dasbor/kegiatan/baru/page.tsx` | Memanggil `wajibPenerbit()`, merender `<FormKegiatan aksi={buatKegiatanAksi} />` |
| Client Component | `src/components/form-kegiatan.tsx` (`"use client"`) | `useActionState(aksi, KEADAAN_AWAL)`, menampilkan galat per kolom lewat `aria-describedby` dan `role="alert"`; `<form noValidate>` |
| Berkas `"use server"` | `src/app/dasbor/aksi.ts` | Semua Server Action dasbor (10 aksi), masing-masing dimulai `wajibPenerbit()` |
| Skema bersama | `src/lib/validasi/*.ts` | Dipakai Server Action dan Route Handler `/api/v1/...` |

## 3. Bukti Uji Validasi

Dijalankan dengan skrip Playwright (Chrome) yang masuk sebagai Andi lewat formulir, mengisi formulir, dan membaca
pesan galat dari elemen `#<kolom>-galat`. Hasil mentah: [`uji-validasi.json`](bukti/modul-05/uji-validasi.json).

Semua formulir Tera memakai `noValidate`, sehingga peramban tidak pernah menahan pengiriman dan server selalu
memvalidasi. Lima kasus juga **melewati batasan klien yang tersisa** (atribut `maxlength`, daftar `<select>`,
`type="date"`, field yang tidak ada di formulir) lewat manipulasi DOM, seperti yang bisa dilakukan siapa pun di
DevTools.

| No | Masukan | Validasi klien dilewati | Hasil yang diharapkan | Hasil nyata |
|---:|---|---|---|---|
| 1 | Nama kegiatan dikosongkan | `noValidate` (atribut `required`) | `nama`: "Nama kegiatan wajib diisi" | Sesuai |
| 2 | Nama kegiatan "Abcd" (4 karakter) | | `nama`: "Nama kegiatan minimal 5 karakter" | Sesuai |
| 3 | Nama kegiatan 121 karakter | `maxlength="120"` dihapus | `nama`: "Nama kegiatan maksimal 120 karakter" | Sesuai |
| 4 | Kategori tidak dipilih | | `kategori`: "Kategori wajib dipilih" | Sesuai |
| 5 | Kategori "RAPAT" | Opsi baru disisipkan ke `<select>` | `kategori`: "Kategori tidak dikenal" | Sesuai |
| 6 | Lokasi tiga spasi | | `lokasi`: "Lokasi wajib diisi" (spasi dibuang) | Sesuai |
| 7 | Tanggal mulai "2026-13-45" | Kolom tanggal diganti input tersembunyi bernama `tanggalMulai` | `tanggalMulai`: "Tanggal harus berformat YYYY-MM-DD" | Sesuai |
| 8 | Tanggal selesai 29-12-2026, mulai 30-12-2026 | | `tanggalSelesai`: "Tanggal selesai tidak boleh sebelum tanggal mulai" | Sesuai |
| 9 | Deskripsi 1001 karakter | `maxlength="1000"` dihapus | `deskripsi`: "Deskripsi maksimal 1000 karakter" | Sesuai |
| 10 | Masukan sah + input tersembunyi `penerbitId` berisi UUID tiruan `00000000-0000-7000-8000-000000000000` | Field disisipkan | Field diabaikan; kegiatan tercipta milik Andi | Sesuai: dialihkan ke `/dasbor/kegiatan/{id}`, dan kegiatan itu kemudian berhasil dihapus Andi lewat API (`DELETE … 204` di `bersih`), yang hanya mungkin bagi pemiliknya. Label kasus di `uji-validasi.json` menyebut "milik Bunga"; itu keliru, nilai yang dikirim adalah UUID tiruan di atas |
| 11 | Semua kolom sah | | Dialihkan ke halaman kegiatan baru | Sesuai |
| 12 | Nama penerima `<script>alert(1)</script>` | | `namaPenerima`: "Nama hanya boleh berisi huruf, …" | Sesuai |
| 13 | Email penerima "citra@" | | `emailPenerima`: "Format email tidak valid" | Sesuai |
| 14 | Konfirmasi hapus kegiatan dibuka saat kegiatan masih kosong, lalu sertifikat terbit dari permintaan lain (HTTP 201) sebelum "Ya, hapus permanen" ditekan | Halaman basi: tombol hapus masih tampil | Ditolak server: "Kegiatan masih memiliki 1 sertifikat…" | Sesuai |
| 15 | Nama "Abcd", kategori kosong, lokasi spasi, tanggal selesai sebelum mulai | | Galat di empat kolom | **Tiga kolom**; galat urutan tanggal tidak muncul (lihat §6). Diperbaiki kemudian di commit `c9bc249`: empat kolom, 5 dari 5 (Dokumen Teknis Modul 7, galat 3) |

Kasus 1–15 lulus sesuai aturan; kasus 15 mengungkap perilaku `refine` yang dicatat sebagai kendala terbuka.

**Tangkapan layar galat per kolom** (kasus 15):

![Galat per kolom di formulir buat kegiatan](bukti/modul-05/galat-per-kolom.png)

## 4. Session dan Cookie

**Atribut cookie sesi** (`better-auth.session_token`, Better Auth 1.7.30):

| Atribut | Nilai | Alasan |
|---|---|---|
| `HttpOnly` | ya | JavaScript halaman (termasuk skrip XSS) tidak dapat membaca token |
| `SameSite` | `Lax` | Cookie tidak ikut pada `POST` lintas situs (CSRF), tetapi tetap ikut saat pengguna membuka tautan Tera dari email verifikasi |
| `Secure` | otomatis di HTTPS | Di `http://localhost` tidak dipasang (cookie tidak akan terkirim); di produksi HTTPS cookie tidak pernah lewat HTTP polos |
| `Path` | `/` | Dipakai halaman dan API |
| `Max-Age` | 604800 (7 hari), diperpanjang paling sering sekali sehari | Seimbang antara kenyamanan dan jendela penyalahgunaan bila token tercuri; sesi tetap dapat dicabut di server |
| Isi | Token acak; data sesi di tabel `session` | Cookie tidak memuat peran atau email |

Header `Set-Cookie` saat masuk (nilai disamarkan; [Modul 10, `cookie-sesi.txt`](bukti/modul-10/cookie-sesi.txt)):

```
HTTP/1.1 200 OK
set-cookie: better-auth.session_token=<disamarkan>; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax
```

Atribut yang dibaca peramban dari konteks Playwright setelah masuk lewat formulir (tanpa nilai;
[`uji-validasi.json`](bukti/modul-05/uji-validasi.json)):

```json
{ "name": "better-auth.session_token", "httpOnly": true, "secure": false, "sameSite": "Lax", "path": "/", "berlakuHari": 7 }
```

Tangkapan layar panel Application DevTools: **[perlu diisi]** (diambil manual di Chrome: DevTools → Application →
Cookies → `http://localhost:3000`, kolom Value disamarkan).

**Uji cookie** ([Modul 10, `curl-akses.txt`](bukti/modul-10/curl-akses.txt), build produksi 22 Des 2026):

| Uji | Hasil |
|---|---|
| Cookie palsu `better-auth.session_token=palsu.tandatanganpalsu` ke `GET /api/v1/kegiatan` | 401 |
| Cookie palsu ke halaman `/dasbor` | 307 ke `/masuk?kembali=%2Fdasbor` (lolos `proxy.ts`, ditolak `wajibMasuk()`) |
| Keluar (`POST /api/auth/sign-out`) | 200 `{"success":true}` |
| Cookie lama setelah keluar ke `GET /api/v1/sertifikat` | 401, karena baris sesi sudah dihapus dari basis data |

Uji otomatis yang sama: "sesi dibaca dari cookie; tanpa cookie atau cookie palsu → tanpa aktor" dan "keluar
mencabut sesi di server; cookie lama tidak berlaku lagi" (`tests/integrasi/auth.test.ts`).

## 5. Keputusan Teknis

**Session di server, bukan token berisi data di cookie.** Cookie hanya membawa token acak; peran, email, dan masa
berlaku dibaca dari tabel `session` setiap permintaan. Konsekuensinya:

- **Dapat dicabut.** Keluar menghapus baris sesi, sehingga cookie yang tercuri langsung tidak berlaku (diuji). Token
  yang berisi data (mis. JWT) tetap sah sampai kedaluwarsa kecuali ditambah daftar cabut, yang berarti tetap
  membaca basis data.
- **Peran selalu terkini.** Bila peran akun diubah pengelola, permintaan berikutnya langsung memakai peran baru;
  peran tidak tersimpan basi di cookie.
- **Tidak ada data di sisi klien.** Cookie tidak memuat email atau peran yang dapat dibaca atau dicoba diubah.
- Biaya: satu kueri sesi per permintaan terautentikasi, dapat diterima untuk skala Tera.

**Batas peran `proxy.ts` dibanding pemeriksaan di aksi.** `src/proxy.ts` hanya memeriksa **ada tidaknya** cookie
untuk `/dasbor/*` dan mengalihkan tamu lebih cepat; ia tidak membaca basis data, sehingga cookie palsu lolos. Karena
itu setiap Server Action memanggil `wajibPenerbit()` sendiri: Server Action dapat dipanggil langsung dengan
`POST` tanpa melewati halaman mana pun, dan proxy tidak mengetahui kepemilikan objek. Proxy adalah kenyamanan;
aksi dan lapisan layanan adalah kontrol akses.

## 6. Kendala dan Penyelesaian

| Kendala | Penyelesaian |
|---|---|
| Galat urutan tanggal (`refine` pada objek) tidak tampil bila kolom lain juga salah (kasus 15). Penelusuran di Modul 7 mempersempit penyebabnya: Zod 4 melewati `refine` tingkat objek bila ada isu yang **menghentikan** parsing (kolom wajib tidak dikirim, seperti kategori di kasus 15); isu panjang minimum tidak menghentikannya | Diperbaiki di commit `c9bc249` dengan opsi `when` pada `refine`: urutan diperiksa selama kedua tanggal sah, apa pun kondisi kolom lain (Dokumen Teknis Modul 7, galat 3) |
| Upaya pertama kasus 7 (mengubah `type="date"` menjadi `type="text"` lalu mengetik "2026-13-45") sampai di server sebagai kosong ("Tanggal mulai wajib diisi"), bukan sebagai format salah ([`uji-validasi-percobaan-1.json`](bukti/modul-05/uji-validasi-percobaan-1.json)). Dugaan: kolom dirender ulang sebagai `type="date"` dan peramban mengosongkan nilai tanggal yang tidak sah | Nilai dikirim lewat input tersembunyi bernama `tanggalMulai`; server menolak dengan pesan format yang benar |
| Run pertama skrip uji berhenti sebelum langkah bersih-bersih, meninggalkan 2 kegiatan dan 1 sertifikat uji di basis data pengembangan | Dihapus (hitungan kembali 3 kegiatan, 7 sertifikat); bersih-bersih dipindah ke blok `finally` dan diverifikasi pada run berikutnya |

## 7. Catatan Pemanfaatan AI

| Alat | Perintah utama | Bagian yang digunakan | Cara memverifikasi |
|---|---|---|---|
| Claude Code (Claude Opus 5.5) | Permintaan pengguna (asli, bahasa Inggris): "Write it for all modul please, and draft the tugas pendahuluan" | Skrip uji validasi Playwright (di luar repositori), tabel kasus uji, teks dokumen ini. Kode formulir dan skema dibuat pada Milestone 2–3 (lihat `AI_LOG.md`) | Setiap baris tabel §3 dicocokkan dengan `uji-validasi.json` hasil run; tangkapan layar dibuka; hitungan kegiatan dan sertifikat di basis data pengembangan diperiksa sebelum dan sesudah run (3 dan 7) |
