import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";

// Data Access Layer: satu-satunya tempat halaman dan Server Actions membaca sesi.
// Pemeriksaan di sini adalah pagar yang sebenarnya; proxy.ts hanya pengalihan optimistik.

export type Peran = "PENERBIT" | "PENERIMA";

export interface Aktor {
  id: string;
  nama: string;
  email: string;
  emailTerverifikasi: boolean;
  peran: Peran;
}

function keAktor(user: { id: string; name: string; email: string; emailVerified: boolean; role?: unknown }): Aktor {
  return {
    id: user.id,
    nama: user.name,
    email: user.email,
    emailTerverifikasi: user.emailVerified,
    // Nilai peran yang tidak dikenal diperlakukan sebagai peran paling rendah (default deny).
    peran: user.role === "PENERBIT" ? "PENERBIT" : "PENERIMA",
  };
}

/** Sesi dari header permintaan, atau null. Dipakai Route Handlers (header eksplisit agar dapat diuji). */
export async function aktorDariHeader(h: Headers): Promise<Aktor | null> {
  const sesi = await auth.api.getSession({ headers: h });
  return sesi ? keAktor(sesi.user) : null;
}

/** Sesi permintaan saat ini untuk Server Components dan Server Actions; di-cache per render. */
export const aktorSaatIni = cache(async (): Promise<Aktor | null> => aktorDariHeader(await headers()));

export async function wajibMasuk(kembaliKe = "/dasbor"): Promise<Aktor> {
  const aktor = await aktorSaatIni();
  if (!aktor) redirect(`/masuk?kembali=${encodeURIComponent(kembaliKe)}`);
  return aktor;
}

export async function wajibPenerbit(kembaliKe = "/dasbor"): Promise<Aktor> {
  const aktor = await wajibMasuk(kembaliKe);
  if (aktor.peran !== "PENERBIT") redirect("/dasbor?pesan=peran");
  return aktor;
}
