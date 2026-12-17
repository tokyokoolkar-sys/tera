"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { POLA_KODE_SERTIFIKAT, normalkanKode } from "@/lib/kode";
import { Tombol } from "./ui/button";
import { KolomTeks } from "./ui/field";

/** Validasi sisi klien untuk kode sertifikat; server tetap memvalidasi ulang. */
export function validasiKode(masukan: string): string | null {
  if (!masukan.trim()) return "Kode wajib diisi";
  if (!POLA_KODE_SERTIFIKAT.test(normalkanKode(masukan))) {
    return "Format kode harus TERA-XXXX-XXXX-XXXX-XXXX (16 huruf/angka setelah TERA-)";
  }
  return null;
}

export function FormVerifikasiKode({ nilaiAwal = "" }: { nilaiAwal?: string }) {
  const router = useRouter();
  const [kode, setKode] = useState(nilaiAwal);
  const [galat, setGalat] = useState<string | null>(null);

  function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const pesan = validasiKode(kode);
    setGalat(pesan);
    if (pesan) return;
    router.push(`/verifikasi/${encodeURIComponent(normalkanKode(kode))}`);
  }

  return (
    <form onSubmit={kirim} noValidate className="flex flex-col gap-4">
      <KolomTeks
        id="kode"
        label="Kode sertifikat"
        wajib
        value={kode}
        onChange={(e) => setKode(e.target.value)}
        onBlur={() => kode && setGalat(validasiKode(kode))}
        placeholder="TERA-XXXX-XXXX-XXXX-XXXX"
        autoComplete="off"
        spellCheck={false}
        className="font-mono uppercase tracking-wider"
        galat={galat ?? undefined}
        petunjuk="Huruf O dan I dibaca sebagai angka 0 dan 1."
      />
      <Tombol type="submit">Periksa keaslian</Tombol>
    </form>
  );
}
