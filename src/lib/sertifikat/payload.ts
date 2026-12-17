import { z } from "zod";
import { POLA_KODE_SERTIFIKAT } from "@/lib/kode";
import { kanonis, parseKanonis } from "@/lib/kripto/kanonik";
import { KATEGORI_KEGIATAN, PERAN_SERTIFIKAT } from "@/lib/domain";

// Isi sertifikat yang ditandatangani. Hanya data yang memang tercetak di sertifikat;
// email penerima tidak masuk payload karena payload dapat dibaca siapa pun.

export const VERSI_PAYLOAD = "tera/1";
export const POLA_KID = /^kt_[0-9a-hjkmnp-tv-z]{16}$/;

export const payloadSchema = z.strictObject({
  v: z.literal(VERSI_PAYLOAD),
  kode: z.string().regex(POLA_KODE_SERTIFIKAT),
  kid: z.string().regex(POLA_KID),
  diterbitkan: z.iso.datetime(),
  peran: z.enum(PERAN_SERTIFIKAT),
  penerima: z.strictObject({ nama: z.string().min(1).max(100) }),
  kegiatan: z.strictObject({
    id: z.uuid(),
    nama: z.string().min(1).max(120),
    kategori: z.enum(KATEGORI_KEGIATAN),
    tanggal: z.iso.date(),
  }),
  penerbit: z.strictObject({ id: z.string().min(1).max(64), nama: z.string().min(1).max(100) }),
});

export type PayloadSertifikat = z.infer<typeof payloadSchema>;

export function susunPayload(data: Omit<PayloadSertifikat, "v">): string {
  return kanonis({ ...data, v: VERSI_PAYLOAD });
}

export type HasilBaca =
  | { ok: true; payload: PayloadSertifikat }
  | { ok: false; alasan: string };

/** Mem-parse payload yang belum dipercaya: harus JSON kanonis dan sesuai skema versi 1. */
export function bacaPayload(teks: string): HasilBaca {
  let mentah: unknown;
  try {
    mentah = parseKanonis(teks);
  } catch (galat) {
    return { ok: false, alasan: (galat as Error).message };
  }
  const hasil = payloadSchema.safeParse(mentah);
  if (!hasil.success) {
    return { ok: false, alasan: "Struktur payload tidak sesuai format Tera versi 1" };
  }
  return { ok: true, payload: hasil.data };
}

/** Berkas yang diunduh penerima (.tera.json). Dapat diverifikasi tanpa akun. */
export const berkasSchema = z.strictObject({
  format: z.literal("tera-sertifikat"),
  versi: z.literal(1),
  payload: z.string().min(2).max(4000),
  tandaTangan: z.string().min(1).max(200),
});

export type BerkasSertifikat = z.infer<typeof berkasSchema>;

export function susunBerkas(payload: string, tandaTangan: string): BerkasSertifikat {
  return { format: "tera-sertifikat", versi: 1, payload, tandaTangan };
}
