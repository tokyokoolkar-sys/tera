// Pengganti next/cache di Vitest. Uji integrasi memanggil Route Handler langsung tanpa server Next.js, dan di sana
// unstable_cache serta revalidateTag yang asli melempar ("incrementalCache missing", "static generation store
// missing"). Tiruan ini meniru cara kerja Next.js 16.5 yang dibaca dari node_modules/next/dist/server:
// - kunci cache = teks fungsi (fn.toString()) + keyParts + argumen (web/spec-extension/unstable-cache.js);
// - nilai disalin lewat JSON, dan entri tetap tersimpan setelah tagnya dibatalkan, seperti berkas di .next/cache;
// - pembatalan tag dicatat di memori proses (lib/incremental-cache/tags-manifest.external.js): profil
//   { expire: 0 } membuat entri yang lebih tua kedaluwarsa, profil lain (mis. "max") hanya menandainya basi sehingga
//   pembacaan berikutnya masih menerima nilai lama sekali sambil diperbarui.
// Batas waktu `revalidate` tidak ditiru. Perilaku Next.js yang sungguhan diperiksa terpisah pada build produksi
// (docs/praktikum/modul-09.md §2).

type Entri = { nilai: string; tags: string[]; waktu: number };

const simpanan = new Map<string, Entri>();
const catatanTag = new Map<string, { kedaluwarsa?: number; basi?: number }>();
let jam = 0;

/** Setiap pembatalan beserta profilnya, agar uji dapat memeriksa jalur dan profil yang dipakai. */
export const pembatalanTercatat: { tag: string; profil: unknown }[] = [];

/** Teks setiap fungsi yang pernah di-cache; dipakai untuk memeriksa bahwa kunci cache tidak bergantung pada bundel. */
export const teksFungsiDicache = new Set<string>();

export function kosongkanCacheTiruan() {
  simpanan.clear();
  catatanTag.clear();
  pembatalanTercatat.length = 0;
  teksFungsiDicache.clear();
}

/** Seperti restart server: entri di disk tetap ada, catatan pembatalan tag di memori proses hilang. */
export function lupakanPembatalanTag() {
  catatanTag.clear();
}

export function unstable_cache<A extends unknown[], R>(
  fn: (...argumen: A) => Promise<R>,
  keyParts: string[] = [],
  opsi: { tags?: string[]; revalidate?: number | false } = {},
) {
  const teks = fn.toString();
  teksFungsiDicache.add(teks);
  return async (...argumen: A): Promise<R> => {
    const kunci = JSON.stringify([teks, keyParts, argumen]);
    const ada = simpanan.get(kunci);
    if (ada) {
      const catatan = ada.tags.map((t) => catatanTag.get(t));
      const kedaluwarsa = catatan.some((c) => c?.kedaluwarsa !== undefined && c.kedaluwarsa > ada.waktu);
      const basi = catatan.some((c) => c?.basi !== undefined && c.basi > ada.waktu);
      if (!kedaluwarsa) {
        if (basi) simpanan.delete(kunci);
        return JSON.parse(ada.nilai) as R;
      }
    }
    const nilai = JSON.stringify(await fn(...argumen));
    simpanan.set(kunci, { nilai, tags: opsi.tags ?? [], waktu: ++jam });
    return JSON.parse(nilai) as R;
  };
}

export function revalidateTag(tag: string, profil?: unknown) {
  pembatalanTercatat.push({ tag, profil });
  const sekarang = ++jam;
  const segera = typeof profil === "object" && profil !== null && (profil as { expire?: number }).expire === 0;
  catatanTag.set(tag, segera ? { kedaluwarsa: sekarang, basi: sekarang } : { basi: sekarang });
}

// Server Action memanggilnya untuk halaman dasbor; tanpa server Next.js tidak ada yang perlu dibatalkan.
export function revalidatePath() {}
