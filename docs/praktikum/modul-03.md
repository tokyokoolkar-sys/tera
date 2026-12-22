# Dokumen Teknis Modul 3 — TypeScript dan Komponen React

Nama/NIM   : [perlu diisi]
Repositori : https://github.com/tokyokoolkar-sys/tera

Ditulis 22 Desember 2026 untuk Tera. Dokumen ini menggantikan Dokumen Teknis Modul 3 yang dikumpulkan 16 Oktober 2026
untuk produk sebelumnya (`prak-web`). Dokumen lama itu membahas routing dan layout App Router, bukan topik modul ini.

**Asal kerangka.** Berkas PDF Modul 3 tidak tersedia di arsip mata kuliah, jadi kerangka Bagian H tidak dapat dibaca. Bagian
di bawah diturunkan dari butir Tugas Pendahuluan Modul 3:

1. pohon komponen beserta props dan tipenya;
2. tipe entitas dengan union dan properti opsional;
3. props dan state;
4. atribut `key`;
5. `fetch()` dan status 404.

Ditambah konfigurasi TypeScript serta bagian wajib rubrik: bukti, keputusan, kendala, dan AI. [perlu diisi: cocokkan dengan
Bagian H bila PDF modul tersedia.]

Stack: TypeScript 5.9.3 (`strict`), React 19.3.1, Next.js 16.5.3. Bukti diambil hari ini dan ada di
[`bukti/modul-03/`](bukti/modul-03/).

Tiga demonstrasi di bawah memakai perubahan sementara pada kode yang dikembalikan dengan `git checkout`. Setiap berkas bukti
mencatat `git status` sesudahnya.

## 1. Konfigurasi TypeScript

Bagian penting `tsconfig.json`:

```json
{
  "compilerOptions": {
    "strict": true,
    "noEmit": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "isolatedModules": true,
    "jsx": "react-jsx",
    "paths": { "@/*": ["./src/*"] }
  }
}
```

- **`strict: true`** menyalakan antara lain `strictNullChecks` dan `noImplicitAny`. Nilai `null` atau `undefined` harus
  ditangani eksplisit, dan tidak ada parameter bertipe `any` diam-diam.
- **`noEmit: true`**: `tsc` hanya memeriksa tipe. Kompilasi dilakukan Next.js (Turbopack). Karena itu `tsc --noEmit` dan
  `npm run build` dijalankan terpisah di CI.
- **`paths`**: impor ditulis `@/lib/domain`, bukan jalur relatif bertingkat.

Hasil pada keadaan bersih ([`periksa.txt`](bukti/modul-03/periksa.txt)):

- `npx tsc --noEmit`: exit 0.
- `npm run lint`: exit 0.
- `npm test`: 240/240.

## 2. Tipe Entitas

### 2.1 Union dari satu sumber kebenaran

Kosakata domain ada di [`src/lib/domain.ts`](../../src/lib/domain.ts). Nilai enum ditulis sekali sebagai larik `as const`,
lalu tipe union diturunkan dari larik itu. Larik yang sama dipakai Zod dan elemen `<select>`, jadi daftar nilai tidak dapat
berbeda antara tipe, validasi, dan antarmuka.

```ts
export const PERAN_SERTIFIKAT = ["PESERTA", "PEMBICARA", "PANITIA", "PEMENANG"] as const;
export type PeranSertifikat = (typeof PERAN_SERTIFIKAT)[number]; // "PESERTA" | "PEMBICARA" | ...

export type StatusSertifikat = "TERBIT" | "DICABUT";
export type StatusKunci = "AKTIF" | "NONAKTIF" | "DICABUT";
```

### 2.2 Interface dengan properti opsional

Contoh dari kode, bukan disusun untuk dokumen ini:

```ts
// src/lib/layanan/halaman.ts (Modul 8)
export interface Halaman {
  batas: number;
  setelah?: string; // opsional: tidak ada pada halaman pertama
}

// src/lib/sertifikat/verifikasi.ts
export interface DataSertifikat {
  kode: string;
  status: StatusSertifikat;   // union
  alasanCabut: string | null; // kolom nullable di basis data: selalu ada, bisa null
  dicabutPada: Date | null;
  // ...
}
```

`setelah?: string` dan `alasanCabut: string | null` berbeda maksud:

- **`setelah?: string`**: properti boleh tidak ada sama sekali, misalnya pada halaman pertama.
- **`alasanCabut: string | null`**: properti selalu ada, tetapi nilainya bisa kosong. Bentuk ini mengikuti hasil kueri
  Prisma untuk kolom `String?`.

### 2.3 Union bertanda dan penyempitan tipe

Hasil verifikasi adalah union bertanda; field `status` menentukan field lain yang tersedia:

```ts
export type HasilVerifikasi =
  | { status: "SAH"; payload: PayloadSertifikat; catatanKunci: string | null }
  | { status: "DICABUT"; payload: PayloadSertifikat; alasan: string; dicabutPada: string }
  | { status: "TIDAK_SAH"; payload: PayloadSertifikat; alasan: string }
  | { status: "PALSU"; alasan: string };
```

Di [`src/lib/api/dto.ts`](../../src/lib/api/dto.ts), `if (hasil.status === "PALSU") return …` menyempitkan tipe. Sesudah
baris itu TypeScript tahu `hasil.payload` pasti ada, sehingga `hasil.payload.kid` lolos pemeriksaan tanpa `!` atau `as`.

### 2.4 Demonstrasi A: anggota union baru tanpa penanganan

Label dan warna lencana memakai `Record<StatusSertifikat | StatusKunci, …>`. Tipe ini mewajibkan setiap anggota union
punya entri. Ketika `"KEDALUWARSA"` ditambahkan ke `StatusSertifikat` tanpa entri, `tsc` langsung menolak
([`tsc-demo.txt`](bukti/modul-03/tsc-demo.txt)):

```text
src/components/lencana.tsx(10,7): error TS2741: Property 'KEDALUWARSA' is missing in type '{ TERBIT: string; AKTIF: string;
  NONAKTIF: string; DICABUT: string; }' but required in type 'Record<"TERBIT" | "DICABUT" | "AKTIF" | ...
src/components/lencana.tsx(20,101): error TS7053: Element implicitly has an 'any' type because expression of type
  '"TERBIT" | "DICABUT" | "AKTIF" | "NONAKTIF" | "KEDALUWARSA"' can't be used to index type ...
```

Status baru tidak dapat muncul di antarmuka tanpa label. Kesalahan itu tertangkap saat kompilasi, bukan sebagai lencana
kosong di layar.

## 3. Pohon Komponen

Halaman rincian kegiatan milik penerbit, `/dasbor/kegiatan/[id]`
([`page.tsx`](../../src/app/dasbor/kegiatan/[id]/page.tsx)). Komponen dan props di bawah dicocokkan dengan impor halaman
dan tanda tangan fungsi di `src/components/`.

```mermaid
flowchart TD
  P["DetailKegiatan (halaman, Server Component)"] --> N["Pemberitahuan<br/>kunci: string | string[] | undefined"]
  P --> K["KepalaHalaman<br/>judul: ReactNode; label?: string<br/>keterangan?, aksi?: ReactNode"]
  K --> TT["TautanTombol: Ubah kegiatan"]
  P --> T["TabelSertifikat (bila ada sertifikat)<br/>baris: BarisSertifikat[]<br/>tampilkanKegiatan?, tampilkanPenerbit?: boolean"]
  T --> L["Lencana<br/>status: StatusSertifikat | StatusKunci"]
  P --> KK["KeadaanKosong (bila belum ada)<br/>judul, keterangan: string; aksi?: ReactNode"]
  P --> H["FormHapus (bila belum ada sertifikat)<br/>aksi: Aksi; label: string; peringatan: ReactNode"]
  P --> FS["FormSertifikat (Client Component)<br/>aksi: (sebelum: KeadaanForm, data: FormData) =&gt; Promise&lt;KeadaanForm&gt;"]
  FS --> KT["KolomTeks ×2<br/>id, label: string; galat?: string; wajib?: boolean"]
  FS --> KP["KolomPilihan<br/>pilihan: { nilai: string; label: string }[]"]
  FS --> B["Tombol"]
```

| Komponen | Berkas | Props dan tipe |
|---|---|---|
| `Pemberitahuan` | `components/pemberitahuan.tsx` | `kunci: string \| string[] \| undefined` |
| `KepalaHalaman` | `components/kepala-halaman.tsx` | `label?: string; judul: ReactNode; keterangan?: ReactNode; aksi?: ReactNode` |
| `TabelSertifikat` | `components/tabel-sertifikat.tsx` | `baris: BarisSertifikat[]; tampilkanKegiatan?: boolean; tampilkanPenerbit?: boolean` |
| `Lencana` | `components/lencana.tsx` | `status: StatusSertifikat \| StatusKunci` |
| `KeadaanKosong` | `components/kepala-halaman.tsx` | `judul: string; keterangan: string; aksi?: ReactNode` |
| `FormHapus` | `components/form-tindakan.tsx` | `aksi: Aksi; label: string; peringatan: ReactNode` |
| `FormSertifikat` | `components/form-sertifikat.tsx` | `aksi: (sebelum: KeadaanForm, data: FormData) => Promise<KeadaanForm>` |
| `KolomTeks`, `KolomPilihan` | `components/ui/field.tsx` | `id`, `label`, `petunjuk?`, `galat?`, `wajib?`, ditambah atribut `<input>`/`<select>`; `KolomPilihan` juga `pilihan` |

### Demonstrasi B: prop wajib tidak dikirim

Baris `judul="Belum ada sertifikat"` dihapus dari `<KeadaanKosong>` di halaman ini ([`tsc-demo.txt`](bukti/modul-03/tsc-demo.txt)):

```text
src/app/dasbor/kegiatan/[id]/page.tsx(57,16): error TS2741: Property 'judul' is missing in type '{ keterangan: string; }'
  but required in type '{ judul: string; keterangan: string; aksi?: ReactNode; }'.
```

Sesudah dikembalikan, `git status --short src` kosong dan `tsc --noEmit` exit 0.

## 4. Props dan State

| | Props | State |
|---|---|---|
| Asal | Dikirim komponen induk | Disimpan komponen itu sendiri (`useState`, `useActionState`) |
| Diubah oleh komponen | Tidak; hanya dibaca | Ya, lewat fungsi setter |
| Pemicu render ulang | Induk memberi nilai baru | Setter dipanggil |

**Contoh props:** halaman memberi `baris={sertifikat}` dan `tampilkanKegiatan={false}` ke `TabelSertifikat`.
`TabelSertifikat` hanya menampilkan data itu dan tidak punya state.

**Contoh state:** `FormVerifikasiKode` (`components/form-verifikasi.tsx`) menyimpan dua state:

```tsx
const [kode, setKode] = useState(nilaiAwal);
const [galat, setGalat] = useState<string | null>(null);
```

Kode bergaya salah (`TERA-12`) diketik lalu dikirim ([`state-galat-kode.txt`](bukti/modul-03/state-galat-kode.txt)):

- `galat` berisi pesan format;
- kolom mendapat `aria-invalid="true"` dan `aria-describedby="kode-petunjuk kode-galat"`;
- tidak ada permintaan jaringan, dan URL tetap `/`.

Validasi format sepenuhnya di state komponen; server baru dihubungi untuk kode yang formatnya benar.

![Galat format pada FormVerifikasiKode](bukti/modul-03/state-galat-kode.png)

Hanya 12 dari 36 berkas `.tsx` yang ditandai `"use client"`: formulir, tombol akun, navigasi, dan pelapor vitals. Komponen
lain, termasuk `TabelSertifikat` dan `KepalaHalaman`, adalah Server Component tanpa state. Kode komponen itu tidak ikut dikirim ke peramban; yang dikirim hanya
HTML hasil rendernya, ditambah runtime React dan Next.js serta kode 12 komponen klien.

## 5. Daftar dan Atribut `key`

React memakai `key` untuk mencocokkan elemen daftar antara render sebelum dan sesudah. Dengan itu React tahu elemen mana
yang baru, dipindah, atau dihapus, sehingga state dan DOM tetap menempel pada item yang benar.

`TabelSertifikat` memakai id dari basis data:

```tsx
{baris.map((s) => (
  <tr key={s.id} className="border-b border-line">
```

Indeks larik kurang tepat karena indeks menunjukkan **posisi**, bukan identitas. Daftar sertifikat Tera diurutkan dari yang
terbaru, jadi sertifikat yang baru terbit masuk di posisi 0 dan semua indeks bergeser. Hal yang sama terjadi saat satu baris
dihapus atau saat halaman berikutnya dimuat (Modul 8). Dengan `key={indeks}`, React akan menganggap baris yang bergeser
sebagai baris lama yang isinya berubah.

**Demonstrasi C: `key` dihapus.** `key={l.nomor}` dihapus dari daftar langkah di beranda (`src/app/page.tsx`), lalu halaman
dimuat di `next dev` ([`key-konsol.txt`](bukti/modul-03/key-konsol.txt)). Peringatan muncul di dua tempat:

- **Konsol peramban:** `Each child in a list should have a unique "key" prop. … Check the top-level render call using <ol>.`
- **Log server:** pesan yang sama. Daftar itu ada di Server Component, jadi React juga memperingatkan saat render di server.

Sesudah `git checkout`, muat ulang tidak menghasilkan pesan baru.

Demonstrasi ini hanya membuktikan peringatan. Kerusakan nyata akibat indeks sebagai `key` (state baris berpindah ke baris
lain) membutuhkan daftar yang barisnya punya state, dan daftar seperti itu tidak ada di Tera. Bagian itu dijelaskan, tidak
didemonstrasikan.

## 6. `fetch()` dan Status 404

`fetch()` hanya menolak (reject) bila respons HTTP tidak diperoleh: jaringan putus, DNS gagal, koneksi ditolak, atau
dibatalkan. Respons 404 adalah respons yang berhasil diterima, jadi promise tetap resolve dengan `res.ok === false`.

Diuji terhadap build produksi lokal ([`fetch-404.txt`](bukti/modul-03/fetch-404.txt)):

```text
Halaman yang tidak ada: promise RESOLVE, res.status=404, res.ok=false, content-type=text/html; charset=utf-8
API tanpa sesi: promise RESOLVE, res.status=401, res.ok=false, content-type=application/problem+json
Port yang tidak didengar: promise REJECT, TypeError: fetch failed (cause: ECONNREFUSED)
```

Penanganannya: periksa `res.ok` (atau `res.status`) sendiri, lalu tangani kegagalan jaringan dengan `try/catch`. Pola ini
dipakai klien Pwned Passwords di [`src/lib/pwned.ts`](../../src/lib/pwned.ts):

```ts
try {
  const res = await (opsi.fetch ?? fetch)(`https://api.pwnedpasswords.com/range/${awalan}`, {
    headers: { "Add-Padding": "true", "User-Agent": "tera/0.3" },
    signal: AbortSignal.timeout(opsi.batasWaktuMs ?? 3000),
  });
  if (!res.ok) return { status: "tidak-tersedia" }; // 404, 500, ...
  // ... baca daftar sufiks
} catch {
  return { status: "tidak-tersedia" }; // jaringan putus, batas waktu
}
```

Untuk modul ini ditambahkan uji 404 eksplisit di `tests/unit/layanan-eksternal.test.ts`
([`fetch-uji-mutasi.txt`](bukti/modul-03/fetch-uji-mutasi.txt)). Uji ini lulus pada kode sekarang.

Ketika baris `if (!res.ok)` dihapus, uji 404 dan uji 503 gagal dengan `expected { status: 'aman' } to deeply equal
{ status: 'tidak-tersedia' }`. Tanpa pemeriksaan itu, body halaman 404 dibaca sebagai daftar sufiks kosong, sehingga kata
sandi apa pun dinyatakan **aman**. Pemeriksaan status bukan sekadar kerapian: tanpa itu, kegagalan layanan diam-diam menjadi
jawaban yang salah.

## 7. Bukti Pengujian

| Bukti | Hasil | Berkas |
|---|---|---|
| `tsc --noEmit`, `npm run lint`, `npm test` | exit 0, exit 0, 240/240 | [`periksa.txt`](bukti/modul-03/periksa.txt) |
| Demonstrasi A dan B (`tsc` menolak) | 2 + 1 galat, lalu exit 0 sesudah dikembalikan | [`tsc-demo.txt`](bukti/modul-03/tsc-demo.txt) |
| Demonstrasi C (peringatan `key`) | Peringatan di konsol dan log server | [`key-konsol.txt`](bukti/modul-03/key-konsol.txt) |
| State formulir | Galat dan atribut ARIA, tanpa permintaan jaringan | [`state-galat-kode.txt`](bukti/modul-03/state-galat-kode.txt), [`.png`](bukti/modul-03/state-galat-kode.png) |
| `fetch()` dan 404 | 404/401 resolve, port mati reject | [`fetch-404.txt`](bukti/modul-03/fetch-404.txt) |
| Uji 404 dan mutasinya | 12/12; tanpa `res.ok` 2 gagal | [`fetch-uji-mutasi.txt`](bukti/modul-03/fetch-uji-mutasi.txt) |

## 8. Penjelasan Keputusan Teknis

- **Union dari larik `as const`, bukan `enum` TypeScript.** Larik dapat dipakai saat runtime (Zod, `<select>`), dan tipenya
  diturunkan darinya. Satu daftar melayani tipe, validasi, dan tampilan. `enum` menghasilkan objek runtime tersendiri dan
  tetap perlu disalin ke Zod.
- **`Record<Union, …>` untuk peta label.** Tipe ini memaksa setiap anggota union punya entri (Demonstrasi A). Itu lebih kuat
  daripada objek biasa dengan akses `peta[status]`, yang diam-diam memberi `undefined`.
- **Props bertipe eksplisit di tanda tangan fungsi**, misalnya `{ judul: string; keterangan: string; aksi?: ReactNode }`.
  Prop yang lupa dikirim menjadi galat kompilasi (Demonstrasi B), bukan teks kosong di layar.
- **State hanya di komponen yang membutuhkannya.** Data dari server mengalir lewat props ke Server Component, sedangkan
  state lokal dipakai untuk interaksi seperti isi kolom dan pesan galat. Kode komponen yang dikirim ke peramban terbatas
  pada 12 berkas klien.
- **`key` dari id basis data.** Daftar Tera berubah urutan (terbaru di atas) dan dipaginasi, jadi posisi tidak stabil.
- **`fetch` selalu diperiksa `res.ok` dan dibungkus `try/catch`, dengan batas waktu `AbortSignal.timeout`.** Status yang
  tidak diperiksa mengubah kegagalan menjadi hasil yang salah (§6).

## 9. Kendala dan Penyelesaian

1. **PDF Modul 3 tidak tersedia.** Kerangka diturunkan dari Tugas Pendahuluan Modul 3 dan rubrik, lalu ditandai di kepala
   dokumen.
2. **Kerusakan akibat indeks sebagai `key` tidak dapat didemonstrasikan di Tera.** Tidak ada daftar dengan state per baris,
   jadi hanya peringatannya yang dibuktikan (§5).
3. **Uji klien Pwned Passwords belum mencakup 404**, hanya 503 dan gangguan jaringan. Uji 404 ditambahkan dan diperiksa
   dengan mutasi (§6).
4. **Membuktikan "sesudah dikembalikan".** Setiap demonstrasi mengubah kode sementara. Setiap berkas bukti mencatat
   `git status` dan `tsc` sesudah `git checkout`, supaya terlihat tidak ada perubahan yang tertinggal.

## 10. Catatan Pemanfaatan AI

| Alat | Perintah utama | Bagian yang digunakan | Cara memverifikasi |
|---|---|---|---|
| Claude Code (Claude Opus 5.5) | Permintaan pengguna (asli, bahasa Inggris): "Write it for all modul please, and draft the tugas pendahuluan" | Uji 404 di `layanan-eksternal.test.ts`, tiga demonstrasi dengan perubahan sementara, skrip `fetch-404.mjs` dan `tangkap-state.cjs`, teks dokumen ini. Pohon komponen berasal dari draf Tugas Pendahuluan Modul 3 lalu dicocokkan ulang dengan kode. Tipe domain dan komponen dibuat pada milestone sebelumnya (lihat `AI_LOG.md`). | Setiap galat `tsc`, peringatan React, dan keluaran `fetch` disalin dari berkas bukti hasil run hari ini. Setiap perubahan sementara dikembalikan dengan `git checkout`, lalu `git status` dan `tsc` diperiksa. Uji 404 diperiksa dengan mutasi (gagal tanpa `res.ok`). Props di tabel §3 dicocokkan dengan tanda tangan fungsi di `src/components/`. |
