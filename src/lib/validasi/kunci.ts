import { z } from "zod";

export const kunciCabutSchema = z.strictObject({
  alasan: z
    .string("Alasan wajib diisi")
    .trim()
    .min(5, "Alasan minimal 5 karakter")
    .max(200, "Alasan maksimal 200 karakter"),
  /** Waktu dugaan kunci bocor (ISO 8601). Kosong = sekarang. */
  sejak: z.iso.datetime({ offset: true, error: "Waktu harus berformat ISO 8601" }).optional(),
});

export type KunciCabut = z.infer<typeof kunciCabutSchema>;
