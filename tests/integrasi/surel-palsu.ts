import type { HasilKirim, PengirimSurel, PesanSurel } from "@/lib/surel";

// Pengganti layanan email selama uji integrasi: menyimpan pesan di memori dan dapat
// diatur untuk gagal, sehingga alur kegagalan layanan eksternal ikut teruji.

export const kotakSurel: PesanSurel[] = [];
let hasilBerikut: HasilKirim | null = null;

export function gagalkanKirimanBerikut(hasil: Extract<HasilKirim, { ok: false }>) {
  hasilBerikut = hasil;
}

export function kosongkanKotakSurel() {
  kotakSurel.length = 0;
  hasilBerikut = null;
}

export const pengirimPalsu: PengirimSurel = {
  nama: "palsu",
  async kirim(pesan) {
    if (hasilBerikut) {
      const hasil = hasilBerikut;
      hasilBerikut = null;
      return hasil;
    }
    kotakSurel.push(pesan);
    return { ok: true, idPesan: `palsu-${kotakSurel.length}` };
  },
};
