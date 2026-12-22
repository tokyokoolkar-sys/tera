import { z } from "zod";

// Parameter kueri paginasi kursor untuk daftar API (Modul 8). Alasan angka batas: docs/praktikum/modul-08.md §6.
export const BATAS_MAKS = 100;
export const BATAS_BAWAAN = 50;

export const halamanSchema = z.strictObject({
  batas: z.coerce
    .number({ error: "Batas harus berupa angka" })
    .int("Batas harus bilangan bulat")
    .min(1, "Batas minimal 1")
    .max(BATAS_MAKS, `Batas maksimal ${BATAS_MAKS}`)
    .default(BATAS_BAWAAN),
  /** Id baris terakhir halaman sebelumnya, apa adanya dari `berikutnya` atau header Link. */
  setelah: z.uuid("Kursor harus berupa id dari `berikutnya` halaman sebelumnya").optional(),
});

export type KueriHalaman = z.output<typeof halamanSchema>;
