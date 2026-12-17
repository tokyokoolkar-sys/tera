// Pengodean biner ↔ teks yang dipakai seluruh modul kripto.

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export function keBase64Url(data: Uint8Array): string {
  return Buffer.from(data).toString("base64url");
}

/** Mendekode base64url secara ketat: karakter di luar alfabet atau padding ditolak. */
export function dariBase64Url(teks: string): Buffer {
  if (!/^[A-Za-z0-9_-]*$/.test(teks)) {
    throw new Error("Teks bukan base64url yang sah");
  }
  const hasil = Buffer.from(teks, "base64url");
  if (hasil.toString("base64url") !== teks) {
    throw new Error("Teks base64url tidak kanonis");
  }
  return hasil;
}

/** Base32 Crockford tanpa padding. Dipakai untuk kode yang dibaca manusia (tanpa I, L, O, U). */
export function keBase32Crockford(data: Uint8Array): string {
  let bit = 0;
  let nilai = 0;
  let hasil = "";
  for (const byte of data) {
    nilai = (nilai << 8) | byte;
    bit += 8;
    while (bit >= 5) {
      hasil += CROCKFORD[(nilai >>> (bit - 5)) & 31];
      bit -= 5;
    }
  }
  if (bit > 0) {
    hasil += CROCKFORD[(nilai << (5 - bit)) & 31];
  }
  return hasil;
}
