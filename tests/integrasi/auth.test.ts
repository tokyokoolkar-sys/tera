import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as unduhBerkas } from "@/app/api/v1/sertifikat/[id]/berkas/route";
import { auth } from "@/lib/auth";
import { aktorDariHeader } from "@/lib/dal";
import { db } from "@/lib/db";
import { daftarSertifikat, terbitkanSertifikat } from "@/lib/layanan/sertifikat";
import { buatKegiatanUji, buatPengguna, CITRA, sandiAcak } from "./bantuan";
import { kotakSurel } from "./surel-palsu";

const ASAL = process.env.BETTER_AUTH_URL ?? "http://localhost:3100";

function kirim(jalur: string, body: unknown, cookie?: string): Promise<Response> {
  return auth.handler(
    new Request(`${ASAL}/api/auth${jalur}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: ASAL, ...(cookie ? { cookie } : {}) },
      body: JSON.stringify(body),
    }),
  );
}

function cookieDari(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}

async function daftarDanMasuk(nama: string, email: string) {
  const password = sandiAcak();
  const daftar = await kirim("/sign-up/email", { name: nama, email, password });
  expect(daftar.status).toBe(200);
  const masuk = await kirim("/sign-in/email", { email, password });
  return { masuk, cookie: cookieDari(masuk), password };
}

describe("autentikasi", () => {
  it("pendaftaran yang menyisipkan role PENERBIT tetap menjadi PENERIMA", async () => {
    const password = sandiAcak();
    const res = await kirim("/sign-up/email", { name: "Uji Peran", email: "uji@tera.test", password, role: "PENERBIT" });
    const user = await db.user.findUnique({ where: { email: "uji@tera.test" } });
    // Better Auth dapat menolak field input:false (400) atau mengabaikannya; keduanya aman.
    if (res.status === 200) expect(user?.role).toBe("PENERIMA");
    else expect(user).toBeNull();
  });

  it("pendaftaran divalidasi server: nama terlalu pendek dan kata sandi < 10 karakter ditolak", async () => {
    expect((await kirim("/sign-up/email", { name: "X", email: "x@tera.test", password: sandiAcak() })).status).toBe(400);
    expect((await kirim("/sign-up/email", { name: "Uji Sandi", email: "y@tera.test", password: "pendek" })).status).toBe(
      400,
    );
    expect(await db.user.count()).toBe(0);
  });

  it("kata sandi tersimpan sebagai hash, bukan teks asli", async () => {
    const { password } = await daftarDanMasuk("Citra Dewi", "citra@tera.test");
    const akun = await db.account.findFirstOrThrow({ where: { providerId: "credential" } });
    expect(akun.password).toBeTruthy();
    expect(akun.password).not.toContain(password);
  });

  it("kata sandi salah → 401 dengan pesan yang tidak membedakan email tak terdaftar", async () => {
    await daftarDanMasuk("Citra Dewi", "citra@tera.test");
    const salah = await kirim("/sign-in/email", { email: "citra@tera.test", password: sandiAcak() });
    const takAda = await kirim("/sign-in/email", { email: "tidak-ada@tera.test", password: sandiAcak() });
    expect(salah.status).toBe(401);
    expect(takAda.status).toBe(401);
    expect((await salah.json()).message).toBe((await takAda.json()).message);
  });

  it("10 kata sandi salah untuk satu akun → percobaan ke-11 ditolak 429 walau kata sandinya benar, juga dengan X-Forwarded-For berganti; akun lain tidak terdampak", async () => {
    const citra = await daftarDanMasuk("Citra Dewi", "citra@tera.test");
    const dedi = await daftarDanMasuk("Dedi Kurniawan", "dedi@tera.test");
    for (let i = 0; i < 10; i++) {
      const res = await auth.handler(
        new Request(`${ASAL}/api/auth/sign-in/email`, {
          method: "POST",
          headers: { "content-type": "application/json", origin: ASAL, "x-forwarded-for": `203.0.113.${i + 1}` },
          body: JSON.stringify({ email: "citra@tera.test", password: "kata-sandi-salah-sekali" }),
        }),
      );
      expect(res.status).toBe(401);
    }
    const terkunci = await kirim("/sign-in/email", { email: "citra@tera.test", password: citra.password });
    expect(terkunci.status).toBe(429);
    expect((await terkunci.json()).message).toMatch(/Terlalu banyak percobaan masuk untuk akun ini/);
    // Penolakan berulang tidak melemahkan kunci.
    for (let i = 0; i < 5; i++) {
      expect((await kirim("/sign-in/email", { email: "citra@tera.test", password: citra.password })).status).toBe(429);
    }
    expect((await kirim("/sign-in/email", { email: "dedi@tera.test", password: dedi.password })).status).toBe(200);
  });

  it("masuk dengan benar tidak ikut terhitung: 12 kali berhasil → semua 200; 9 salah, 1 benar, 9 salah → masih dapat masuk", async () => {
    const citra = await daftarDanMasuk("Citra Dewi", "citra@tera.test");
    const masuk = (password: string, i: number) =>
      auth.handler(
        new Request(`${ASAL}/api/auth/sign-in/email`, {
          method: "POST",
          headers: { "content-type": "application/json", origin: ASAL, "x-forwarded-for": `192.0.2.${i}` },
          body: JSON.stringify({ email: "citra@tera.test", password }),
        }),
      );
    for (let i = 1; i <= 12; i++) expect((await masuk(citra.password, i)).status).toBe(200);
    for (let i = 1; i <= 9; i++) expect((await masuk("kata-sandi-salah-sekali", 20 + i)).status).toBe(401);
    expect((await masuk(citra.password, 40)).status).toBe(200);
    for (let i = 1; i <= 9; i++) expect((await masuk("kata-sandi-salah-sekali", 40 + i)).status).toBe(401);
    expect((await masuk(citra.password, 60)).status).toBe(200);
  });

  it("30 percobaan kata sandi salah serentak untuk satu akun → paling banyak 10 diperiksa (401), sisanya 429", async () => {
    await daftarDanMasuk("Citra Dewi", "citra@tera.test");
    const hasil = await Promise.all(
      Array.from({ length: 30 }, (_, i) =>
        auth.handler(
          new Request(`${ASAL}/api/auth/sign-in/email`, {
            method: "POST",
            headers: { "content-type": "application/json", origin: ASAL, "x-forwarded-for": `198.51.100.${i + 1}` },
            body: JSON.stringify({ email: "citra@tera.test", password: "kata-sandi-salah-sekali" }),
          }),
        ),
      ),
    );
    const status = hasil.map((r) => r.status);
    expect(status.filter((s) => s === 401).length).toBeLessThanOrEqual(10);
    expect(status.filter((s) => s === 429).length).toBeGreaterThanOrEqual(20);
  });

  it("sesi dibaca dari cookie; tanpa cookie atau cookie palsu → tanpa aktor", async () => {
    const { cookie } = await daftarDanMasuk("Citra Dewi", "citra@tera.test");
    const aktor = await aktorDariHeader(new Headers({ cookie }));
    expect(aktor).toMatchObject({ email: "citra@tera.test", peran: "PENERIMA", emailTerverifikasi: false });
    expect(await aktorDariHeader(new Headers())).toBeNull();
    expect(await aktorDariHeader(new Headers({ cookie: "better-auth.session_token=palsu.palsu" }))).toBeNull();
  });

  it("keluar mencabut sesi di server; cookie lama tidak berlaku lagi", async () => {
    const { cookie } = await daftarDanMasuk("Citra Dewi", "citra@tera.test");
    const keluar = await kirim("/sign-out", {}, cookie);
    expect(keluar.status).toBe(200);
    expect(await aktorDariHeader(new Headers({ cookie }))).toBeNull();
  });
});

describe("unduh berkas (Route Handler)", () => {
  async function siapkan() {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    const kegiatan = await buatKegiatanUji(andi);
    const sertifikat = await terbitkanSertifikat(andi, kegiatan.id, CITRA);
    return { sertifikat };
  }

  function minta(id: string, cookie?: string) {
    const req = new Request(`${ASAL}/api/v1/sertifikat/${id}/berkas`, { headers: cookie ? { cookie } : {} });
    return unduhBerkas(req, { params: Promise.resolve({ id }) });
  }

  it("tanpa sesi → 401", async () => {
    const { sertifikat } = await siapkan();
    expect((await minta(sertifikat.id)).status).toBe(401);
  });

  it("penerima lain → 404; penerima pemilik dengan email terverifikasi → 200", async () => {
    const { sertifikat } = await siapkan();
    const dedi = await daftarDanMasuk("Dedi Kurniawan", "dedi@tera.test");
    expect((await minta(sertifikat.id, dedi.cookie)).status).toBe(404);

    const citra = await daftarDanMasuk("Citra Dewi", "citra@tera.test");
    // Belum terverifikasi: tidak boleh melihat sertifikat yang ditujukan ke emailnya.
    expect((await minta(sertifikat.id, citra.cookie)).status).toBe(404);
    await db.user.update({ where: { email: "citra@tera.test" }, data: { emailVerified: true } });
    const res = await minta(sertifikat.id, citra.cookie);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toMatch(/^attachment; filename="TERA-[0-9A-Z-]+\.tera\.json"$/);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
});

describe("verifikasi email (layanan email eksternal dalam alur pendaftaran)", () => {
  it("daftar → email verifikasi terkirim → tautan dibuka → email terverifikasi → sertifikat untuk email itu tampil", async () => {
    const andi = await buatPengguna("Andi Pratama", "PENERBIT");
    const kegiatan = await buatKegiatanUji(andi);
    await terbitkanSertifikat(andi, kegiatan.id, CITRA, { beritahu: false });

    const { cookie } = await daftarDanMasuk("Citra Dewi", CITRA.emailPenerima);
    const sebelum = await aktorDariHeader(new Headers({ cookie }));
    expect(sebelum?.emailTerverifikasi).toBe(false);
    expect(await daftarSertifikat(sebelum!)).toHaveLength(0);

    const surel = kotakSurel.find((p) => p.kategori === "verifikasi-email");
    expect(surel?.ke.email).toBe(CITRA.emailPenerima);
    const tautan = surel?.teks.match(/https?:\/\/\S+/)?.[0];
    expect(tautan).toMatch(/\/api\/auth\/verify-email\?token=/);

    const buka = await auth.handler(new Request(tautan!, { headers: { cookie } }));
    expect([200, 302]).toContain(buka.status);
    expect((await db.user.findUniqueOrThrow({ where: { email: CITRA.emailPenerima } })).emailVerified).toBe(true);
    const sesudah = await aktorDariHeader(new Headers({ cookie }));
    expect((await daftarSertifikat(sesudah!)).map((x) => x.namaPenerima)).toEqual([CITRA.namaPenerima]);
  });

  it("token verifikasi yang diubah → ditolak, email tetap belum terverifikasi", async () => {
    await daftarDanMasuk("Citra Dewi", CITRA.emailPenerima);
    const buka = await auth.handler(new Request(`${ASAL}/api/auth/verify-email?token=token.palsu.sekali`));
    expect(buka.status).not.toBe(200);
    expect((await db.user.findUniqueOrThrow({ where: { email: CITRA.emailPenerima } })).emailVerified).toBe(false);
  });
});

describe("pemeriksaan kata sandi bocor (Pwned Passwords) saat pendaftaran", () => {
  const semula = process.env.TERA_HIBP;
  afterEach(() => {
    process.env.TERA_HIBP = semula;
    vi.unstubAllGlobals();
  });

  function tiruHibp(jawab: (kataSandi: string) => Response | Promise<Response>, kataSandi: string) {
    process.env.TERA_HIBP = "aktif";
    const panggilan: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        panggilan.push(String(url));
        return jawab(kataSandi);
      }),
    );
    return panggilan;
  }

  it("kata sandi yang ada di daftar bocor → 400 KATA_SANDI_BOCOR, akun tidak dibuat, hanya awalan hash yang dikirim", async () => {
    const kataSandi = sandiAcak();
    const sha1 = createHash("sha1").update(kataSandi).digest("hex").toUpperCase();
    const panggilan = tiruHibp(() => new Response(`${sha1.slice(5)}:1234\r\n`), kataSandi);

    const res = await kirim("/sign-up/email", { name: "Eka Saputra", email: "eka@tera.test", password: kataSandi });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: "KATA_SANDI_BOCOR", message: expect.stringMatching(/1\.234 kali/) });
    expect(await db.user.count({ where: { email: "eka@tera.test" } })).toBe(0);
    expect(panggilan).toEqual([`https://api.pwnedpasswords.com/range/${sha1.slice(0, 5)}`]);
  });

  it("layanan Pwned Passwords tidak tersedia → pendaftaran tetap berjalan (fail-open, dicatat di log)", async () => {
    tiruHibp(() => new Response("", { status: 503 }), "");
    const res = await kirim("/sign-up/email", { name: "Eka Saputra", email: "eka@tera.test", password: sandiAcak() });
    expect(res.status).toBe(200);
    expect(await db.user.count({ where: { email: "eka@tera.test" } })).toBe(1);
  });
});
