"use client";

import { useState } from "react";
import { Tombol } from "./ui/button";

type Keadaan = { tahap: "diam" } | { tahap: "mengirim" } | { tahap: "terkirim" } | { tahap: "galat"; pesan: string };

/**
 * Meminta tautan verifikasi baru lewat layanan email, dengan indikator proses dan galat.
 * Klien Better Auth dimuat dengan import() saat tombol diklik, agar tidak ikut di bundel dasbor (Modul 14).
 */
export function KirimUlangVerifikasi({ email }: { email: string }) {
  const [keadaan, setKeadaan] = useState<Keadaan>({ tahap: "diam" });

  async function kirim() {
    setKeadaan({ tahap: "mengirim" });
    const { authClient } = await import("@/lib/auth-client");
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: "/dasbor?pesan=email-terverifikasi" });
    if (!error) {
      setKeadaan({ tahap: "terkirim" });
      return;
    }
    setKeadaan({
      tahap: "galat",
      pesan:
        error.status === 429
          ? "Terlalu sering meminta tautan. Tunggu satu menit lalu coba lagi."
          : "Tautan belum dapat dikirim. Coba lagi beberapa saat lagi.",
    });
  }

  return (
    <div className="mt-3 flex flex-col items-start gap-2">
      <Tombol type="button" varian="garis" onClick={kirim} disabled={keadaan.tahap === "mengirim"}>
        {keadaan.tahap === "mengirim" ? "Mengirim tautan…" : "Kirim ulang tautan verifikasi"}
      </Tombol>
      <p role="status" aria-live="polite" className="text-sm empty:hidden">
        {keadaan.tahap === "terkirim" ? (
          <span className="text-sage">Tautan baru telah dikirim. Periksa kotak masuk email Anda.</span>
        ) : keadaan.tahap === "galat" ? (
          <span className="text-clay">{keadaan.pesan}</span>
        ) : null}
      </p>
    </div>
  );
}
