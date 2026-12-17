import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Peran } from "@/lib/dal";
import { sandiAcak } from "./bantuan";

export const ASAL = process.env.BETTER_AUTH_URL ?? "http://localhost:3100";

/** Mendaftar lewat Better Auth (jalur sungguhan), mengatur peran/verifikasi, lalu mengembalikan cookie sesi. */
export async function masukSebagai(
  nama: string,
  peran: Peran,
  opsi: { email?: string; terverifikasi?: boolean } = {},
): Promise<{ cookie: string; id: string; email: string }> {
  const email = opsi.email ?? `${nama.toLowerCase().replace(/\s+/g, ".")}@tera.test`;
  const password = sandiAcak();
  const daftar = await auth.handler(
    new Request(`${ASAL}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: ASAL },
      body: JSON.stringify({ name: nama, email, password }),
    }),
  );
  if (daftar.status !== 200) throw new Error(`Daftar gagal: ${daftar.status}`);
  const user = await db.user.update({
    where: { email },
    data: { role: peran, emailVerified: opsi.terverifikasi ?? true },
  });
  const masuk = await auth.handler(
    new Request(`${ASAL}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: ASAL },
      body: JSON.stringify({ email, password }),
    }),
  );
  const cookie = masuk.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  return { cookie, id: user.id, email };
}

type Handler<P> = (request: Request, ctx: { params: Promise<P> }) => Promise<Response>;

/** Memanggil Route Handler langsung dengan Request standar (tanpa server HTTP). */
export async function panggil<P = Record<string, never>>(
  handler: Handler<P>,
  opsi: {
    jalur: string;
    metode?: string;
    cookie?: string;
    body?: unknown;
    bodyMentah?: string;
    jenis?: string;
    origin?: string;
    params?: P;
  },
) {
  const headers: Record<string, string> = {};
  if (opsi.cookie) headers.cookie = opsi.cookie;
  if (opsi.origin) headers.origin = opsi.origin;
  const adaBody = opsi.body !== undefined || opsi.bodyMentah !== undefined;
  if (adaBody) headers["content-type"] = opsi.jenis ?? "application/json";
  const res = await handler(
    new Request(`${ASAL}${opsi.jalur}`, {
      method: opsi.metode ?? "GET",
      headers,
      body: adaBody ? (opsi.bodyMentah ?? JSON.stringify(opsi.body)) : undefined,
    }),
    { params: Promise.resolve((opsi.params ?? {}) as P) },
  );
  const teks = await res.text();
  return { status: res.status, header: res.headers, isi: teks ? JSON.parse(teks) : null };
}
