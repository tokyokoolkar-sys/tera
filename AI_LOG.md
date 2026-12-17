# AI_LOG — Catatan penggunaan AI

Sesuai Kebijakan Penggunaan AI mata kuliah. Setiap entri mencatat alat, tujuan, ringkasan perintah,
bagian yang dipakai atau diubah, dan cara memeriksanya. Saya bertanggung jawab atas seluruh kode
dan wajib dapat menjelaskannya.

| Tanggal | Alat | Tujuan | Ringkasan perintah | Bagian yang dipakai / diubah | Cara memeriksa |
|---|---|---|---|---|---|
| 2026-12-18 | Claude Code (Claude Opus 5.5) | Memilih konsep produk yang memenuhi kebutuhan tiga mata kuliah | "Bangun produk baru bertema kriptografi dan aplikasi web; baca seluruh materi dan rubrik" | Konsep Tera, pemilihan mekanisme (Ed25519, AES-256-GCM, HKDF), struktur repositori | Konsep dicocokkan dengan rubrik Tugas 1–3 dan Final Project; keputusan dicatat di `KEPUTUSAN.md` |
| 2026-12-18 | Claude Code (Claude Opus 5.5) | Menulis modul `src/lib/kripto/` dan uji unitnya | "Implementasikan kanonisasi, kode CSPRNG, AES-256-GCM dengan AAD, HKDF, Ed25519 hanya dengan node:crypto" | Seluruh `src/lib/kripto/`, `src/lib/sertifikat/`, `tests/unit/` | 71 uji unit lulus, termasuk vektor uji resmi SHA-256 (FIPS 180-4) dan HMAC (RFC 4231), sapuan bit pada ciphertext dan tanda tangan, serta uji tag terpotong |
| 2026-12-18 | Claude Code (Claude Opus 5.5) | Antarmuka v0.1 dan validasi sisi klien | "Halaman beranda, verifikasi, dasbor tiruan, masuk; komponen reusable; kontras WCAG AA" | `src/app/`, `src/components/` | Rasio kontras dihitung (terendah 4,9:1); halaman dibuka di peramban dan alur dasbor → verifikasi menghasilkan SAH/DICABUT/TIDAK ADA |
| 2026-12-18 | Claude Code (Claude Opus 5.5) | v0.2: basis data, autentikasi, CRUD, enkripsi email, penerbitan bertanda tangan | "Prisma 7 + PostgreSQL, Better Auth, Server Actions dengan Zod di server, AES-256-GCM untuk email, kunci Ed25519 per penerbit, seed sesuai TP 12, uji integrasi" | `prisma/`, `src/lib/{db,auth,dal}.ts`, `src/lib/layanan/`, `src/app/dasbor/`, `src/app/{masuk,daftar}/`, `tests/integrasi/` | 118 uji lulus (87 unit, 31 integrasi); pemeriksaan HTTP manual: tanpa sesi → dialihkan, objek penerbit lain → 404, `role` sisipan saat daftar diabaikan; alur buat kegiatan → terbitkan → cabut → verifikasi DICABUT dicoba di peramban |
