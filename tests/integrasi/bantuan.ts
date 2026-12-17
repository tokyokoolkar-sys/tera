import { randomBytes, randomUUID } from "node:crypto";
import type { Aktor, Peran } from "@/lib/dal";
import { db } from "@/lib/db";
import { buatKegiatan } from "@/lib/layanan/kegiatan";

/** Kata sandi acak per uji (CSPRNG); tidak ada kata sandi tetap di repositori. */
export function sandiAcak(): string {
  return randomBytes(18).toString("base64url");
}

export async function buatPengguna(
  nama: string,
  peran: Peran,
  opsi: { email?: string; terverifikasi?: boolean } = {},
): Promise<Aktor> {
  const email = opsi.email ?? `${nama.toLowerCase().replace(/\s+/g, ".")}@tera.test`;
  const terverifikasi = opsi.terverifikasi ?? true;
  const user = await db.user.create({
    data: { id: randomUUID(), name: nama, email, role: peran, emailVerified: terverifikasi },
  });
  return { id: user.id, nama: user.name, email: user.email, emailTerverifikasi: terverifikasi, peran };
}

export async function buatKegiatanUji(penerbit: Aktor, nama = "Seminar Keamanan Siber 2026") {
  return buatKegiatan(penerbit.id, {
    nama,
    kategori: "SEMINAR",
    lokasi: "Auditorium Kampus",
    tanggalMulai: "2026-10-14",
  });
}

export const CITRA = { namaPenerima: "Citra Dewi", emailPenerima: "citra@tera.test", peran: "PESERTA" } as const;
