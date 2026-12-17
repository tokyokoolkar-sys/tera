"use client";

import { useState, type FormEvent } from "react";
import { LABEL_PERAN_SERTIFIKAT, PERAN_SERTIFIKAT } from "@/lib/domain";
import { galatPerField, type GalatField } from "@/lib/validasi/galat";
import { sertifikatBuatSchema } from "@/lib/validasi/sertifikat";
import { Tombol } from "./ui/button";
import { KolomPilihan, KolomTeks } from "./ui/field";

const PILIHAN_PERAN = PERAN_SERTIFIKAT.map((p) => ({ nilai: p, label: LABEL_PERAN_SERTIFIKAT[p] }));

/** v0.1: validasi sisi klien dengan skema Zod yang sama dengan server. Penyimpanan menyusul di v0.2. */
export function FormSertifikat() {
  const [galat, setGalat] = useState<GalatField>({});
  const [pesan, setPesan] = useState<string | null>(null);

  function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const hasil = sertifikatBuatSchema.safeParse({
      namaPenerima: data.get("namaPenerima"),
      emailPenerima: data.get("emailPenerima"),
      peran: data.get("peran"),
    });
    if (!hasil.success) {
      setGalat(galatPerField(hasil.error));
      setPesan(null);
      return;
    }
    setGalat({});
    setPesan(`Data ${hasil.data.namaPenerima} valid. Penandatanganan dan penyimpanan aktif mulai v0.2.`);
  }

  return (
    <form onSubmit={kirim} noValidate className="flex flex-col gap-4">
      <KolomTeks id="namaPenerima" label="Nama penerima" wajib galat={galat.namaPenerima} autoComplete="off" />
      <KolomTeks
        id="emailPenerima"
        type="email"
        label="Email penerima"
        wajib
        galat={galat.emailPenerima}
        petunjuk="Disimpan terenkripsi; tidak tercetak di sertifikat."
        autoComplete="off"
      />
      <KolomPilihan id="peran" label="Peran" wajib pilihan={PILIHAN_PERAN} galat={galat.peran} defaultValue="" />
      <Tombol type="submit">Terbitkan sertifikat</Tombol>
      {pesan ? (
        <p role="status" className="text-sm text-sage">
          {pesan}
        </p>
      ) : null}
    </form>
  );
}
