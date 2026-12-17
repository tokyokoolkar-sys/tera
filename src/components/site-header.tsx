import Link from "next/link";
import { TautanNav } from "./tautan-nav";

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-bone/90 backdrop-blur supports-[backdrop-filter]:bg-bone/75">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3">
        <Link href="/" className="flex min-h-11 items-center gap-2" aria-label="Tera, ke beranda">
          <span aria-hidden className="grid size-8 place-items-center rounded-full border-2 border-double border-ember">
            <span className="font-serif text-sm font-semibold text-ember">T</span>
          </span>
          <span className="font-serif text-xl">Tera</span>
        </Link>
        <nav aria-label="Navigasi utama" className="flex flex-wrap items-center gap-x-5">
          <TautanNav href="/verifikasi">Verifikasi</TautanNav>
          <TautanNav href="/dasbor">Dasbor</TautanNav>
          <TautanNav href="/masuk">Masuk</TautanNav>
        </nav>
      </div>
    </header>
  );
}
