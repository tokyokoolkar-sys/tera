"use client";

import { useState, useTransition, type FormEvent } from "react";
import type { HasilTampil } from "@/lib/sertifikat/tampil";
import { HasilVerifikasi } from "./hasil-verifikasi";
import { Tombol } from "./ui/button";
import { KolomTeks } from "./ui/field";

const UKURAN_MAKS = 8 * 1024;

type Keadaan =
  | { tahap: "diam" }
  | { tahap: "galat"; pesan: string }
  | { tahap: "selesai"; hasil: HasilTampil };

/** Unggah berkas .tera.json. Berkas dibaca di peramban lalu diperiksa di server. */
export function FormBerkas({ periksa }: { periksa: (teks: string) => Promise<HasilTampil> }) {
  const [keadaan, setKeadaan] = useState<Keadaan>({ tahap: "diam" });
  const [sibuk, mulai] = useTransition();

  function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const berkas = new FormData(e.currentTarget).get("berkas");
    if (!(berkas instanceof File) || berkas.size === 0) {
      setKeadaan({ tahap: "galat", pesan: "Pilih berkas sertifikat terlebih dahulu" });
      return;
    }
    if (berkas.size > UKURAN_MAKS) {
      setKeadaan({ tahap: "galat", pesan: "Berkas lebih dari 8 KB; berkas sertifikat Tera berukuran di bawah 1 KB" });
      return;
    }
    mulai(async () => {
      try {
        setKeadaan({ tahap: "selesai", hasil: await periksa(await berkas.text()) });
      } catch {
        setKeadaan({ tahap: "galat", pesan: "Server tidak dapat dihubungi. Coba lagi beberapa saat lagi." });
      }
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <form onSubmit={kirim} noValidate className="flex flex-col gap-4">
        <KolomTeks
          id="berkas"
          type="file"
          label="Berkas sertifikat (.tera.json)"
          wajib
          accept=".json,application/json"
          className="file:mr-4 file:border-0 file:bg-ink file:px-3 file:py-1.5 file:text-bone"
          galat={keadaan.tahap === "galat" ? keadaan.pesan : undefined}
          petunjuk="Berkas tidak disimpan; isinya hanya dipakai untuk pemeriksaan."
        />
        <Tombol type="submit" varian="garis" disabled={sibuk} aria-busy={sibuk}>
          {sibuk ? "Memeriksa tanda tangan…" : "Periksa berkas"}
        </Tombol>
      </form>
      {keadaan.tahap === "selesai" ? <HasilVerifikasi hasil={keadaan.hasil} judul="h3" /> : null}
    </div>
  );
}
