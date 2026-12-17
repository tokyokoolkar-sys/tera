/**
 * Jalur tujuan setelah masuk, dari parameter ?kembali=. Hanya jalur relatif di situs ini
 * yang diterima; selain itu kembali ke /dasbor. Mencegah open redirect
 * (OWASP Unvalidated Redirects): "//evil.example", "/\evil.example", "https://…".
 */
export function jalurKembaliAman(masukan: string | null | undefined, cadangan = "/dasbor"): string {
  if (!masukan || masukan.length > 200) return cadangan;
  if (!masukan.startsWith("/") || masukan.startsWith("//") || masukan.startsWith("/\\")) return cadangan;
  // Karakter kendali (termasuk tab dan baris baru) dapat diabaikan peramban saat mem-parse URL.
  if (/[\u0000-\u001f\u007f]/.test(masukan)) return cadangan;
  return masukan;
}

/**
 * Mendekode segmen URL tanpa pernah melempar. Next.js menyerahkan params yang sudah didekode
 * ke Route Handler tetapi belum didekode ke halaman, jadi dekode ulang bisa bertemu `%` yatim
 * (URIError → 500). Bila gagal, nilai mentah dikembalikan dan validasi format yang menolaknya.
 */
export function dekodeSegmen(nilai: string): string {
  try {
    return decodeURIComponent(nilai);
  } catch {
    return nilai;
  }
}
