"use client";

import { useState, type FormEvent } from "react";
import { z } from "zod";
import { Tombol } from "@/components/ui/button";
import { KolomTeks } from "@/components/ui/field";
import { galatPerField, type GalatField } from "@/lib/validasi/galat";

const masukSchema = z.object({
  email: z.string().trim().pipe(z.email("Format email tidak valid")),
  password: z.string().min(1, "Kata sandi wajib diisi"),
});

export function FormMasuk() {
  const [galat, setGalat] = useState<GalatField>({});

  function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const hasil = masukSchema.safeParse({ email: data.get("email"), password: data.get("password") });
    setGalat(hasil.success ? { _form: "Autentikasi aktif mulai v0.3." } : galatPerField(hasil.error));
  }

  return (
    <form onSubmit={kirim} noValidate className="flex flex-col gap-4">
      <KolomTeks id="email" type="email" label="Email" wajib autoComplete="email" galat={galat.email} />
      <KolomTeks
        id="password"
        type="password"
        label="Kata sandi"
        wajib
        autoComplete="current-password"
        galat={galat.password}
      />
      {galat._form ? (
        <p role="alert" className="text-sm text-clay">
          {galat._form}
        </p>
      ) : null}
      <Tombol type="submit">Masuk</Tombol>
    </form>
  );
}
