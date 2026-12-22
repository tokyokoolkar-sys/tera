# Dokumen Teknis Modul 7 — Debugging dan Telaah Kode

Nama/NIM     : [perlu diisi]
Repositori   : https://github.com/tokyokoolkar-sys/tera
Pull request : [perlu diisi: tautan PR dari branch `praktikum/modul-07` ke `main`]

Ditulis 22 Desember 2026 untuk Tera (produk praktikum sejak pergantian proyek; Dokumen Teknis Modul 7 belum
pernah dikumpulkan). Modul memakai entitas `Item`/`Ulasan`; padanannya di Tera:

| Modul | Tera |
|---|---|
| `Item` | `Kegiatan` (`prisma/schema.prisma`) |
| `Ulasan` (relasi `itemId`) | `Sertifikat` (relasi `kegiatanId`, `onDelete: Restrict`) |
| `/katalog`, `/katalog/[id]` | `/dasbor`, `/dasbor/kegiatan/[id]` |
| aturan "hapus item berulasan" | aturan "hapus kegiatan bersertifikat" |

Ketiga galat di bawah adalah galat nyata Tera, bukan galat yang ditanam: satu ditemukan saat menulis Dokumen
Teknis Modul 5 (kasus 15), dua ditemukan saat menelusuri jalur galat untuk modul ini. Bukti di
[`bukti/modul-07/`](bukti/modul-07/).

## 1. Lingkungan dan Konfigurasi Debugger

- Node.js **v26.12.1**, Next.js **16.5.3** (Turbopack), React **19.3.1**, Prisma **7.10.1** dengan
  `@prisma/adapter-pg`, Zod **4.6.7**, PostgreSQL **18.7** (Docker), peramban **Chrome 159.0.8154.110**
  (lewat Playwright 1.66, `channel: "chrome"`).
- Branch `praktikum/modul-07` dibuat dari `main` pada **`c1eea64`**; commit pertama di branch: **`ce93f59`**.

**`.vscode/launch.json`** (dibagikan lewat pengecualian `!.vscode/launch.json` di `.gitignore`; pengaturan editor
lain tetap diabaikan). Tiga konfigurasi pertama mengikuti panduan debugging Next.js 16.5 yang terpasang di
`node_modules/next/dist/docs/app/guides/debugging.md`; Edge diganti Chrome.

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Next.js: debug server-side",
      "type": "node-terminal",
      "request": "launch",
      "command": "npm run dev -- --inspect",
      "env": { "TERA_LOG_PRISMA": "1" }
    },
    {
      "name": "Next.js: debug client-side",
      "type": "chrome",
      "request": "launch",
      "url": "http://localhost:3000",
      "webRoot": "${workspaceFolder}"
    },
    {
      "name": "Next.js: debug full stack",
      "type": "node",
      "request": "launch",
      "program": "${workspaceFolder}/node_modules/next/dist/bin/next",
      "args": ["dev"],
      "runtimeArgs": ["--inspect"],
      "skipFiles": ["<node_internals>/**"],
      "env": { "TERA_LOG_PRISMA": "1" },
      "serverReadyAction": {
        "action": "debugWithChrome",
        "killOnServerStop": true,
        "pattern": "- Local:.+(https?://.+)",
        "uriFormat": "%s",
        "webRoot": "${workspaceFolder}"
      }
    },
    {
      "name": "Vitest: berkas yang sedang dibuka",
      "type": "node",
      "request": "launch",
      "program": "${workspaceFolder}/node_modules/vitest/vitest.mjs",
      "args": ["run", "${relativeFile}"],
      "console": "integratedTerminal",
      "skipFiles": ["<node_internals>/**"]
    }
  ]
}
```

**Konfigurasi log Prisma** (`src/lib/db.ts`):

```ts
/**
 * TERA_LOG_PRISMA=1 mencetak setiap kueri SQL beserta durasinya ke konsol server, untuk penelusuran galat
 * saat pengembangan. Diabaikan di produksi: log kueri dapat memuat nilai parameter dan memperlambat respons.
 */
function levelLog(): Prisma.LogLevel[] {
  const rinci = process.env.TERA_LOG_PRISMA === "1" && process.env.NODE_ENV !== "production";
  return rinci ? ["query", "info", "warn", "error"] : ["warn", "error"];
}
// new PrismaClient({ adapter: new PrismaPg({ connectionString }), log: levelLog() })
```

Bukti keduanya bekerja ([`debugger-dan-log-prisma.txt`](bukti/modul-07/debugger-dan-log-prisma.txt)), dengan
server dijalankan seperti konfigurasi pertama (`TERA_LOG_PRISMA=1 npm run dev -- --inspect`):

```
Debugger listening on ws://127.0.0.1:9229/<id>
- Debugger port: 9229
 GET /verifikasi/{kode} 200 in 521ms
prisma:query SELECT "public"."sertifikat"."id", … FROM "public"."sertifikat" WHERE ("public"."sertifikat"."kode" = $1 AND 1=1) LIMIT $2 OFFSET $3
prisma:query SELECT "public"."kunci_tanda"."id", … FROM "public"."kunci_tanda" WHERE ("public"."kunci_tanda"."id" = $1 AND 1=1) LIMIT $2 OFFSET $3
```

Log kueri hanya mencetak placeholder `$1`, bukan nilai parameternya.

**Debugger berhenti di Server Component.** Breakpoint dipasang lewat Chrome DevTools Protocol (protokol yang sama
dengan yang dipakai VS Code) pada baris `periksaKode(sumberVerifikasi, dekodeSegmen(kode))` di
`src/app/verifikasi/[kode]/page.tsx`, lalu halaman diminta:

```
BERHENTI: other | fungsi: HalamanHasil | lokasi: [root-of-the-server]__03znid1_yb3j3._.js 52:628
tumpukan panggilan: HalamanHasil
cakupan local: params=Proxy(Promise)
Debug Console> typeof kode === 'string' ? kode.length + ' karakter, awalan ' + kode.slice(0, 5) : typeof kode
  -> 24 karakter, awalan TERA-
Debugger.resume -> dilanjutkan; status HTTP: 200
```

`HalamanHasil` adalah Server Component (fungsi `async`, tanpa `"use client"`); `params` berupa `Promise` sesuai
Next.js 16. Tangkapan layar VS Code yang berhenti di breakpoint yang sama: **[perlu diisi]** (diambil manual
dengan konfigurasi "Next.js: debug server-side").

## 2. Daftar Galat

| No | Issue | Gejala | Lapisan | Akar penyebab | Commit perbaikan |
|----|-------|--------|---------|---------------|------------------|
| 1 | [perlu diisi: #] Galat tak terduga menampilkan halaman bawaan berbahasa Inggris | Basis data tidak terjangkau → "This page couldn’t load", tanpa kepala halaman, navigasi, atau jalan kembali | Batas galat App Router | Tidak ada `error.tsx`; galat yang dilempar ulang Server Action/Server Component jatuh ke halaman galat bawaan | `2b4f6b9` |
| 2 | [perlu diisi: #] Hapus kegiatan serentak dengan penerbitan sertifikat berakhir di halaman galat | Kegiatan tidak terhapus (benar), tetapi pengguna mendapat halaman galat, bukan pesan "masih memiliki sertifikat" | Lapisan layanan + batasan FK PostgreSQL | Hitung-lalu-hapus dalam dua kueri; DELETE yang ditolak FK (`P2003`) bukan `GalatLayanan`, jadi dilempar ke batas galat | `d8dc2d7` |
| 3 | [perlu diisi: #] Galat urutan tanggal tersembunyi saat kolom lain salah | Empat kolom salah, hanya tiga galat tampil; galat tanggal baru muncul setelah kolom lain diperbaiki | Skema validasi (Zod) | Zod 4 melewati `refine` tingkat objek bila ada isu yang menghentikan parsing (kolom wajib kosong) | `c9bc249` |

Kolom Issue diisi nomor issue GitHub setelah issue dibuat dari teks "Langkah reproduksi" di §3.

## 3. Catatan Penelusuran

### 3.1 Galat 1 — galat tak terduga menampilkan halaman bawaan

**Langkah reproduksi (teks issue):**

1. Bangun aplikasi (`npm run build`), lalu jalankan `next start -p 3200` dengan
   `DATABASE_URL=postgresql://tera:tidak-dipakai@127.0.0.1:5999/tera` (port tanpa server basis data).
2. Buka `http://localhost:3200/verifikasi/{kode}` untuk kode sertifikat mana pun.
3. Ulangi lewat navigasi klien: buka `/verifikasi`, isi kode, tekan **Periksa keaslian**.

Diharapkan: halaman galat Tera berbahasa Indonesia dengan jalan kembali. Aktual: halaman bawaan Next.js.

**Bukti sebelum perbaikan** (build `c1eea64`; [`galat-sebelum.json`](bukti/modul-07/galat-sebelum.json)):

```
muat langsung   : HTTP 500, h1 "This page couldn’t load"
                  "A server error occurred. Reload to try again.  Reload  ERROR 1128007234"
navigasi klien  : 200 GET /verifikasi/{kode}?_rsc=…  → teks yang sama
Network (konsol): Failed to load resource: the server responded with a status of 500
tombol "Coba lagi": 0
```

![Sebelum: halaman bawaan Next.js](bukti/modul-07/galat-sebelum.png)

Stack trace server ([`galat-sebelum-log.txt`](bukti/modul-07/galat-sebelum-log.txt), jalur disamarkan):

```
⨯ PrismaClientKnownRequestError:
Invalid `prisma.sertifikat.findUnique()` invocation:
Can't reach database server at 127.0.0.1:5999
    at vn.handleRequestError (<repo>\node_modules\@prisma\client\runtime\client.js:65:8640)
    …
    at async a.s.status (<repo>\.next\server\chunks\ssr\src_lib_19tgjkkyiwro3._.js:1:2396)
  code: 'P1001',
  meta: { modelName: 'Sertifikat', driverAdapterError: DatabaseNotReachable … },
  digest: '1128007234'
```

Penelusuran: `ERROR 1128007234` di halaman sama dengan `digest` di log server, jadi halaman itu adalah batas galat
bawaan Next.js untuk galat Server Component. Di `src/app` tidak ada `error.tsx` maupun `global-error.tsx`
(`find src -name "error.tsx"` kosong), sehingga tidak ada batas galat milik aplikasi di bawah layout akar.

**Akar penyebab dan perbaikan** (`2b4f6b9`). Server Action dan lapisan layanan sudah benar melempar ulang galat
tak terduga (§4.4), tetapi tujuan lemparannya belum ada. Ditambahkan `src/app/error.tsx` (Client Component,
prop `error: unknown` dan `retry`, sesuai `file-conventions/error.md` Next.js 16.5, yang menjadikan `retry`
stabil sejak 16.3) dan `src/app/global-error.tsx` sebagai cadangan bila layout akar sendiri gagal:

```tsx
export default function GalatHalaman({ error, retry }: { error: unknown; retry: () => void }) {
  const kode = kodeGalat(error); // error.digest bila ada; di produksi pesan asli tidak dikirim ke klien
  return (
    <div className="mx-auto max-w-2xl px-5 py-16">
      <h1 className="mt-3 font-serif text-4xl">Halaman ini gagal dimuat</h1>
      <p className="mt-4 text-muted">Terjadi galat di server saat menyiapkan halaman. Data Anda tidak berubah. …</p>
      {kode ? <p className="mt-6 font-mono text-sm">Kode galat: <span className="select-all">{kode}</span></p> : null}
      <Tombol type="button" onClick={() => retry()}>Coba lagi</Tombol>
      <TautanTombol href="/" varian="garis">Kembali ke beranda</TautanTombol>
    </div>
  );
}
```

**Bukti sesudah perbaikan**: langkah yang sama diulang 5 kali (muat langsung dan navigasi klien), 5 dari 5
menampilkan halaman galat Tera di dalam layout (kepala dan kaki halaman tetap ada), kode galat `1128007234` sama
dengan log server, dan tombol "Coba lagi" tersedia ([`galat-sesudah.json`](bukti/modul-07/galat-sesudah.json)).
Status HTTP tetap 500, sesuai untuk galat server.

![Sesudah: halaman galat Tera](bukti/modul-07/galat-sesudah.png)

Yang belum diuji: "Coba lagi" yang berhasil setelah basis data pulih (server uji sengaja tidak pernah tersambung).

### 3.2 Galat 2 — hapus kegiatan serentak dengan penerbitan sertifikat

**Langkah reproduksi (teks issue):**

1. Sebagai penerbit, buat kegiatan baru tanpa sertifikat.
2. Buka halaman kegiatan itu di dua tab. Di tab A, klik **Hapus kegiatan** (konfirmasi terbuka).
3. Di tab B (atau lewat `POST /api/v1/kegiatan/{id}/sertifikat`), terbitkan satu sertifikat.
4. Tepat setelah `hapusKegiatan` menghitung sertifikat dan sebelum `DELETE` berjalan, permintaan tab B selesai.

Diharapkan: pesan "Kegiatan masih memiliki 1 sertifikat…". Aktual: halaman galat (galat basis data dilempar).

Langkah 4 bergantung pada waktu sehingga tidak dapat diulang secara andal dengan tangan. Kasus 14 Dokumen Teknis
Modul 5 (sertifikat terbit sebelum tombol konfirmasi ditekan) tidak memicunya karena hitungan dilakukan setelah
tombol ditekan. Untuk reproduksi yang pasti, uji integrasi menyisipkan penerbitan tepat sebelum `DELETE` dengan
`vi.spyOn(db.kegiatan, "delete")`:

```ts
const sela = vi.spyOn(db.kegiatan, "delete").mockImplementationOnce(async (argumen) => {
  await terbitkanSertifikat(andi, k.id, CITRA); // permintaan "serentak"
  return hapusAsli(argumen);
});
await expect(hapusKegiatan(andi.id, k.id)).rejects.toMatchObject({ jenis: "KONFLIK", message: "Kegiatan masih memiliki 1 sertifikat. …" });
```

**Bukti sebelum perbaikan** (layanan di `2b4f6b9`; [`hapus-serentak-merah.txt`](bukti/modul-07/hapus-serentak-merah.txt)):

```
prisma:error Invalid `prisma.kegiatan.delete()` invocation:
Foreign key constraint violated on the constraint: `sertifikat_kegiatanId_fkey`
 FAIL  |integrasi| tests/integrasi/kegiatan.test.ts > CRUD kegiatan > sertifikat yang terbit di antara pemeriksaan dan penghapusan → KONFLIK, bukan galat basis data
AssertionError: expected PrismaClientKnownRequestError{ …(7) } to match object { jenis: 'KONFLIK', …(1) }
+   "code": "P2003",
+         "kind": "RestrictViolation",
+         "originalCode": "23001",
+         "originalMessage": "update or delete on table \"kegiatan\" violates RESTRICT setting of foreign key constraint \"sertifikat_kegiatanId_fkey\" on table \"sertifikat\"",
 ❯ tests/integrasi/kegiatan.test.ts:63:49
```

Penelusuran: data tetap benar (batasan FK menolak penghapusan, kegiatan masih 1), jadi masalahnya bukan integritas
melainkan **klasifikasi galat**. `hapusKegiatan` memeriksa `kegiatan._count.sertifikat` lalu menjalankan `DELETE`
pada kueri terpisah; di antaranya tidak ada kunci. Galat `P2003` yang muncul bukan `GalatLayanan`, sehingga
`dariGalat` di Server Action melemparnya ulang (perilaku yang benar untuk galat tak terduga) dan pengguna melihat
halaman galat (§3.1) untuk kondisi yang sebenarnya aturan bisnis biasa.

**Akar penyebab dan perbaikan** (`d8dc2d7`). Pemeriksaan di aplikasi tidak dapat menjadi penjaga tunggal untuk
keadaan yang dapat berubah di antara dua kueri; penjaganya adalah basis data. Hitungan awal dipertahankan untuk
pesan yang jelas pada kasus biasa, dan pelanggaran FK diterjemahkan ke galat yang sama:

```ts
export async function hapusKegiatan(penerbitId: string, id: string): Promise<void> {
  const kegiatan = await ambilKegiatan(penerbitId, id);
  if (kegiatan._count.sertifikat > 0) throw masihPunyaSertifikat(kegiatan._count.sertifikat);
  try {
    await db.kegiatan.delete({ where: { id: kegiatan.id } });
  } catch (galat) {
    if (galat instanceof Prisma.PrismaClientKnownRequestError && galat.code === "P2003") {
      throw masihPunyaSertifikat(await db.sertifikat.count({ where: { kegiatanId: kegiatan.id } }));
    }
    throw galat; // galat basis data lain tetap tak terduga
  }
}
```

**Bukti sesudah perbaikan**: uji yang sama diulang 5 kali, 5 dari 5 lulus
([`hapus-serentak-hijau.txt`](bukti/modul-07/hapus-serentak-hijau.txt)); seluruh uji `npm test` 195/195 lulus.

### 3.3 Galat 3 — galat urutan tanggal tersembunyi

**Langkah reproduksi (teks issue):**

1. Masuk sebagai penerbit, buka `/dasbor/kegiatan/baru`.
2. Isi nama "Abcd", biarkan kategori "Pilih…", isi lokasi dengan tiga spasi, tanggal mulai 30-12-2026, tanggal
   selesai 29-12-2026.
3. Klik **Simpan kegiatan**.

Diharapkan: galat di empat kolom. Aktual: galat di nama, kategori, dan lokasi saja; galat tanggal selesai baru
muncul setelah ketiga kolom lain diperbaiki dan formulir dikirim ulang.

**Bukti sebelum perbaikan.** Kasus 15 Dokumen Teknis Modul 5 (build produksi, `c1eea64`):

![Sebelum: tiga galat, tanggal selesai tanpa galat](bukti/modul-07/urutan-tanggal-sebelum.png)

Uji unit yang ditulis lebih dulu, dijalankan pada skema lama
([`urutan-tanggal-merah.txt`](bukti/modul-07/urutan-tanggal-merah.txt)):

```
× galat urutan tanggal tetap dilaporkan walau kolom lain juga salah
    {
      "kategori": "Kategori wajib dipilih",
      "lokasi": "Lokasi wajib diisi",
      "nama": "Nama kegiatan minimal 5 karakter",
-     "tanggalSelesai": "Tanggal selesai tidak boleh sebelum tanggal mulai",
    }
× urutan tanggal tidak dibandingkan bila salah satu tanggal tidak sah
      [ "tanggalMulai", "Tanggal harus berformat YYYY-MM-DD" ],
+     [ "tanggalSelesai", …
✓ PATCH sebagian: urutan tetap diperiksa walau kolom lain salah
Tests  2 failed | 18 passed (20)
```

Penelusuran: dugaan pertama di Dokumen Teknis Modul 5 adalah "`refine` hanya berjalan bila semua kolom lulus".
Uji ketiga membantahnya: dengan nama terlalu pendek saja, `refine` tetap berjalan dan galat tanggal muncul. Yang
membedakan adalah jenis isu. Kolom wajib yang tidak dikirim (`kategori`, `lokasi` → `undefined` dari
`ambilField`) menghasilkan isu `invalid_type` yang **menghentikan** parsing, dan Zod 4 secara bawaan melewati
pemeriksaan tingkat objek setelah isu seperti itu (dokumentasi tipe `when` di `zod/v4/core/checks.d.ts`: *"By
default, it is skipped if prior parsing produced aborting issues"*). Sebaliknya, isu format tanggal tidak
menghentikan, sehingga tanggal yang formatnya salah tetap dibandingkan sebagai string (kegagalan uji kedua).

**Akar penyebab dan perbaikan** (`c9bc249`). Perilaku `refine` bergantung pada kolom lain yang sebenarnya tidak
relevan dengan aturan urutan tanggal. Opsi `when` membuat syaratnya eksplisit: periksa urutan selama kedua kolom
tanggal tidak punya isu, apa pun keadaan kolom lain.

```ts
const KOLOM_TANGGAL = new Set<PropertyKey>(["tanggalMulai", "tanggalSelesai"]);

function tanggalSiapDibandingkan(payload: z.core.ParsePayload): boolean {
  return payload.issues.every((isu) => {
    const kolom = isu.path?.[0];
    return kolom !== undefined && !KOLOM_TANGGAL.has(kolom);
  });
}

const pesanUrutan = {
  message: "Tanggal selesai tidak boleh sebelum tanggal mulai",
  path: ["tanggalSelesai"],
  when: tanggalSiapDibandingkan,
};
// kegiatanBuatSchema = dasar.refine(urutanTanggalBenar, pesanUrutan); kegiatanUbahSchema memakai pesanUrutan yang sama
```

Isu tanpa jalur (masukan bukan objek, kunci asing pada `strictObject`) juga membuat `when` bernilai `false`,
sehingga fungsi pembanding tidak pernah menerima nilai yang bukan objek.

**Bukti sesudah perbaikan**: tiga uji unit lulus (122/122 uji unit); formulir di build produksi lokal diulang 5
kali, 5 dari 5 menampilkan empat galat kolom ([`urutan-tanggal-sesudah.json`](bukti/modul-07/urutan-tanggal-sesudah.json)).
Basis data pengembangan tidak berubah (3 kegiatan, 7 sertifikat sebelum dan sesudah).

![Sesudah: empat galat kolom](bukti/modul-07/urutan-tanggal-sesudah.png)

## 4. Keputusan Teknis

### 4.1 `z.stringbool()` dibanding alternatif lain

Formulir Tera saat ini tidak punya kolom boolean (`grep -rn 'type="checkbox"' src` kosong; pilihan memakai
`<select>` dengan `z.enum`), jadi galat `z.coerce.boolean()` modul tidak muncul di Tera. Masalah yang sama
(string menjadi boolean) ada pada variabel lingkungan, dan Tera menanganinya dengan perbandingan eksplisit:
`process.env.TERA_UJI !== "1"`, `TERA_HIBP === "nonaktif"`, `TERA_LOG_PRISMA === "1"`, bukan
`Boolean(process.env.X)` yang membuat `"0"` dan `"false"` bernilai `true`.

Bila kolom boolean ditambahkan (mis. "kirim email notifikasi"), pilihannya `z.stringbool()`:

| Alternatif | Kelemahan |
|---|---|
| `z.coerce.boolean()` | `Boolean("false") === true`; setiap string tidak kosong menjadi `true` |
| `formData.get("x") === "on"` di Server Action | Benar, tetapi aturan keluar dari skema bersama, sehingga Route Handler `/api/v1` dapat berbeda aturan |
| `z.enum(["true","false"]).transform(…)` | Benar, tetapi lebih panjang dan nilai checkbox HTML (`"on"`) harus ditangani sendiri |
| **`z.stringbool()`** | Aturan tetap di skema; `"true"`/`"1"`/`"on"`/… → `true`, `"false"`/`"0"`/`"off"`/… → `false`, nilai lain menjadi galat validasi |

Satu hal tetap perlu diingat: checkbox yang tidak dicentang tidak dikirim sama sekali, sehingga kolomnya perlu
`.optional()` atau nilai bawaan, bukan mengandalkan string `"false"`.

### 4.2 Aturan hapus kegiatan bersertifikat: transaksi, `Cascade`, atau tolak

Tera memakai **tolak**: `onDelete: Restrict` di skema Prisma ditambah pesan KONFLIK di lapisan layanan.

- **`Cascade`** menghapus sertifikat ikut serta. Sertifikat Tera adalah dokumen bertanda tangan yang sudah
  dibagikan ke penerima dan diperiksa pihak ketiga (HRD, panitia beasiswa). Bila baris sertifikat hilang,
  verifikasi kode yang sah tiba-tiba menjawab "Kode ini tidak terdaftar di Tera.", hasil yang sama dengan
  sertifikat palsu. Satu klik pada kegiatan yang salah akan membatalkan bukti milik orang lain tanpa jejak.
- **Transaksi** (`deleteMany` sertifikat lalu `delete` kegiatan) menyelesaikan masalah teknis secara atomik,
  tetapi akibatnya sama dengan `Cascade`. Transaksi tepat dipakai bila aturan produknya memang "hapus beserta
  anaknya"; aturan Tera tidak demikian.
- **Tolak** memaksa penerbit melakukan langkah sadar: mencabut sertifikat (status DICABUT tetap dapat
  diverifikasi sebagai "asli, tetapi sudah dicabut") atau menghapus sertifikat yang salah terbit satu per satu,
  baru kemudian kegiatannya.

Galat 2 menambah satu alasan memilih penegakan di basis data: aturan yang hanya diperiksa di aplikasi dapat
dilanggar oleh dua permintaan serentak, sedangkan `Restrict` tidak. Aplikasi bertugas menerjemahkan penolakan
basis data menjadi pesan yang sama (§3.2).

### 4.3 Nilai turunan saat render dibanding `useEffect`

Tera tidak memakai `useEffect` sama sekali (`grep -rn useEffect src` kosong, termasuk di `error.tsx`). Nilai
turunan dihitung saat render atau saat kejadian:

- `sibuk` di `form-berkas.tsx` berasal dari `useTransition()`, bukan state terpisah yang disalin dari status
  permintaan.
- Kode sertifikat dinormalkan saat dikirim (`normalkanKode(kode)` di `form-verifikasi.tsx`), bukan disimpan
  sebagai state kedua yang harus disinkronkan dengan isian.
- `kodeGalat(error)` di `error.tsx` dihitung dari prop setiap render.
- Satu-satunya konversi yang disimpan, `sejakIso` di `FormCabutKunci`, ditulis di handler `onChange` (kejadian),
  bukan di efek yang mengamati state lain.

State yang disalin lewat `useEffect` menciptakan dua sumber kebenaran yang dapat berbeda selama satu render, dan
menambah render ekstra. `useEffect` dicadangkan untuk menyinkronkan sistem di luar React (langganan, DOM pihak
ketiga), dan Tera belum membutuhkannya.

### 4.4 Kapan galat ditangani di Server Action dan kapan diteruskan ke `error.tsx`

Aturannya: **pesan formulir untuk kesalahan yang dapat diperbaiki pengguna; exception untuk yang tidak.**

- Ditangani di Server Action (dikembalikan sebagai `KeadaanForm`): galat validasi Zod, dan `GalatLayanan`
  (VALIDASI, TIDAK_DITEMUKAN, KONFLIK) yang punya tindakan jelas bagi pengguna, mis. "hapus sertifikatnya dulu".
- Diteruskan ke `error.tsx`: basis data tidak terjangkau, galat Prisma yang tidak diterjemahkan, bug. Pengguna
  tidak dapat memperbaikinya dengan mengubah isian, dan mengubahnya menjadi "Gagal menyimpan." hanya
  menyembunyikan kegagalan dari log dan dari pengelola. `error.tsx` menampilkan `digest` agar laporan pengguna
  dapat dicocokkan dengan log server (§3.1).

Penegakannya di kode adalah `dariGalat`, yang hanya mengubah `GalatLayanan` dan melempar ulang yang lain. Galat 2
menunjukkan batasnya: galat basis data yang sebenarnya mewakili aturan bisnis harus diterjemahkan di lapisan
layanan menjadi `GalatLayanan`, bukan ditangkap umum di Server Action.

Pemeriksaan otomatis atas kesepuluh Server Action di `src/app/dasbor/aksi.ts` (AST TypeScript;
[`cek-redirect.txt`](bukti/modul-07/cek-redirect.txt)):

| Aksi | `wajibPenerbit` di baris pertama | `redirect` | `redirect` di dalam `try` | `catch` | `catch` → `dariGalat` |
|---|---|---:|---:|---:|---:|
| buatKegiatanAksi | ya | 1 | 0 | 1 | 1 |
| ubahKegiatanAksi | ya | 1 | 0 | 1 | 1 |
| hapusKegiatanAksi | ya | 1 | 0 | 1 | 1 |
| terbitkanAksi | ya | 0 | 0 | 1 | 1 |
| koreksiAksi | ya | 1 | 0 | 1 | 1 |
| cabutAksi | ya | 1 | 0 | 1 | 1 |
| hapusSertifikatAksi | ya | 1 | 0 | 1 | 1 |
| kirimUlangNotifikasiAksi | ya | 0 | 0 | 1 | 1 |
| rotasiKunciAksi | ya | 1 | 0 | 0 | 0 |
| cabutKunciAksi | ya | 1 | 0 | 1 | 1 |

Tidak ada `redirect()` di dalam `try` (ia bekerja dengan melempar galat khusus Next.js yang akan tertangkap
`catch`), dan tidak ada `catch` yang menelan galat. `rotasiKunciAksi` tidak punya `try` karena `rotasiKunci` tidak
melempar `GalatLayanan`; semua galatnya tak terduga dan langsung ke `error.tsx`.

## 5. Telaah Kode

**Komentar yang saya berikan pada PR pasangan** (minimal tiga): **[perlu diisi]**, diisi dari sesi telaah:

| Baris | Kategori | Masalah | Perbaikan |
|---|---|---|---|
| [perlu diisi] | [perlu diisi] | [perlu diisi] | [perlu diisi] |

Tautan PR pasangan: **[perlu diisi]**.

**Komentar yang saya terima** (diterapkan atau ditolak, beserta alasan): **[perlu diisi]**.

**Telaah mandiri sebelum PR dibuka.** Ini bukan pengganti telaah pasangan; temuan yang muncul saat menelusuri
branch ini dan belum diperbaiki:

| Letak | Kategori | Masalah | Rencana |
|---|---|---|---|
| `src/lib/layanan/kunci.ts` `rotasiKunci` | Konkurensi | Dua rotasi serentak (dua tab) kemungkinan sama-sama menyisipkan kunci AKTIF; indeks unik parsial menolak yang kedua (`P2002`) dan pengguna melihat halaman galat. Belum direproduksi | Uji integrasi dengan dua rotasi paralel; bila terbukti, terjemahkan `P2002` seperti `kunciAktifUntukTanda` |
| `src/app/error.tsx` | Observabilitas | Galat sisi klien (bukan dari server) tidak membawa `digest`, jadi tidak ada kode untuk dilaporkan | Catat galat klien ke endpoint log bila pelaporan galat ditambahkan |
| `src/lib/layanan/kegiatan.ts` `hapusKegiatan` | Kejelasan | Hitungan awal dan penanganan `P2003` sama-sama menghasilkan KONFLIK; pembaca dapat mengira hitungan awal adalah penjaga | Komentar JSDoc sudah menjelaskan bahwa penjaganya batasan FK |

## 6. Kendala dan Penyelesaian

| Kendala | Penyelesaian |
|---|---|
| `.vscode/` diabaikan seluruhnya di `.gitignore`, padahal `launch.json` adalah keluaran modul. Pola direktori `.vscode/` tidak dapat dikecualikan per berkas | Diganti `.vscode/*` + `!.vscode/launch.json`; `git check-ignore -v` memastikan `launch.json` ikut, `settings.json` tetap diabaikan |
| `next dev --inspect` mencetak "Starting inspector on 127.0.0.1:9229 failed: address already in use" | Pesan itu dari proses anak; `GET /json/list` menunjukkan target di 9229 adalah `start-server` yang menjalankan kode aplikasi, dan breakpoint di Server Component berhenti di sana |
| Percobaan pertama memasang breakpoint mencari kode halaman di `.next/dev/server/app/verifikasi/[kode]/page.js` dan tidak menemukannya | Turbopack menaruh kode halaman di chunk `[root-of-the-server]__….js`; pencarian diperluas ke semua chunk server dan dicocokkan dengan teks baris sumber. VS Code melakukan pemetaan ini otomatis lewat source map |
| Galat 2 bergantung pada urutan waktu dua permintaan dan tidak dapat diulang dengan tangan | Urutan disisipkan secara deterministik dengan `vi.spyOn` pada `db.kegiatan.delete`, sehingga uji merah atau hijau setiap kali |
| Dugaan awal penyebab galat 3 ("refine menunggu semua kolom lulus", dari Dokumen Teknis Modul 5) ternyata keliru | Uji PATCH dengan nama terlalu pendek lulus sebelum perbaikan; penyebab dipersempit ke isu yang menghentikan parsing, dikonfirmasi dari tipe `when` di Zod 4.6.7 |
| Reproduksi galat 1 tidak boleh mengganggu basis data pengembangan | Server kedua di port 3200 dengan `DATABASE_URL` ke port kosong; basis data dan kontainer tidak disentuh |

## 7. Catatan Pemanfaatan AI

| Alat | Perintah utama | Bagian yang dihasilkan AI | Galat yang ditemukan dan perubahan | Cara memverifikasi |
|---|---|---|---|---|
| Claude Code (Claude Opus 5.5) | Permintaan pengguna (asli, bahasa Inggris): "Write it for all modul please, and draft the tugas pendahuluan" | `error.tsx`, `global-error.tsx`, `.vscode/launch.json`, `levelLog()` di `db.ts`, perbaikan `hapusKegiatan` dan `pesanUrutan`, uji baru, skrip bukti (CDP, Playwright, pemeriksa AST; di luar repositori), dan teks dokumen ini | Dugaan awal galat 3 dikoreksi oleh uji yang ditulis lebih dulu; percobaan pertama breakpoint gagal (lihat §6); asersi `!` di `tanggalSiapDibandingkan` diganti pemeriksaan eksplisit | Setiap galat: uji merah sebelum perbaikan dan hijau sesudahnya, reproduksi ulang 5 kali; `npm run typecheck` dan `npm run lint` bersih; `npm test` 195/195; E2E dijalankan sebelum push |
