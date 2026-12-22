import { describe, expect, it, vi } from "vitest";
import { periksaKataSandiBocor } from "@/lib/pwned";
import { buatPengirimMailtrap } from "@/lib/surel/mailtrap";
import { surelSertifikatTerbit } from "@/lib/surel/templat";

const pesan = surelSertifikatTerbit({
  email: "citra@tera.test",
  namaPenerima: "Citra <script>alert(1)</script>",
  namaKegiatan: "Seminar Keamanan Siber 2026",
  namaPenerbit: "Andi Pratama",
  kode: "TERA-0000-0000-0000-0001",
  urlVerifikasi: "http://localhost:3000/verifikasi/TERA-0000-0000-0000-0001",
  urlDaftar: "http://localhost:3000/daftar",
});

function pengirimDengan(fetchTiruan: typeof fetch) {
  return buatPengirimMailtrap({
    token: "token-uji",
    sandboxId: "12345",
    pengirim: { email: "tera@tera.test", nama: "Tera" },
    fetch: fetchTiruan,
  });
}

describe("templat email", () => {
  it("nama penerima di-escape di HTML (XSS di email) tetapi utuh di teks biasa", () => {
    expect(pesan.html).not.toContain("<script>");
    expect(pesan.html).toContain("&lt;script&gt;");
    expect(pesan.teks).toContain("TERA-0000-0000-0000-0001");
  });
});

describe("Mailtrap Email Sandbox", () => {
  it("mengirim POST ke /api/send/{sandbox_id} dengan header Api-Token dan body sesuai dokumentasi", async () => {
    const f = vi.fn<typeof fetch>(async () => Response.json({ success: true, message_ids: ["m-1"] }));
    const hasil = await pengirimDengan(f).kirim(pesan);
    expect(hasil).toEqual({ ok: true, idPesan: "m-1" });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://sandbox.api.mailtrap.io/api/send/12345");
    expect(init?.method).toBe("POST");
    expect((init?.headers as Record<string, string>)["Api-Token"]).toBe("token-uji");
    const body = JSON.parse(String(init?.body));
    expect(body).toMatchObject({
      from: { email: "tera@tera.test", name: "Tera" },
      to: [{ email: "citra@tera.test" }],
      subject: pesan.subjek,
      category: "sertifikat-terbit",
    });
  });

  it.each([
    [401, false, /Kredensial/],
    [429, true, /Batas kiriman/],
    [500, true, /bermasalah/],
    [400, false, /HTTP 400/],
  ])("HTTP %i → gagal (sementara=%s) tanpa meneruskan isi respons penyedia", async (status, sementara, pola) => {
    const f = vi.fn<typeof fetch>(async () =>
      Response.json({ success: false, errors: ["rahasia-akun-penyedia"] }, { status }),
    );
    const hasil = await pengirimDengan(f).kirim(pesan);
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) {
      expect(hasil.sementara).toBe(sementara);
      expect(hasil.alasan).toMatch(pola);
      expect(hasil.alasan).not.toContain("rahasia-akun-penyedia");
    }
  });

  it("gangguan jaringan dan batas waktu → gagal sementara, tidak melempar", async () => {
    const putus = await pengirimDengan(async () => {
      throw new TypeError("fetch failed");
    }).kirim(pesan);
    expect(putus).toMatchObject({ ok: false, sementara: true, alasan: expect.stringMatching(/tidak dapat dihubungi/) });

    const lambat = await pengirimDengan(async () => {
      throw new DOMException("waktu habis", "TimeoutError");
    }).kirim(pesan);
    expect(lambat).toMatchObject({ ok: false, sementara: true, alasan: expect.stringMatching(/tepat waktu/) });
  });
});

describe("Pwned Passwords (k-anonymity)", () => {
  // SHA-1("password") = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
  const SUFIKS = "1E4C9B93F3F0682250B6CF8331B7EE68FD8";

  it("hanya 5 karakter awalan SHA-1 yang dikirim; kata sandi tidak pernah ada di permintaan", async () => {
    const f = vi.fn<typeof fetch>(async () => new Response(`${SUFIKS}:52256179\r\nABCDEF:3`));
    const hasil = await periksaKataSandiBocor("password", { fetch: f });
    expect(hasil).toEqual({ status: "bocor", jumlah: 52256179 });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://api.pwnedpasswords.com/range/5BAA6");
    // Yang keluar hanya awalan 5 karakter: bukan sufiks hash, bukan kata sandi.
    expect(new URL(String(url)).pathname).toBe("/range/5BAA6");
    expect(JSON.stringify([url, init])).not.toContain(SUFIKS);
    expect((init?.headers as Record<string, string>)["Add-Padding"]).toBe("true");
  });

  it("baris padding berjumlah 0 tidak dianggap bocor", async () => {
    const hasil = await periksaKataSandiBocor("password", { fetch: async () => new Response(`${SUFIKS}:0`) });
    expect(hasil).toEqual({ status: "aman" });
  });

  it("sufiks tidak ada di daftar → aman", async () => {
    const hasil = await periksaKataSandiBocor("frasa-panjang-yang-unik-sekali", {
      fetch: async () => new Response(`${SUFIKS}:10\r\n0000000000000000000000000000000000A:1`),
    });
    expect(hasil).toEqual({ status: "aman" });
  });

  it("layanan menjawab 404: fetch tidak reject, res.ok false → tidak-tersedia, bukan dianggap aman", async () => {
    let dipanggil = 0;
    const hasil = await periksaKataSandiBocor("x", {
      fetch: async () => {
        dipanggil++;
        return new Response("Not Found", { status: 404 });
      },
    });
    expect(dipanggil).toBe(1);
    expect(hasil).toEqual({ status: "tidak-tersedia" });
  });

  it("layanan gagal atau tidak terjangkau → tidak-tersedia (pemanggil memutuskan fail-open)", async () => {
    expect(await periksaKataSandiBocor("x", { fetch: async () => new Response("", { status: 503 }) })).toEqual({
      status: "tidak-tersedia",
    });
    expect(
      await periksaKataSandiBocor("x", {
        fetch: async () => {
          throw new TypeError("fetch failed");
        },
      }),
    ).toEqual({ status: "tidak-tersedia" });
  });
});
