import { z } from "zod";
import { emailPenerimaSchema } from "./sertifikat";

// Kata sandi: panjang minimal 10, maksimal 128 (NIST SP 800-63B §3.1.1.2: utamakan panjang,
// tanpa aturan komposisi). Batas atas mencegah hash yang mahal untuk masukan raksasa.
export const daftarSchema = z.strictObject({
  name: z
    .string("Nama wajib diisi")
    .trim()
    .min(3, "Nama minimal 3 karakter")
    .max(100, "Nama maksimal 100 karakter"),
  email: emailPenerimaSchema,
  password: z
    .string("Kata sandi wajib diisi")
    .min(10, "Kata sandi minimal 10 karakter")
    .max(128, "Kata sandi maksimal 128 karakter"),
});

export type Daftar = z.infer<typeof daftarSchema>;
