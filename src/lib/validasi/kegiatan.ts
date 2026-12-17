import { z } from "zod";
import { KATEGORI_KEGIATAN } from "@/lib/domain";

const tanggalSchema = z.iso.date("Tanggal harus berformat YYYY-MM-DD");

const dasar = z.strictObject({
  nama: z
    .string("Nama kegiatan wajib diisi")
    .trim()
    .min(5, "Nama kegiatan minimal 5 karakter")
    .max(120, "Nama kegiatan maksimal 120 karakter"),
  deskripsi: z
    .string()
    .trim()
    .max(1000, "Deskripsi maksimal 1000 karakter")
    .optional()
    .transform((nilai) => (nilai ? nilai : undefined)),
  kategori: z.enum(KATEGORI_KEGIATAN, "Kategori tidak dikenal"),
  lokasi: z
    .string("Lokasi wajib diisi")
    .trim()
    .min(3, "Lokasi minimal 3 karakter")
    .max(120, "Lokasi maksimal 120 karakter"),
  tanggalMulai: tanggalSchema,
  tanggalSelesai: tanggalSchema.optional(),
});

function urutanTanggalBenar(data: { tanggalMulai?: string; tanggalSelesai?: string }): boolean {
  if (!data.tanggalMulai || !data.tanggalSelesai) return true;
  return data.tanggalSelesai >= data.tanggalMulai;
}

const pesanUrutan = {
  message: "Tanggal selesai tidak boleh sebelum tanggal mulai",
  path: ["tanggalSelesai"],
};

export const kegiatanBuatSchema = dasar.refine(urutanTanggalBenar, pesanUrutan);

export const kegiatanUbahSchema = dasar
  .partial()
  .refine((data) => Object.keys(data).length > 0, "Tidak ada perubahan yang dikirim")
  .refine(urutanTanggalBenar, pesanUrutan);

export type KegiatanBuat = z.infer<typeof kegiatanBuatSchema>;
export type KegiatanUbah = z.infer<typeof kegiatanUbahSchema>;
