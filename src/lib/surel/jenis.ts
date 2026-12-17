export interface PesanSurel {
  ke: { email: string; nama?: string };
  subjek: string;
  teks: string;
  html: string;
  /** Kategori untuk statistik di sisi penyedia (mis. "verifikasi-email"). */
  kategori: string;
}

export type HasilKirim =
  | { ok: true; idPesan: string | null }
  | {
      ok: false;
      /** Pesan untuk penerbit/pengguna; tidak memuat kredensial atau isi respons mentah. */
      alasan: string;
      /** true bila layak dicoba lagi nanti (batas laju, gangguan jaringan, 5xx). */
      sementara: boolean;
      /** Layanan belum dikonfigurasi di lingkungan ini. */
      nonaktif?: boolean;
    };

export interface PengirimSurel {
  readonly nama: string;
  kirim(pesan: PesanSurel): Promise<HasilKirim>;
}
