import { z } from "zod";
import { masalah } from "@/lib/api/masalah";
import { bacaJson, rute } from "@/lib/api/rute";
import { catatMetrik } from "@/lib/log";
import { NAMA_VITAL, POLA_RUTE } from "@/lib/vitals";

// Penerima laporan web-vital dari peramban (Modul 14). Ini jalur tulis tanpa autentikasi, jadi:
// - body dibatasi 512 byte (laporan sah sekitar 100 byte) dan divalidasi ketat: objek ketat, enum, angka terbatas;
// - rute hanya diterima sebagai pola (POLA_RUTE), sehingga kode sertifikat atau id tidak pernah masuk log;
// - pemeriksaan Origin dari rute() menolak kiriman dari situs lain;
// - jumlah laporan yang dicatat dibatasi per proses per menit. IP klien tidak dapat dipercaya tanpa reverse proxy
//   tepercaya (lihat src/lib/batas-masuk.ts), jadi batasnya global, bukan per klien. Risiko sisa: satu klien dapat
//   menghabiskan jatah satu menit sehingga laporan pengguna lain pada menit itu terbuang (docs/praktikum/modul-14.md).

export const UKURAN_LAPORAN_MAKS = 512;
export const BATAS_LAPORAN_PER_MENIT = 300;

const laporanSchema = z.strictObject({
  nama: z.enum(NAMA_VITAL),
  nilai: z.number().finite().min(0).max(600_000),
  rating: z.enum(["good", "needs-improvement", "poor"]),
  rute: z.enum(POLA_RUTE),
  // navigationType web-vitals ("navigate", "back-forward-cache", "soft-navigation", ...). Bentuknya yang dibatasi,
  // bukan daftar nilainya: daftar tetap akan membuang semua laporan begitu versi web-vitals menambah nilai baru
  // (ini terjadi: versi yang dibundel Next 16.5 mengirim "soft-navigation", yang tidak ada di daftar awal).
  navigasi: z
    .string()
    .regex(/^[a-z-]{1,32}$/)
    .optional(),
});

let jendela = { mulai: 0, jumlah: 0 };

function masihDalamBatas(sekarang: number): boolean {
  // Jam yang mundur (koreksi NTP) juga memulai jendela baru; tanpa itu jendela tidak pernah berakhir.
  if (sekarang < jendela.mulai || sekarang - jendela.mulai >= 60_000) jendela = { mulai: sekarang, jumlah: 0 };
  jendela.jumlah += 1;
  return jendela.jumlah <= BATAS_LAPORAN_PER_MENIT;
}

export const POST = rute("publik", async ({ request }) => {
  const laporan = await bacaJson(request, laporanSchema, UKURAN_LAPORAN_MAKS);
  if (!masihDalamBatas(Date.now())) {
    return masalah("terlalu-banyak", "Terlalu banyak laporan. Coba lagi dalam satu menit.", {
      header: { "Retry-After": "60" },
    });
  }
  catatMetrik(laporan);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
});
