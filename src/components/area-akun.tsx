"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { authClient } from "@/lib/auth-client";
import { TautanNav } from "./tautan-nav";

/**
 * Bagian akun di kepala situs. Dibaca di klien agar halaman publik (beranda, verifikasi)
 * tetap dapat dirender statis; status masuk hanya memengaruhi tautan, bukan akses data.
 */
export function AreaAkun() {
  const { data: sesi, isPending } = authClient.useSession();
  const router = useRouter();
  const [sedangKeluar, mulai] = useTransition();

  if (isPending) return <span className="inline-block min-h-11 w-16" aria-hidden />;
  if (!sesi) return <TautanNav href="/masuk">Masuk</TautanNav>;

  return (
    <>
      <TautanNav href="/dasbor">Dasbor</TautanNav>
      <button
        type="button"
        disabled={sedangKeluar}
        onClick={() =>
          mulai(async () => {
            await authClient.signOut();
            router.replace("/");
            router.refresh();
          })
        }
        className="inline-flex min-h-11 items-center px-1 text-sm text-muted hover:text-ink disabled:opacity-60"
      >
        {sedangKeluar ? "Keluar…" : `Keluar (${sesi.user.name.split(" ")[0]})`}
      </button>
    </>
  );
}
