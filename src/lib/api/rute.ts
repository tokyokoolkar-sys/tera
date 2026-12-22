import "server-only";
import type { z } from "zod";
import { type Aktor, aktorDariHeader } from "@/lib/dal";
import { GalatLayanan } from "@/lib/layanan/galat";
import { catat } from "@/lib/log";
import { type GalatField, masalah } from "./masalah";

// Pembungkus Route Handler /api/v1. Urutan pemeriksaan:
//   1. asal permintaan (CSRF) untuk metode yang mengubah data;
//   2. sesi (401) dan peran (403) sesuai tingkat akses rute;
//   3. handler; galat domain dipetakan ke Problem Details, galat tak terduga menjadi 500 tanpa detail.

export type Akses = "publik" | "masuk" | "penerbit";

/** Galat masukan HTTP (bukan galat domain): body bukan JSON, terlalu besar, atau gagal validasi. */
export class GalatMasukan extends Error {
  constructor(
    readonly jenis: "permintaan-tidak-sah" | "media-tidak-didukung" | "terlalu-besar" | "validasi",
    pesan: string,
    readonly galat?: GalatField[],
  ) {
    super(pesan);
  }
}

const METODE_AMAN = new Set(["GET", "HEAD", "OPTIONS"]);

function asalDiizinkan(request: Request): Set<string> {
  const asal = new Set([new URL(request.url).origin]);
  if (process.env.BETTER_AUTH_URL) asal.add(new URL(process.env.BETTER_AUTH_URL).origin);
  return asal;
}

export interface Konteks<P, A extends Aktor | null> {
  request: Request;
  params: P;
  aktor: A;
}

type Handler<P> = (request: Request, ctx: { params: Promise<P> }) => Promise<Response>;

export function rute<P = Record<string, never>>(
  akses: "publik",
  handler: (k: Konteks<P, null>) => Promise<Response>,
): Handler<P>;
export function rute<P = Record<string, never>>(
  akses: "masuk" | "penerbit",
  handler: (k: Konteks<P, Aktor>) => Promise<Response>,
): Handler<P>;
export function rute<P>(
  akses: Akses,
  handler: ((k: Konteks<P, null>) => Promise<Response>) | ((k: Konteks<P, Aktor>) => Promise<Response>),
): Handler<P> {
  // Overload menjamin: rute publik menerima aktor null, rute lain selalu menerima Aktor.
  const jalankan = handler as (k: Konteks<P, Aktor | null>) => Promise<Response>;
  return async (request, ctx) => {
    const jalur = new URL(request.url).pathname;
    try {
      // Cookie sesi SameSite=Lax sudah menahan sebagian besar CSRF; pemeriksaan Origin menutup sisanya
      // (mis. subdomain lain). Klien non-peramban tanpa header Origin tetap dapat memakai API.
      const origin = request.headers.get("origin");
      if (!METODE_AMAN.has(request.method) && origin && !asalDiizinkan(request).has(origin)) {
        catat("akses_ditolak", { alasan: "asal_lain", jalur });
        return masalah("asal-ditolak", "Permintaan dari situs lain tidak diterima.");
      }

      let aktor: Aktor | null = null;
      if (akses !== "publik") {
        aktor = await aktorDariHeader(request.headers);
        if (!aktor) {
          catat("akses_ditolak", { alasan: "tanpa_sesi", jalur });
          return masalah("tidak-terautentikasi", "Masuk terlebih dahulu untuk mengakses sumber daya ini.");
        }
        if (akses === "penerbit" && aktor.peran !== "PENERBIT") {
          catat("akses_ditolak", { alasan: "peran", jalur, pengguna: aktor.id });
          return masalah("dilarang", "Hanya akun penerbit yang dapat melakukan tindakan ini.");
        }
      }
      return await jalankan({ request, params: await ctx.params, aktor });
    } catch (galat) {
      if (galat instanceof GalatMasukan) {
        return masalah(galat.jenis, galat.message, { galat: galat.galat });
      }
      if (galat instanceof GalatLayanan) {
        if (galat.jenis === "TIDAK_DITEMUKAN") return masalah("tidak-ditemukan", galat.message, { instance: jalur });
        if (galat.jenis === "KONFLIK") return masalah("konflik", galat.message, { instance: jalur });
        return masalah("validasi", galat.message, {
          galat: galat.field
            ? Object.entries(galat.field).map(([field, pesan]) => ({ field, pesan: pesan ?? galat.message }))
            : undefined,
        });
      }
      // Detail galat hanya ke log server; klien mendapat pesan umum (OWASP A10).
      catat("galat_server", { jalur, metode: request.method, nama: galat instanceof Error ? galat.name : "unknown" });
      if (process.env.NODE_ENV !== "production") console.error(galat);
      return masalah("galat-server", "Terjadi galat di server. Coba lagi beberapa saat lagi.");
    }
  };
}

/**
 * Membaca parameter kueri yang dikenal skema lalu memvalidasinya; galat menjadi 422 per field. Parameter lain
 * diabaikan (mis. penanda cache dari klien), berbeda dengan body JSON yang menolak field tak dikenal.
 */
export function bacaKueri<S extends z.ZodObject>(request: Request, skema: S): z.output<S> {
  const kueri = new URL(request.url).searchParams;
  const mentah = Object.fromEntries(Object.keys(skema.shape).map((k) => [k, kueri.get(k) ?? undefined]));
  const hasil = skema.safeParse(mentah);
  if (!hasil.success) {
    throw new GalatMasukan("validasi", "Periksa kembali parameter kueri.", daftarGalat(hasil.error));
  }
  return hasil.data;
}

/** Daftar galat per field dari ZodError, termasuk kunci yang tidak dikenal (mass assignment). */
export function daftarGalat(galat: z.ZodError): GalatField[] {
  return galat.issues.flatMap((isu) => {
    if (isu.code === "unrecognized_keys") {
      return isu.keys.map((k) => ({ field: k, pesan: "Field ini tidak dikenal dan tidak boleh dikirim" }));
    }
    return [{ field: isu.path.length > 0 ? isu.path.join(".") : "_form", pesan: isu.message }];
  });
}

export const UKURAN_JSON_MAKS = 16 * 1024;

/** Membaca body JSON dengan batas ukuran (bawaan 16 KB), lalu memvalidasinya dengan skema Zod. */
export async function bacaJson<S extends z.ZodType>(
  request: Request,
  skema: S,
  maks: number = UKURAN_JSON_MAKS,
): Promise<z.output<S>> {
  const jenis = request.headers.get("content-type") ?? "";
  if (!/^application\/(.+\+)?json\b/i.test(jenis)) {
    throw new GalatMasukan("media-tidak-didukung", "Kirim body sebagai application/json.");
  }
  const teks = await bacaTeks(request, maks);
  let data: unknown;
  try {
    data = JSON.parse(teks);
  } catch {
    throw new GalatMasukan("permintaan-tidak-sah", "Body bukan JSON yang sah.");
  }
  const hasil = skema.safeParse(data);
  if (!hasil.success) {
    throw new GalatMasukan("validasi", "Periksa kembali data yang dikirim.", daftarGalat(hasil.error));
  }
  return hasil.data;
}

export async function bacaTeks(request: Request, maks: number): Promise<string> {
  const panjang = Number(request.headers.get("content-length") ?? "0");
  if (panjang > maks) throw new GalatMasukan("terlalu-besar", `Body maksimal ${maks} byte.`);
  const teks = await request.text();
  if (Buffer.byteLength(teks, "utf8") > maks) throw new GalatMasukan("terlalu-besar", `Body maksimal ${maks} byte.`);
  return teks;
}
