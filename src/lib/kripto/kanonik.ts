// Serialisasi JSON kanonis untuk data yang ditandatangani.
//
// Aturannya adalah subset RFC 8785 (JCS): kunci objek diurutkan menurut unit kode UTF-16,
// tanpa spasi, string memakai escape JSON standar. Angka, boolean, null, dan larik sengaja
// tidak diizinkan agar tidak ada dua representasi untuk nilai yang sama (misalnya 1 vs 1.0).

export type NilaiKanonis = string | { readonly [kunci: string]: NilaiKanonis };

export function kanonis(nilai: NilaiKanonis): string {
  if (typeof nilai === "string") {
    return JSON.stringify(nilai);
  }
  if (nilai === null || typeof nilai !== "object" || Array.isArray(nilai)) {
    throw new TypeError(`Nilai kanonis hanya boleh string atau objek, bukan ${jenis(nilai)}`);
  }
  const bagian = Object.keys(nilai)
    .sort()
    .map((kunci) => {
      const isi = nilai[kunci];
      if (isi === undefined) {
        throw new TypeError(`Kunci "${kunci}" bernilai undefined`);
      }
      return `${JSON.stringify(kunci)}:${kanonis(isi)}`;
    });
  return `{${bagian.join(",")}}`;
}

/** Mem-parse teks dan memastikan teks itu sudah dalam bentuk kanonis. */
export function parseKanonis(teks: string): NilaiKanonis {
  let hasil: unknown;
  try {
    hasil = JSON.parse(teks);
  } catch {
    throw new Error("Payload bukan JSON yang sah");
  }
  const ulang = kanonis(hasil as NilaiKanonis);
  if (ulang !== teks) {
    throw new Error("Payload tidak dalam bentuk kanonis");
  }
  return hasil as NilaiKanonis;
}

function jenis(nilai: unknown): string {
  if (nilai === null) return "null";
  if (Array.isArray(nilai)) return "larik";
  return typeof nilai;
}
