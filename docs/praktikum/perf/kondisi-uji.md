# Kondisi uji performa (Modul 14)

Semua angka di [modul-14.md](../modul-14.md) diukur dalam kondisi di bawah ini. Pengukuran yang kondisinya
berbeda tidak dibandingkan langsung.

## Alat dan versi

| Komponen | Nilai |
|---|---|
| Lighthouse | 13.9.1 (`npx --offline lighthouse@13.9.1`), kategori Performance saja |
| Peramban | Google Chrome 159.0.8154.110, `--headless=new` |
| Mode Lighthouse | navigation (muat halaman dingin), form factor mobile, layar 412×823 @1,75 |
| Throttling | simulasi (`throttlingMethod: simulate`): RTT 150 ms, 1.638,4 Kbps, CPU 4× lebih lambat. Bawaan Lighthouse untuk seluler |
| Metrik tambahan | metrik `observed*` dari jejak yang sama, **tanpa** throttling (lihat "Mengapa dua jenis metrik") |
| Waktu server | `scripts/waktu-server.mjs`: `fetch` Node 26, 5 permintaan pemanasan lalu 50 permintaan berurutan per halaman, 3 putaran |
| Jumlah kueri | `scripts/hitung-kueri.mjs`: server pengembangan dengan `TERA_LOG_PRISMA=1`, 1 permintaan kompilasi lalu 2 permintaan dihitung |
| Bundel JS | `next analyze -o --snapshot <nama>` lalu `next analyze export`, diringkas dengan `scripts/ringkas-bundel.mjs` |
| Rencana kueri | `EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)` di `psql` terhadap SQL yang dicatat log Prisma |
| Aplikasi | Next.js 16.5.3 (Turbopack), React 19.3.1, Prisma 7.10.1 + `@prisma/adapter-pg`, Node.js v26.12.1 |
| Basis data | PostgreSQL 18.7 (kontainer Docker `postgres:18-alpine`) di mesin yang sama |

## Mode build

Build produksi: `npm run build` lalu `next start -p 3130`, dengan `DATABASE_URL` mengarah ke basis data
`tera_perf`. Tidak ada angka performa yang diambil dari `npm run dev`. Server pengembangan hanya dipakai untuk
menghitung kueri, karena log kueri Prisma dimatikan di produksi (`src/lib/db.ts`).

Setiap pengukuran Lighthouse dimulai dari server yang baru dinyalakan (tanpa pemanasan), sama untuk "sebelum"
dan "sesudah".

## URL dan halaman

Basis `http://localhost:3130`.

| Halaman | Peran | Catatan |
|---|---|---|
| `/` | tamu | beranda statis |
| `/verifikasi/{kode}` | tamu | kode sertifikat sintetis berstatus TERBIT milik penerbit uji |
| `/dasbor` | penerbit Andi | **pengganti "halaman katalog"**: daftar kegiatan dan sertifikat terbaru (Tera tidak punya katalog produk) |
| `/dasbor/kegiatan/<id>` | penerbit Andi | detail satu kegiatan dengan 50 sertifikat |
| `/dasbor` | penerima Citra | 42 sertifikat |

Halaman bersesi diukur dengan masuk lewat `POST /api/auth/sign-in/email` memakai akun seed. Cookie sesi
diberikan ke Lighthouse lewat berkas `--extra-headers` di folder sementara sistem, dihapus dari setiap laporan
yang disimpan, lalu sesi dikeluarkan setelah pengukuran.

## Commit

| Label | Kode aplikasi | Catatan |
|---|---|---|
| sebelum | `2c19760` | belum ada perubahan aplikasi; commit alat ukur sesudahnya tidak mengubah kode aplikasi |
| sesudah-db | `f118751` | hanya perubahan basis data dan layanan (waktu server saja) |
| ditolak | `af9e1fb` | percobaan font pertama (`11d51ab`); disimpan hanya sebagai bukti hasil yang ditolak |
| sesudah | `5fb67b7` | semua optimasi; kode aplikasi sama persis dengan `99eec26`, tempat build, analisis bundel, dan hitung kueri dijalankan |
| vitals | `2185ec7` | sesudah + pelapor web-vital, diukur terpisah untuk melihat biayanya (Lighthouse dan analisis bundel) |
| vitals-lokal | `ac11009` | perbaikan pelapor; log web-vital dari interaksi Chrome nyata (§6.1 DT14) |

Lighthouse, waktu server, jumlah kueri, dan analisis bundel untuk satu label selalu diambil dari build yang sama.

## Data

Basis data `tera_perf`, diisi `npx prisma db seed` lalu `scripts/seed-performa.ts`. Semua data sintetis; setiap
sertifikat ditandatangani sungguhan lewat layanan aplikasi.

| Tabel | Baris |
|---|---:|
| `user` | 12 (4 akun seed + 8 penerbit sintetis `penerbit-NN@tera.test`) |
| `kegiatan` | 203 |
| `sertifikat` | 10.007 (10.006 TERBIT, 1 DICABUT) |
| `kunci_tanda` | 11 |

Penerbit Andi memiliki 42 kegiatan dan 2.005 sertifikat. Penerbit sintetis masing-masing 20 kegiatan dan 1.000
sertifikat. Penerima Citra memiliki 42 sertifikat.

Uji skala 100.250 sertifikat untuk satu penerbit hanya dilakukan di dalam transaksi `psql` yang di-ROLLBACK
(baris disalin dari data yang ada), untuk `EXPLAIN ANALYZE` saja.

## Perangkat

| Komponen | Nilai |
|---|---|
| CPU | Intel Core i5-14600KF, 14 inti / 20 thread |
| RAM | 31,8 GB |
| Sistem operasi | Windows 11 Pro |
| Indeks benchmark Lighthouse | sebelum 4.455–4.970, sesudah 3.635–4.930 (per laporan, `environment.benchmarkIndex`; makin rendah makin sibuk mesinnya) |
| Jaringan | loopback (`localhost`); throttling jaringan hanya disimulasikan oleh Lighthouse |

**Beban latar.** Mesin pengujian bukan mesin khusus: saat pengukuran ada aplikasi lain dan sekitar 27 proses
Node.js (termasuk server Next.js proyek lain di port 3100). Beban CPU (rata-rata `Win32_Processor.LoadPercentage`)
sesaat sebelum set Lighthouse dimulai: **65 %** untuk "sebelum" dan **40 %** untuk "sesudah"; contoh lain selama
sesi berkisar 1–93 %. Beban tidak dapat disamakan, jadi angka dilaporkan sebagai median **beserta rentang**, waktu
server diulang tiga putaran, dan perbedaan yang lebih kecil dari rentang tidak diklaim sebagai perbaikan.

Server dinyalakan ulang (tanpa pemanasan) sebelum setiap set Lighthouse. Satu set "sesudah" berhenti di tengah
karena Lighthouse keluar dengan galat sebelum menulis laporan; set itu dibuang seluruhnya dan diulang dari server
yang baru dinyalakan (`9bf3e17` menambah satu kali coba ulang per ulangan; set ulang tidak memerlukannya).

## Jumlah ulangan

- Lighthouse: 5 ulangan per halaman, dilaporkan median dan rentang (min–maks).
- Waktu server: 50 permintaan × 3 putaran per halaman; p50, p95, maks per putaran.
- `EXPLAIN ANALYZE`: 3 kali untuk kueri sesudah perubahan; satu kali untuk varian yang ditolak.

## Mengapa dua jenis metrik

Di mesin ini, skor simulasi Lighthouse sudah 100 di semua halaman sebelum optimasi apa pun, dan FCP = LCP ≈ 762 ms
di hampir semua halaman (batas bawah model simulasi). Perubahan yang dibuat tidak akan terlihat di angka itu.
Karena itu tabel juga memuat metrik `observed` (jejak asli tanpa throttling), waktu server, jumlah kueri, byte
font dan JS, dan rencana kueri, yang semuanya peka terhadap perubahan yang diterapkan.

## Produksi

URL produksi: **belum ada** (lihat Modul 13). Semua kolom produksi ditandai `[perlu diisi setelah deploy]`.
Pengukuran produksi nanti memakai alat, mode, dan jumlah ulangan yang sama, ditambah catatan region server dan
basis data.
