import { z } from "zod";
import { PERAN_SERTIFIKAT } from "@/lib/domain";

/** Huruf (termasuk huruf beraksen) di awal, lalu huruf, spasi, titik, apostrof, atau tanda hubung. */
const POLA_NAMA = /^\p{L}[\p{L} .'-]*$/u;

export const namaPenerimaSchema = z
  .string("Nama wajib diisi")
  .trim()
  .min(3, "Nama minimal 3 karakter")
  .max(100, "Nama maksimal 100 karakter")
  .regex(POLA_NAMA, "Nama hanya boleh berisi huruf, spasi, titik, apostrof, dan tanda hubung");

export const emailPenerimaSchema = z
  .string("Email wajib diisi")
  .trim()
  .toLowerCase()
  .pipe(z.email("Format email tidak valid").max(254, "Email terlalu panjang"));

export const peranSertifikatSchema = z.enum(PERAN_SERTIFIKAT, {
  error: (isu) => (isu.input === undefined ? "Peran wajib dipilih" : "Peran tidak dikenal"),
});

/**
 * Masukan penerbitan sertifikat. `strictObject` menolak kunci tambahan sehingga klien tidak
 * dapat menyisipkan kunciId, penerbitId, atau status (mass assignment).
 */
export const sertifikatBuatSchema = z.strictObject({
  namaPenerima: namaPenerimaSchema,
  emailPenerima: emailPenerimaSchema,
  peran: peranSertifikatSchema,
});

export type SertifikatBuat = z.infer<typeof sertifikatBuatSchema>;

/** Koreksi data sertifikat; setiap koreksi menghasilkan tanda tangan baru. */
export const sertifikatUbahSchema = z.strictObject({
  namaPenerima: namaPenerimaSchema.optional(),
  peran: peranSertifikatSchema.optional(),
});

export const sertifikatCabutSchema = z.strictObject({
  alasan: z
    .string("Alasan wajib diisi")
    .trim()
    .min(5, "Alasan minimal 5 karakter")
    .max(200, "Alasan maksimal 200 karakter"),
});

/** Parameter kueri `cari` pada GET /api/v1/sertifikat. Kosong atau spasi saja berarti tanpa saringan. */
export const cariSertifikatSchema = z.strictObject({
  cari: z.string().trim().max(100, "Kata kunci maksimal 100 karakter").optional(),
});
