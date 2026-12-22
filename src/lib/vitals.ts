// Laporan web-vital (Modul 14): daftar pola rute dan nama metrik, dipakai bersama oleh klien (pengirim) dan server
// (validasi). Laporan menyimpan POLA rute, bukan jalur asli: jalur asli memuat kode sertifikat dan id kegiatan atau
// sertifikat, yang tidak perlu ada di log metrik.

export const POLA_RUTE = [
  "/",
  "/verifikasi",
  "/verifikasi/[kode]",
  "/masuk",
  "/daftar",
  "/dasbor",
  "/dasbor/kunci",
  "/dasbor/kegiatan/baru",
  "/dasbor/kegiatan/[id]",
  "/dasbor/kegiatan/[id]/ubah",
  "/dasbor/sertifikat/[id]",
  "lainnya",
] as const;

export type PolaRute = (typeof POLA_RUTE)[number];

/** Core Web Vitals dan metrik pendukung yang dikirim; metrik lain dari useReportWebVitals diabaikan. */
export const NAMA_VITAL = ["TTFB", "FCP", "LCP", "CLS", "INP"] as const;

const STATIS = new Set<string>(POLA_RUTE.filter((p) => !p.includes("[") && p !== "lainnya"));

const DINAMIS: readonly (readonly [RegExp, PolaRute])[] = [
  [/^\/verifikasi\/[^/]+$/, "/verifikasi/[kode]"],
  [/^\/dasbor\/kegiatan\/[^/]+\/ubah$/, "/dasbor/kegiatan/[id]/ubah"],
  [/^\/dasbor\/kegiatan\/[^/]+$/, "/dasbor/kegiatan/[id]"],
  [/^\/dasbor\/sertifikat\/[^/]+$/, "/dasbor/sertifikat/[id]"],
];

/** Jalur peramban → pola rute App Router. Jalur yang tidak dikenal menjadi "lainnya". */
export function polaRute(jalur: string): PolaRute {
  const bersih = jalur.length > 1 ? jalur.replace(/\/+$/, "") : jalur;
  if (STATIS.has(bersih)) return bersih as PolaRute;
  for (const [pola, nama] of DINAMIS) if (pola.test(bersih)) return nama;
  return "lainnya";
}
