"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { z } from "zod";
import { Tombol } from "@/components/ui/button";
import { KolomTeks } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";
import { muatUlangSesi } from "@/lib/sesi-klien";
import { galatPerField, type GalatField } from "@/lib/validasi/galat";

const masukSchema = z.object({
  email: z.string("Email wajib diisi").trim().pipe(z.email("Format email tidak valid")),
  password: z.string("Kata sandi wajib diisi").min(1, "Kata sandi wajib diisi"),
});

/** Pesan galat masuk. Sengaja tidak membedakan "email tidak terdaftar" dari "kata sandi salah". */
function pesanGalat(status: number, pesanServer?: string): string {
  // 429 berasal dari batas per IP (1 menit) atau batas per akun (15 menit); pesan server memuat lamanya.
  if (status === 429) {
    return pesanServer?.startsWith("Terlalu banyak") ? pesanServer : "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  }
  if (status === 401 || status === 400) return "Email atau kata sandi salah.";
  return "Layanan masuk sedang bermasalah. Coba beberapa saat lagi.";
}

export function FormMasuk({ kembali }: { kembali: string }) {
  const router = useRouter();
  const [galat, setGalat] = useState<GalatField>({});
  const [sedangKirim, mulai] = useTransition();

  function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const hasil = masukSchema.safeParse({ email: data.get("email") || undefined, password: data.get("password") || undefined });
    if (!hasil.success) {
      setGalat(galatPerField(hasil.error));
      return;
    }
    mulai(async () => {
      const { error } = await authClient.signIn.email(hasil.data);
      if (error) {
        setGalat({ _form: pesanGalat(error.status, error.message) });
        return;
      }
      void muatUlangSesi(); // kepala situs membaca sesi sendiri (src/lib/sesi-klien.ts)
      router.replace(kembali);
      router.refresh();
    });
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
        <p role="alert" className="text-sm font-medium text-clay">
          {galat._form}
        </p>
      ) : null}
      <Tombol type="submit" disabled={sedangKirim}>
        {sedangKirim ? "Memeriksa…" : "Masuk"}
      </Tombol>
    </form>
  );
}
