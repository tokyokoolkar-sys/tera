"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { tandaiKeluar, useSesi } from "@/lib/sesi-klien";
import { TautanNav } from "./tautan-nav";

/**
 * Bagian akun di kepala situs. Dibaca di klien agar halaman publik (beranda, verifikasi)
 * tetap dapat dirender statis; status masuk hanya memengaruhi tautan, bukan akses data.
 * Klien Better Auth dimuat dengan import() saat "Keluar" diklik, bukan di setiap halaman (Modul 14).
 */
export function AreaAkun() {
  const sesi = useSesi();
  const router = useRouter();
  const [sedangKeluar, mulai] = useTransition();

  if (sesi.status === "memuat") return <span className="inline-block min-h-11 w-16" aria-hidden />;
  if (!sesi.nama) return <TautanNav href="/masuk">Masuk</TautanNav>;

  return (
    <>
      <TautanNav href="/dasbor">Dasbor</TautanNav>
      <button
        type="button"
        disabled={sedangKeluar}
        onClick={() =>
          mulai(async () => {
            const { authClient } = await import("@/lib/auth-client");
            await authClient.signOut();
            tandaiKeluar();
            router.replace("/");
            router.refresh();
          })
        }
        className="inline-flex min-h-11 items-center px-1 text-sm text-muted hover:text-ink disabled:opacity-60"
      >
        {sedangKeluar ? "Keluar…" : `Keluar (${sesi.nama.split(" ")[0]})`}
      </button>
    </>
  );
}
