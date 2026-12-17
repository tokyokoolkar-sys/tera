import { describe, expect, it } from "vitest";
import { GET as unduhBerkas } from "@/app/dasbor/sertifikat/[id]/berkas/route";
import { auth } from "@/lib/auth";
import { aktorDariHeader } from "@/lib/dal";
import { db } from "@/lib/db";
import { terbitkanSertifikat } from "@/lib/layanan/sertifikat";
import { buatKegiatanUji, buatPengguna, CITRA, sandiAcak } from "./bantuan";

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
    const req = new Request(`${ASAL}/dasbor/sertifikat/${id}/berkas`, { headers: cookie ? { cookie } : {} });
    // Route Handler hanya memakai request.headers; NextRequest tidak diperlukan untuk uji ini.
    return unduhBerkas(req as never, { params: Promise.resolve({ id }) });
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
