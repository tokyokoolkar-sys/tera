import type { HasilPeriksa } from "./periksa";

/** Hasil verifikasi untuk ditampilkan: ditambah sidik jari kunci penanda tangan bila ada. */
export type HasilTampil = HasilPeriksa & { sidikJariKunci?: string | null };
