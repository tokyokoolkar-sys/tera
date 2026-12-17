import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import { daftarSchema } from "./validasi/akun";

// Better Auth 1.x: email + kata sandi (hash scrypt bawaan), sesi disimpan di basis data
// sehingga dapat dicabut, cookie httpOnly (Secure otomatis di HTTPS).
// Peran tidak dapat diisi dari formulir pendaftaran (input: false): akun baru selalu PENERIMA.

export const auth = betterAuth({
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    autoSignIn: true,
  },
  user: {
    additionalFields: {
      role: { type: "string", required: false, defaultValue: "PENERIMA", input: false },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  rateLimit: {
    // Bawaan Better Auth hanya aktif di produksi; di sini diaktifkan juga saat pengembangan
    // agar perilaku yang diuji sama. Uji otomatis mematikannya lewat TERA_UJI.
    enabled: process.env.TERA_UJI !== "1",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 5 },
    },
  },
  hooks: {
    // Validasi pendaftaran di server dengan skema yang sama dengan formulir, sehingga
    // permintaan langsung ke /api/auth/sign-up/email tidak dapat melewati aturan nama dan email.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-up/email") return;
      const body = (ctx.body ?? {}) as Record<string, unknown>;
      const hasil = daftarSchema.safeParse({ name: body.name, email: body.email, password: body.password });
      if (!hasil.success) {
        throw new APIError("BAD_REQUEST", { message: hasil.error.issues[0]?.message ?? "Data pendaftaran tidak sah" });
      }
    }),
  },
  plugins: [nextCookies()],
});

export type Sesi = typeof auth.$Infer.Session;
