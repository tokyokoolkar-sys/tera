import { createHash } from "node:crypto";

// Pemeriksaan kata sandi bocor lewat Have I Been Pwned "Pwned Passwords" (range API).
// k-anonymity: hanya 5 karakter pertama SHA-1 kata sandi yang dikirim; server mengembalikan
// semua sufiks berawalan itu, lalu pencocokan dilakukan di sini. Kata sandi dan hash lengkapnya
// tidak pernah meninggalkan server Tera.
// API: GET https://api.pwnedpasswords.com/range/{5 hex}, tanpa API key, tanpa batas laju;
// baris "SUFIKS:JUMLAH"; header Add-Padding: true menambah baris palsu berjumlah 0
// (haveibeenpwned.com/API/v3#PwnedPasswords).

export type HasilPwned =
  | { status: "aman" }
  | { status: "bocor"; jumlah: number }
  | { status: "tidak-tersedia"; alasan: "batas-waktu" | "jaringan" | "format" | `http-${number}` };

// Satu baris jawaban: sufiks SHA-1 35 karakter heksadesimal, titik dua, jumlah kemunculan.
const BARIS_RANGE = /^[0-9A-F]{35}:\d+$/i;

export async function periksaKataSandiBocor(
  kataSandi: string,
  opsi: { fetch?: typeof fetch; batasWaktuMs?: number } = {},
): Promise<HasilPwned> {
  const hash = createHash("sha1").update(kataSandi, "utf8").digest("hex").toUpperCase();
  const awalan = hash.slice(0, 5);
  const sufiks = hash.slice(5);
  try {
    const res = await (opsi.fetch ?? fetch)(`https://api.pwnedpasswords.com/range/${awalan}`, {
      headers: { "Add-Padding": "true", "User-Agent": "tera/0.3" },
      signal: AbortSignal.timeout(opsi.batasWaktuMs ?? 3000),
    });
    if (!res.ok) return { status: "tidak-tersedia", alasan: `http-${res.status}` };
    // Jawaban 200 yang bukan daftar range (halaman pemeliharaan, JSON galat, body kosong) tidak boleh dibaca sebagai
    // "sufiks tidak ditemukan = aman". Seluruh baris divalidasi dulu; satu baris asing membuat jawaban ditolak.
    const daftar = (await res.text()).split("\n").map((b) => b.trim()).filter(Boolean);
    if (daftar.length === 0 || !daftar.every((b) => BARIS_RANGE.test(b))) {
      return { status: "tidak-tersedia", alasan: "format" };
    }
    for (const baris of daftar) {
      const [sfx, jumlahTeks] = baris.split(":");
      if (sfx.toUpperCase() !== sufiks) continue;
      const jumlah = Number.parseInt(jumlahTeks, 10);
      // Baris padding selalu berjumlah 0 dan harus diabaikan.
      return jumlah > 0 ? { status: "bocor", jumlah } : { status: "aman" };
    }
    return { status: "aman" };
  } catch (galat) {
    const habisWaktu = galat instanceof DOMException && galat.name === "TimeoutError";
    return { status: "tidak-tersedia", alasan: habisWaktu ? "batas-waktu" : "jaringan" };
  }
}
