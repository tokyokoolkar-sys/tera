// Pengganti next/cache di Vitest. Uji integrasi memanggil Route Handler langsung tanpa server Next.js, dan di sana
// unstable_cache serta revalidateTag yang asli melempar ("incrementalCache missing", "static generation store
// missing"). Tiruan ini meniru semantik yang dipakai Tera: nilai disimpan per keyParts dan argumen, disalin lewat JSON
// seperti cache data Next.js, lalu dihapus bila salah satu tagnya dibatalkan. Perilaku cache Next.js yang sungguhan
// diperiksa terpisah pada build produksi (docs/praktikum/modul-09.md §2).

type Entri = { nilai: string; tags: string[] };

const simpanan = new Map<string, Entri>();

/** Setiap pembatalan beserta profilnya, agar uji dapat memeriksa jalur dan profil yang dipakai. */
export const pembatalanTercatat: { tag: string; profil: unknown }[] = [];

export function kosongkanCacheTiruan() {
  simpanan.clear();
  pembatalanTercatat.length = 0;
}

export function unstable_cache<A extends unknown[], R>(
  fn: (...argumen: A) => Promise<R>,
  keyParts: string[] = [],
  opsi: { tags?: string[]; revalidate?: number | false } = {},
) {
  return async (...argumen: A): Promise<R> => {
    const kunci = JSON.stringify([keyParts, argumen]);
    const ada = simpanan.get(kunci);
    if (ada) return JSON.parse(ada.nilai) as R;
    const nilai = JSON.stringify(await fn(...argumen));
    simpanan.set(kunci, { nilai, tags: opsi.tags ?? [] });
    return JSON.parse(nilai) as R;
  };
}

export function revalidateTag(tag: string, profil?: unknown) {
  pembatalanTercatat.push({ tag, profil });
  for (const [kunci, entri] of simpanan) if (entri.tags.includes(tag)) simpanan.delete(kunci);
}

// Server Action memanggilnya untuk halaman dasbor; tanpa server Next.js tidak ada yang perlu dibatalkan.
export function revalidatePath() {}
