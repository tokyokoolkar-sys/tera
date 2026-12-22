import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "dotenv";
import { pastikanBasisDataUji } from "../integrasi/global-setup";

// Lingkungan uji E2E. Server E2E selalu memakai basis data uji (berakhiran _test) dan port sendiri,
// tidak pernah .env pengembangan: Next.js hanya mengisi variabel yang belum ada, sehingga nilai di
// sini (termasuk string kosong) menang atas .env.

// TERA_PORT_E2E mengganti port bila 3100 sedang dipakai aplikasi lain di mesin yang sama.
export const PORT_E2E = Number(process.env.TERA_PORT_E2E || 3100);
if (!Number.isInteger(PORT_E2E) || PORT_E2E < 1024 || PORT_E2E > 65535) {
  throw new Error("TERA_PORT_E2E harus bilangan bulat 1024–65535");
}
export const URL_E2E = `http://localhost:${PORT_E2E}`;

export const AKUN_E2E = {
  andi: { nama: "Andi Pratama", email: "andi.penerbit@tera.test" },
  bunga: { nama: "Bunga Lestari", email: "bunga.penerbit@tera.test" },
  citra: { nama: "Citra Dewi", email: "citra@tera.test" },
  dedi: { nama: "Dedi Kurniawan", email: "dedi@tera.test" },
} as const;

export type KunciAkun = keyof typeof AKUN_E2E;

/** Berkas storageState per akun. Berisi cookie sesi, sehingga diabaikan git (/playwright/.auth/). */
export function berkasSesi(akun: KunciAkun): string {
  return path.resolve("playwright/.auth", `${akun}.json`);
}

function nilai(kunci: string): string | undefined {
  const berkas = existsSync(".env.test") ? parse(readFileSync(".env.test")) : {};
  return berkas[kunci] ?? process.env[kunci];
}

function wajib(kunci: string): string {
  const isi = nilai(kunci);
  if (!isi) throw new Error(`${kunci} untuk uji E2E belum diatur (lihat .env.test.example)`);
  return isi;
}

export function kataSandiSeed(): string {
  return wajib("SEED_PASSWORD");
}

/** Variabel lingkungan server E2E dan seed. Nilainya tidak pernah dicetak. */
export function envE2E(): Record<string, string> {
  return {
    DATABASE_URL: pastikanBasisDataUji(nilai("DATABASE_URL")),
    BETTER_AUTH_SECRET: wajib("BETTER_AUTH_SECRET"),
    TERA_MASTER_KEY: wajib("TERA_MASTER_KEY"),
    SEED_PASSWORD: wajib("SEED_PASSWORD"),
    BETTER_AUTH_URL: URL_E2E,
    // Batas laju per IP dimatikan: semua permintaan uji datang dari satu IP.
    TERA_UJI: "1",
    // Tanpa jaringan: Pwned Passwords dan email dimatikan (token kosong → pengirim nonaktif di produksi).
    TERA_HIBP: "nonaktif",
    MAILTRAP_API_TOKEN: "",
    MAILTRAP_SANDBOX_ID: "",
  };
}
