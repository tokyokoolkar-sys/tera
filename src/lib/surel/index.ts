import "server-only";
import type { PengirimSurel } from "./jenis";
import { buatPengirimMailtrap } from "./mailtrap";

export type { HasilKirim, PengirimSurel, PesanSurel } from "./jenis";

// Pemilihan penyedia email dari environment variable:
// - MAILTRAP_API_TOKEN + MAILTRAP_SANDBOX_ID terisi → Mailtrap Email Sandbox;
// - tidak terisi di pengembangan → konsol (tautan dicetak ke log server, tidak ada yang terkirim);
// - tidak terisi di produksi → nonaktif (status NONAKTIF ditampilkan ke penerbit).

const pengirimKonsol: PengirimSurel = {
  nama: "konsol",
  async kirim(pesan) {
    console.info(`[surel:konsol] ke=${pesan.ke.email} subjek="${pesan.subjek}"\n${pesan.teks}`);
    return { ok: true, idPesan: null };
  },
};

const pengirimNonaktif: PengirimSurel = {
  nama: "nonaktif",
  async kirim() {
    return { ok: false, sementara: false, nonaktif: true, alasan: "Layanan email belum dikonfigurasi di server" };
  },
};

let pengirimUji: PengirimSurel | null = null;

/** Hanya untuk uji otomatis: mengganti penyedia dengan pengirim tiruan. */
export function aturPengirimUji(pengirim: PengirimSurel | null): void {
  pengirimUji = pengirim;
}

export function pengirimSurel(): PengirimSurel {
  if (pengirimUji) return pengirimUji;
  const token = process.env.MAILTRAP_API_TOKEN;
  const sandboxId = process.env.MAILTRAP_SANDBOX_ID;
  if (token && sandboxId) {
    return buatPengirimMailtrap({
      token,
      sandboxId,
      pengirim: { email: process.env.SUREL_PENGIRIM ?? "tera@tera.test", nama: "Tera" },
    });
  }
  return process.env.NODE_ENV === "production" ? pengirimNonaktif : pengirimKonsol;
}
