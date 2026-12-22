import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import { catat } from "./log";
import { pembatasMasuk } from "./batas-masuk";
import { periksaKataSandiBocor } from "./pwned";
import { pengirimSurel } from "./surel";
import { surelVerifikasi } from "./surel/templat";
import { daftarSchema } from "./validasi/akun";

// Better Auth 1.x: email + kata sandi (hash scrypt bawaan), sesi disimpan di basis data
// sehingga dapat dicabut, cookie httpOnly (Secure otomatis di HTTPS).
// Peran tidak dapat diisi dari formulir pendaftaran (input: false): akun baru selalu PENERIMA.

export const KODE_SANDI_BOCOR = "KATA_SANDI_BOCOR";

export const auth = betterAuth({
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    autoSignIn: true,
  },
  emailVerification: {
    // Email terverifikasi adalah syarat penerima melihat sertifikat yang ditujukan ke emailnya.
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60,
    sendVerificationEmail: async ({ user, url }) => {
      // Tidak ditunggu: waktu respons pendaftaran tidak boleh bergantung pada layanan email
      // (saran dokumentasi Better Auth untuk mencegah timing attack). Kegagalan dicatat.
      void pengirimSurel()
        .kirim(surelVerifikasi({ email: user.email, nama: user.name, url }))
        .then((hasil) => {
          if (!hasil.ok) catat("surel_gagal", { jenis: "verifikasi-email", pengguna: user.id, alasan: hasil.alasan });
        });
    },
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
      "/send-verification-email": { window: 60, max: 3 },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/sign-in/email") {
        // Batas per akun (lihat src/lib/batas-masuk.ts): tidak bergantung pada IP yang dapat dipalsukan.
        const email = (ctx.body as { email?: unknown } | undefined)?.email;
        // Periksa-dan-hitung sinkron sebelum kata sandi diperiksa, agar percobaan serentak ikut terhitung.
        const sisa = typeof email === "string" ? pembatasMasuk.mulai(email) : 0;
        if (sisa > 0) {
          catat("login_dikunci", { sisaDetik: sisa });
          throw new APIError("TOO_MANY_REQUESTS", {
            message: `Terlalu banyak percobaan masuk untuk akun ini. Coba lagi dalam ${Math.ceil(sisa / 60)} menit.`,
          });
        }
        return;
      }
      if (ctx.path !== "/sign-up/email") return;
      // 1. Validasi dengan skema yang sama dengan formulir, sehingga permintaan langsung ke
      //    /api/auth/sign-up/email tidak dapat melewati aturan nama dan email.
      const body = (ctx.body ?? {}) as Record<string, unknown>;
      const hasil = daftarSchema.safeParse({ name: body.name, email: body.email, password: body.password });
      if (!hasil.success) {
        throw new APIError("BAD_REQUEST", { message: hasil.error.issues[0]?.message ?? "Data pendaftaran tidak sah" });
      }
      // 2. Tolak kata sandi yang sudah ada di daftar kebocoran publik (NIST SP 800-63B §3.1.1.2).
      //    Bila layanan tidak tersedia, pendaftaran tetap jalan (fail-open) dan peristiwanya dicatat:
      //    ketersediaan pendaftaran lebih penting daripada pemeriksaan tambahan ini.
      if (process.env.TERA_HIBP === "nonaktif") return;
      const pwned = await periksaKataSandiBocor(hasil.data.password);
      if (pwned.status === "bocor") {
        catat("daftar_ditolak", { alasan: "kata_sandi_bocor" });
        throw new APIError("BAD_REQUEST", {
          code: KODE_SANDI_BOCOR,
          message: `Kata sandi ini sudah muncul ${pwned.jumlah.toLocaleString("id-ID")} kali dalam kebocoran data publik. Pilih kata sandi lain.`,
        });
      }
      if (pwned.status === "tidak-tersedia") {
        catat("layanan_eksternal_tidak_tersedia", { layanan: "pwned-passwords", alasan: pwned.alasan });
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/email") return;
      const email = (ctx.body as { email?: unknown } | undefined)?.email;
      const hasil = ctx.context.returned;
      if (hasil instanceof APIError) {
        // Email tidak dicatat (data pribadi); cukup status untuk mendeteksi tebak-kata-sandi massal.
        catat("login_gagal", { status: hasil.statusCode });
        // Percobaan sudah dihitung di hook before; hanya kata sandi salah (401) yang tetap dihitung.
        // 429 tidak dikembalikan: penolakan karena terkunci tidak pernah dihitung, jadi tidak boleh mengurangi.
        const dikembalikan = hasil.statusCode !== 401 && hasil.statusCode !== 429;
        if (dikembalikan && typeof email === "string") pembatasMasuk.batalkan(email);
      } else if (typeof email === "string") {
        pembatasMasuk.bersihkan(email);
      }
    }),
  },
  plugins: [nextCookies()],
});

export type Sesi = typeof auth.$Infer.Session;
