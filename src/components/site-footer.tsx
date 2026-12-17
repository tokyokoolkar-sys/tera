export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-sm text-muted md:flex-row md:justify-between">
        <p>
          <span className="font-serif text-ink">Tera</span> — produk mata kuliah Kriptografi dan Pengembangan
          Aplikasi Web, Universitas Pertamina. Data contoh bersifat sintetis.
        </p>
        <p className="shrink-0 font-mono text-xs whitespace-nowrap">Ed25519 · AES-256-GCM · HKDF-SHA256</p>
      </div>
    </footer>
  );
}
