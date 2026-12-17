// Batas percobaan masuk per akun (email), terpisah dari batas per IP milik Better Auth.
//
// Mengapa perlu: batas per IP Better Auth membaca header X-Forwarded-For. Tanpa reverse proxy
// tepercaya, header itu dikendalikan klien, sehingga penyerang dapat mengganti nilainya di setiap
// percobaan dan lolos dari batas (diuji manual pada server produksi lokal, 18 Des 2026). Batas per
// email tidak bergantung pada IP, sehingga tebak-kata-sandi terhadap satu akun tetap terhenti.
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
  gagal: number;
  berakhir: number;
}

export function buatPembatasMasuk(opsi: { batas?: number; jendelaMs?: number; sekarang?: () => number } = {}) {
  const batas = opsi.batas ?? BATAS_GAGAL;
  const jendelaMs = opsi.jendelaMs ?? JENDELA_MS;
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

  return {
    /** Detik sampai akun dapat dicoba lagi; 0 bila tidak terkunci. */
    sisaKunci(email: string): number {
      const c = ambil(kunci(email));
      return c && c.gagal >= batas ? Math.ceil((c.berakhir - sekarang()) / 1000) : 0;
    },
    /** Dipanggil setelah kata sandi salah. Jendela dimulai pada kegagalan pertama. */
    catatGagal(email: string): void {
      const k = kunci(email);
      const c = ambil(k);
      if (c) {
        c.gagal += 1;
        return;
      }
      // Batasi memori: buang entri tertua (Map menjaga urutan penyisipan).
      if (peta.size >= MAKS_ENTRI) peta.delete(peta.keys().next().value as string);
      peta.set(k, { gagal: 1, berakhir: sekarang() + jendelaMs });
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
