import { z } from "zod";
import type { GalatField } from "@/lib/validasi/galat";

// Galat domain yang dilempar lapisan layanan. Route Handlers memetakannya ke Problem Details
// (RFC 9457) dan Server Actions memetakannya ke pesan formulir.

export type JenisGalat = "TIDAK_DITEMUKAN" | "KONFLIK" | "VALIDASI";

export class GalatLayanan extends Error {
  constructor(
    readonly jenis: JenisGalat,
    pesan: string,
    readonly field?: GalatField,
  ) {
    super(pesan);
    this.name = "GalatLayanan";
  }
}

export function tidakDitemukan(objek: string): GalatLayanan {
  return new GalatLayanan("TIDAK_DITEMUKAN", `${objek} tidak ditemukan`);
}

const uuidSchema = z.uuid();

/**
 * Id yang bukan UUID diperlakukan sama dengan id yang tidak ada (404), bukan dibiarkan
 * sampai ke PostgreSQL dan menjadi galat 500 karena tipe kolom uuid.
 */
export function pastikanId(id: string, objek: string): string {
  if (!uuidSchema.safeParse(id).success) throw tidakDitemukan(objek);
  return id;
}
