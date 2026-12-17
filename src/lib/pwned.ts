import { createHash } from "node:crypto";

// Pemeriksaan kata sandi bocor lewat Have I Been Pwned "Pwned Passwords" (range API).
// k-anonymity: hanya 5 karakter pertama SHA-1 kata sandi yang dikirim; server mengembalikan
// semua sufiks berawalan itu, lalu pencocokan dilakukan di sini. Kata sandi dan hash lengkapnya
// tidak pernah meninggalkan server Tera.
// API: GET https://api.pwnedpasswords.com/range/{5 hex}, tanpa API key, tanpa batas laju;
// baris "SUFIKS:JUMLAH"; header Add-Padding: true menambah baris palsu berjumlah 0
// (haveibeenpwned.com/API/v3#PwnedPasswords).

export type HasilPwned = { status: "aman" } | { status: "bocor"; jumlah: number } | { status: "tidak-tersedia" };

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
    if (!res.ok) return { status: "tidak-tersedia" };
    for (const baris of (await res.text()).split("\n")) {
      const [sfx, jumlahTeks] = baris.trim().split(":");
      if (sfx?.toUpperCase() !== sufiks) continue;
      const jumlah = Number.parseInt(jumlahTeks ?? "0", 10);
      // Baris padding selalu berjumlah 0 dan harus diabaikan.
      return jumlah > 0 ? { status: "bocor", jumlah } : { status: "aman" };
    }
    return { status: "aman" };
  } catch {
    return { status: "tidak-tersedia" };
  }
}
