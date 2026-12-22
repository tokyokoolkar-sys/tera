# Jenis masalah API Tera (RFC 9457)

Setiap galat dari `/api/v1` dikirim sebagai **Problem Details** ([RFC 9457](https://www.rfc-editor.org/rfc/rfc9457))
dengan `Content-Type: application/problem+json` dan `Cache-Control: no-store`. Nilai `type` adalah URL ke
bagian berkas ini, misalnya `https://github.com/tokyokoolkar-sys/tera/blob/main/docs/api/masalah.md#validasi`.

```json
{
  "type": "https://github.com/tokyokoolkar-sys/tera/blob/main/docs/api/masalah.md#validasi",
  "title": "Data tidak valid",
  "status": 422,
  "detail": "Periksa kembali data yang dikirim.",
  "instance": "/api/v1/kegiatan",
  "errors": [{ "field": "tanggalMulai", "pesan": "Tanggal mulai wajib diisi" }]
}
```

| Anggota | Isi |
|---|---|
| `type` | Identitas jenis masalah (tetap; aman dipakai klien untuk percabangan) |
| `title` | Ringkasan jenis masalah, sama untuk setiap kemunculan jenis yang sama |
| `status` | Kode status HTTP, sama dengan status respons |
| `detail` | Penjelasan untuk kejadian ini, dalam bahasa Indonesia, tanpa detail internal |
| `instance` | Jalur permintaan (bila relevan) |
| `errors` | Anggota ekstensi (RFC 9457 §3.2): daftar `{ field, pesan }` untuk galat validasi |

Respons galat tidak pernah memuat jejak tumpukan, kueri SQL, nama tabel, atau isi respons layanan
eksternal; detail teknis hanya dicatat di log server (`src/lib/log.ts`).

## permintaan-tidak-sah

**400 Permintaan tidak sah.** Body bukan JSON yang dapat di-parse, format kode sertifikat salah
(`TERA-XXXX-XXXX-XXXX-XXXX`), atau berkas `.tera.json` tidak sesuai format Tera versi 1.

## tidak-terautentikasi

**401 Perlu masuk.** Endpoint membutuhkan sesi, tetapi cookie sesi tidak ada, kedaluwarsa, sudah
dicabut (keluar), atau dipalsukan. Masuk lewat `/masuk`, lalu ulangi permintaan.

## dilarang

**403 Tidak berwenang.** Sesi sah, tetapi peran pengguna tidak memiliki izin untuk tindakan ini
(misalnya akun PENERIMA mencoba menerbitkan sertifikat atau merotasi kunci).

## asal-ditolak

**403 Asal permintaan ditolak.** Permintaan yang mengubah data (POST, PATCH, PUT, DELETE) membawa header
`Origin` dari situs lain. Ini perlindungan CSRF: cookie sesi ikut terkirim otomatis oleh peramban, jadi
asal permintaan harus sama dengan asal aplikasi.

## tidak-ditemukan

**404 Tidak ditemukan.** Objek tidak ada, id bukan UUID yang sah, **atau objek milik pengguna lain**.
Ketiganya sengaja tidak dibedakan agar keberadaan data orang lain tidak bocor (kontrol kepemilikan objek).

## konflik

**409 Konflik dengan keadaan saat ini.** Tindakan bertentangan dengan keadaan objek: menghapus kegiatan
yang masih memiliki sertifikat, mencabut sertifikat atau kunci yang sudah dicabut, atau mengirim ulang
pemberitahuan untuk sertifikat yang sudah dicabut.

## terlalu-besar

**413 Isi permintaan terlalu besar.** Body JSON melebihi 16 KB, atau berkas `.tera.json` melebihi 8 KB.

## media-tidak-didukung

**415 Jenis media tidak didukung.** Endpoint yang menerima body hanya menerima `application/json`.

## validasi

**422 Data tidak valid.** Body JSON terbaca tetapi melanggar aturan: field wajib kosong, format atau
panjang salah, tanggal selesai sebelum tanggal mulai, waktu dugaan bocor di masa depan, atau ada field
yang tidak dikenal (misalnya `penerbitId` atau `status` yang disisipkan klien). Daftar per field ada di
anggota `errors`.

## terlalu-banyak

**429 Terlalu banyak permintaan.** Saat ini hanya dipakai `POST /api/vitals` (laporan web-vital dari peramban):
lebih dari 300 laporan per menit per proses server. Header `Retry-After` memberi jeda dalam detik.

## galat-server

**500 Galat server.** Kesalahan tak terduga. Respons hanya berisi pesan umum; rincian dicatat di log
server sebagai peristiwa `galat_server`.

## layanan-eksternal

**502 Layanan eksternal gagal.** Layanan email (Mailtrap) menolak atau tidak dapat dihubungi saat
mengirim ulang pemberitahuan. Data sertifikat tidak terpengaruh; status pengiriman tersimpan di
`notifikasi.status` dan dapat dicoba lagi.
