import type { z } from "zod";

/** Galat per field: pesan pertama untuk setiap field, siap ditampilkan di bawah kolomnya. */
export type GalatField = Partial<Record<string, string>>;

export function galatPerField(galat: z.ZodError): GalatField {
  const hasil: GalatField = {};
  for (const isu of galat.issues) {
    const field = isu.path.length > 0 ? String(isu.path[0]) : "_form";
    hasil[field] ??= isu.message;
  }
  return hasil;
}
