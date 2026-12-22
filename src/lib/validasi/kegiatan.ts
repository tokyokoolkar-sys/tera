import { z } from "zod";
import { KATEGORI_KEGIATAN } from "@/lib/domain";

/** Pesan "wajib" untuk field yang tidak dikirim, pesan format untuk nilai yang salah bentuk. */
function pesan(wajib: string, salah: string) {
  return { error: (isu: { input?: unknown }) => (isu.input === undefined ? wajib : salah) };
}

const FORMAT_TANGGAL = "Tanggal harus berformat YYYY-MM-DD";

const dasar = z.strictObject({
  nama: z
    .string("Nama kegiatan wajib diisi")
    .trim()
    .min(5, "Nama kegiatan minimal 5 karakter")
    .max(120, "Nama kegiatan maksimal 120 karakter"),
  // optional() paling luar agar kunci ini juga opsional pada tipe keluaran.
  deskripsi: z
    .string()
    .trim()
    .max(1000, "Deskripsi maksimal 1000 karakter")
    .transform((nilai) => (nilai ? nilai : undefined))
    .optional(),
  kategori: z.enum(KATEGORI_KEGIATAN, pesan("Kategori wajib dipilih", "Kategori tidak dikenal")),
  lokasi: z
    .string("Lokasi wajib diisi")
    .trim()
    .min(3, "Lokasi minimal 3 karakter")
    .max(120, "Lokasi maksimal 120 karakter"),
  tanggalMulai: z.iso.date(pesan("Tanggal mulai wajib diisi", FORMAT_TANGGAL)),
  tanggalSelesai: z.iso.date(FORMAT_TANGGAL).optional(),
});

function urutanTanggalBenar(data: { tanggalMulai?: string; tanggalSelesai?: string }): boolean {
  if (!data.tanggalMulai || !data.tanggalSelesai) return true;
  return data.tanggalSelesai >= data.tanggalMulai;
}

const KOLOM_TANGGAL = new Set<PropertyKey>(["tanggalMulai", "tanggalSelesai"]);

/**
 * Secara bawaan Zod 4 melewati refine tingkat objek bila parsing sebelumnya menghasilkan isu yang
 * menghentikan, mis. kolom wajib yang tidak dikirim; galat urutan tanggal lalu baru muncul setelah pengguna
 * memperbaiki kolom lain. Urutan tanggal tidak bergantung pada kolom lain, jadi diperiksa selama kedua
 * tanggal itu sendiri tanpa isu. Sebaliknya, tanggal yang formatnya salah tidak dibandingkan sama sekali.
 */
function tanggalSiapDibandingkan(payload: z.core.ParsePayload): boolean {
  return payload.issues.every((isu) => {
    const kolom = isu.path?.[0];
    return kolom !== undefined && !KOLOM_TANGGAL.has(kolom);
  });
}

const pesanUrutan = {
  message: "Tanggal selesai tidak boleh sebelum tanggal mulai",
  path: ["tanggalSelesai"],
  when: tanggalSiapDibandingkan,
};

export const kegiatanBuatSchema = dasar.refine(urutanTanggalBenar, pesanUrutan);

export const kegiatanUbahSchema = dasar
  .partial()
  .refine((data) => Object.keys(data).length > 0, "Tidak ada perubahan yang dikirim")
  .refine(urutanTanggalBenar, pesanUrutan);

export type KegiatanBuat = z.infer<typeof kegiatanBuatSchema>;
export type KegiatanUbah = z.infer<typeof kegiatanUbahSchema>;
