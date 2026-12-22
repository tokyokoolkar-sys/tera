// Problem Details for HTTP APIs (RFC 9457). Setiap galat API berbentuk
// { type, title, status, detail, instance?, ...ekstensi } dengan Content-Type application/problem+json.
// `type` menunjuk ke dokumentasi jenis masalah di repositori (docs/api/masalah.md).

const BASIS_TIPE = "https://github.com/tokyokoolkar-sys/tera/blob/main/docs/api/masalah.md#";

export const JENIS_MASALAH = {
  "permintaan-tidak-sah": { status: 400, judul: "Permintaan tidak sah" },
  "tidak-terautentikasi": { status: 401, judul: "Perlu masuk" },
  dilarang: { status: 403, judul: "Tidak berwenang" },
  "asal-ditolak": { status: 403, judul: "Asal permintaan ditolak" },
  "tidak-ditemukan": { status: 404, judul: "Tidak ditemukan" },
  konflik: { status: 409, judul: "Konflik dengan keadaan saat ini" },
  "terlalu-besar": { status: 413, judul: "Isi permintaan terlalu besar" },
  "media-tidak-didukung": { status: 415, judul: "Jenis media tidak didukung" },
  validasi: { status: 422, judul: "Data tidak valid" },
  "terlalu-banyak": { status: 429, judul: "Terlalu banyak permintaan" },
  "galat-server": { status: 500, judul: "Galat server" },
  "layanan-eksternal": { status: 502, judul: "Layanan eksternal gagal" },
} as const;

export type JenisMasalah = keyof typeof JENIS_MASALAH;

export interface GalatField {
  field: string;
  pesan: string;
}

export function masalah(
  jenis: JenisMasalah,
  detail: string,
  opsi: { instance?: string; galat?: GalatField[]; header?: Record<string, string> } = {},
): Response {
  const { status, judul } = JENIS_MASALAH[jenis];
  const isi = {
    type: `${BASIS_TIPE}${jenis}`,
    title: judul,
    status,
    detail,
    ...(opsi.instance ? { instance: opsi.instance } : {}),
    // Anggota ekstensi (RFC 9457 §3.2): daftar galat per field untuk 422.
    ...(opsi.galat ? { errors: opsi.galat } : {}),
  };
  return new Response(JSON.stringify(isi), {
    status,
    headers: { "Content-Type": "application/problem+json", "Cache-Control": "no-store", ...opsi.header },
  });
}

/**
 * Satu halaman daftar: `{ data, berikutnya }`, ditambah header Link rel="next" (RFC 8288) bila masih ada halaman.
 * URI di Link relatif terhadap permintaan dan mempertahankan parameter lain (mis. `cari`).
 */
export function jsonHalaman(request: Request, hasil: { data: unknown[]; berikutnya: string | null }): Response {
  if (!hasil.berikutnya) return json(hasil);
  const url = new URL(request.url);
  url.searchParams.set("setelah", hasil.berikutnya);
  return json(hasil, { header: { Link: `<${url.pathname}${url.search}>; rel="next"` } });
}

export function json(data: unknown, init: { status?: number; header?: Record<string, string> } = {}): Response {
  return new Response(JSON.stringify(data), {
    status: init.status ?? 200,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...init.header },
  });
}
