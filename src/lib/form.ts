import type { GalatField } from "@/lib/validasi/galat";

/** Keadaan formulir yang dikembalikan Server Action ke useActionState. */
export interface KeadaanForm {
  galat: GalatField;
  pesan?: string;
  /** Berhasil sebagian (mis. sertifikat terbit tetapi email gagal). */
  peringatan?: string;
  /** Nilai yang dikirim, agar kolom tidak kosong lagi setelah server menolak. Tanpa kata sandi. */
  nilai?: Record<string, string | undefined>;
}

export const KEADAAN_AWAL: KeadaanForm = { galat: {} };

/**
 * Mengambil hanya field yang dikenal dari FormData. String kosong menjadi undefined agar
 * pesan "wajib diisi" dan field opsional ditangani skema Zod, bukan oleh kode di sini.
 * Field lain yang dikirim penyerang diabaikan sebelum sampai ke skema.
 */
export function ambilField<K extends string>(data: FormData, kunci: readonly K[]): Record<K, string | undefined> {
  const hasil = {} as Record<K, string | undefined>;
  for (const k of kunci) {
    const nilai = data.get(k);
    hasil[k] = typeof nilai === "string" && nilai.trim() !== "" ? nilai : undefined;
  }
  return hasil;
}
