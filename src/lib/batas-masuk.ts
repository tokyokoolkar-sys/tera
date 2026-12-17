// Batas percobaan masuk per akun (email), terpisah dari batas per IP milik Better Auth.
//
// Mengapa perlu: batas per IP Better Auth membaca header X-Forwarded-For. Tanpa reverse proxy
// tepercaya, header itu dikendalikan klien, sehingga penyerang dapat mengganti nilainya di setiap
// percobaan dan lolos dari batas (diuji manual pada server produksi lokal, 18 Des 2026). Batas per
// email tidak bergantung pada IP, sehingga tebak-kata-sandi terhadap satu akun tetap terhenti.
//
// Pemeriksaan dan penghitungan terjadi dalam satu langkah sinkron (`mulai`) SEBELUM kata sandi
// diperiksa. Bila dihitung sesudahnya, permintaan serentak semuanya lolos pemeriksaan sebelum ada
// yang tercatat (30 percobaan serentak → 30 × 401; ditemukan lewat uji, 18 Des 2026). Percobaan yang
// ternyata bukan kata sandi salah dikembalikan (`batalkan`), dan masuk yang berhasil menghapus hitungan.
//
// Selama terkunci, semua percobaan untuk email itu ditolak, termasuk yang kata sandinya benar;
// bila tidak, jawaban 200 vs 429 menjadi petunjuk bagi penebak. Email yang tidak terdaftar
// diperlakukan sama sehingga penguncian tidak membocorkan keberadaan akun.
//
// Penyimpanan di memori proses: hilang saat restart dan tidak dibagi antar-instans (risiko
// residual, lihat docs/keamanan.md).

export const BATAS_GAGAL = 10;
export const JENDELA_MS = 15 * 60 * 1000;
const MAKS_ENTRI = 10_000;

interface Catatan {
  percobaan: number;
  berakhir: number;
}

export function buatPembatasMasuk(
  opsi: { batas?: number; jendelaMs?: number; maksEntri?: number; sekarang?: () => number } = {},
) {
  const batas = opsi.batas ?? BATAS_GAGAL;
  const jendelaMs = opsi.jendelaMs ?? JENDELA_MS;
  const maksEntri = opsi.maksEntri ?? MAKS_ENTRI;
  const sekarang = opsi.sekarang ?? Date.now;
  const peta = new Map<string, Catatan>();

  const kunci = (email: string) => email.trim().toLowerCase();

  function ambil(k: string): Catatan | undefined {
    const c = peta.get(k);
    if (c && c.berakhir <= sekarang()) {
      peta.delete(k);
      return undefined;
    }
    return c;
  }

  function sisaDetik(c: Catatan | undefined): number {
    return c && c.percobaan >= batas ? Math.ceil((c.berakhir - sekarang()) / 1000) : 0;
  }

  /**
   * Memberi ruang untuk entri baru tanpa membuang kunci yang masih berlaku: entri kedaluwarsa dibuang
   * lebih dulu, lalu entri tertua yang belum terkunci. Bila semua entri terkunci, entri tertua dibuang.
   */
  function sediakanRuang(): void {
    if (peta.size < maksEntri) return;
    const t = sekarang();
    for (const [k, c] of peta) if (c.berakhir <= t) peta.delete(k);
    if (peta.size < maksEntri) return;
    for (const [k, c] of peta) {
      if (c.percobaan < batas) {
        peta.delete(k);
        return;
      }
    }
    peta.delete(peta.keys().next().value as string);
  }

  return {
    /** Detik sampai akun dapat dicoba lagi; 0 bila tidak terkunci. Tidak mengubah hitungan. */
    sisaKunci(email: string): number {
      return sisaDetik(ambil(kunci(email)));
    },
    /**
     * Dipanggil sebelum kata sandi diperiksa. Bila terkunci, mengembalikan sisa detik dan tidak
     * menghitung. Bila tidak, mencatat satu percobaan dan mengembalikan 0. Jendela dimulai pada
     * percobaan pertama.
     */
    mulai(email: string): number {
      const k = kunci(email);
      const c = ambil(k);
      const sisa = sisaDetik(c);
      if (sisa > 0) return sisa;
      if (c) {
        c.percobaan += 1;
      } else {
        sediakanRuang();
        peta.set(k, { percobaan: 1, berakhir: sekarang() + jendelaMs });
      }
      return 0;
    },
    /** Mengembalikan satu percobaan yang ternyata bukan kata sandi salah (mis. masukan tidak valid). */
    batalkan(email: string): void {
      const c = ambil(kunci(email));
      if (c && c.percobaan > 0) c.percobaan -= 1;
    },
    /** Dipanggil setelah berhasil masuk. */
    bersihkan(email: string): void {
      peta.delete(kunci(email));
    },
    /** Untuk uji: mengosongkan semua catatan. */
    kosongkan(): void {
      peta.clear();
    },
  };
}

export const pembatasMasuk = buatPembatasMasuk();
