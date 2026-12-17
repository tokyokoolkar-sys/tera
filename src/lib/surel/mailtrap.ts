import type { HasilKirim, PengirimSurel, PesanSurel } from "./jenis";

// Mailtrap Email Sandbox: email masuk ke kotak uji Mailtrap dan tidak pernah dikirim ke alamat
// sungguhan, sehingga aman untuk data sintetis (*.tera.test).
// API: POST https://sandbox.api.mailtrap.io/api/send/{sandbox_id}, header Api-Token,
// sukses 200 {"success":true,"message_ids":[…]}, galat {"success":false,"errors":[…]}
// dengan status 400/401/429/500 (docs.mailtrap.io, Email Sandbox › Send email).

export interface KonfigurasiMailtrap {
  token: string;
  sandboxId: string;
  pengirim: { email: string; nama: string };
  /** Batas waktu satu permintaan. Penerbitan sertifikat menunggu hasil ini. */
  batasWaktuMs?: number;
  /** Disuntikkan saat uji. */
  fetch?: typeof fetch;
}

const ALAMAT = "https://sandbox.api.mailtrap.io/api/send/";

export function buatPengirimMailtrap(konfigurasi: KonfigurasiMailtrap): PengirimSurel {
  const ambil = konfigurasi.fetch ?? fetch;
  return {
    nama: "mailtrap-sandbox",
    async kirim(pesan: PesanSurel): Promise<HasilKirim> {
      let res: Response;
      try {
        res = await ambil(`${ALAMAT}${encodeURIComponent(konfigurasi.sandboxId)}`, {
          method: "POST",
          headers: {
            "Api-Token": konfigurasi.token,
            "Content-Type": "application/json",
            Accept: "application/json",
            // Dokumentasi Mailtrap: permintaan tanpa User-Agent dapat diblokir di tepi jaringan.
            "User-Agent": "tera/0.3 (+https://github.com/tokyokoolkar-sys/tera)",
          },
          body: JSON.stringify({
            from: { email: konfigurasi.pengirim.email, name: konfigurasi.pengirim.nama },
            to: [{ email: pesan.ke.email, ...(pesan.ke.nama ? { name: pesan.ke.nama } : {}) }],
            subject: pesan.subjek,
            text: pesan.teks,
            html: pesan.html,
            category: pesan.kategori,
          }),
          signal: AbortSignal.timeout(konfigurasi.batasWaktuMs ?? 8000),
        });
      } catch (galat) {
        const habisWaktu = galat instanceof DOMException && galat.name === "TimeoutError";
        return {
          ok: false,
          sementara: true,
          alasan: habisWaktu ? "Layanan email tidak merespons tepat waktu" : "Layanan email tidak dapat dihubungi",
        };
      }

      if (res.ok) {
        const isi = (await res.json().catch(() => null)) as { message_ids?: unknown } | null;
        const id = Array.isArray(isi?.message_ids) && typeof isi.message_ids[0] === "string" ? isi.message_ids[0] : null;
        return { ok: true, idPesan: id };
      }
      // Isi respons galat tidak diteruskan ke pengguna: bisa memuat detail akun penyedia.
      if (res.status === 401 || res.status === 403) {
        return { ok: false, sementara: false, alasan: "Kredensial layanan email ditolak (periksa konfigurasi server)" };
      }
      if (res.status === 429) {
        return { ok: false, sementara: true, alasan: "Batas kiriman layanan email tercapai; coba lagi beberapa saat lagi" };
      }
      if (res.status >= 500) {
        return { ok: false, sementara: true, alasan: "Layanan email sedang bermasalah" };
      }
      return { ok: false, sementara: false, alasan: `Layanan email menolak pesan (HTTP ${res.status})` };
    },
  };
}
