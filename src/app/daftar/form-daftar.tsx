"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Tombol } from "@/components/ui/button";
import { KolomTeks } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";
import { daftarSchema } from "@/lib/validasi/akun";
import { galatPerField, type GalatField } from "@/lib/validasi/galat";

export function FormDaftar() {
  const router = useRouter();
  const [galat, setGalat] = useState<GalatField>({});
  const [nilai, setNilai] = useState({ name: "", email: "" });
  const [sedangKirim, mulai] = useTransition();

  function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const masukan = {
      name: String(data.get("name") ?? ""),
      email: String(data.get("email") ?? ""),
      password: String(data.get("password") ?? ""),
    };
    setNilai({ name: masukan.name, email: masukan.email });
    const hasil = daftarSchema.safeParse({
      name: masukan.name || undefined,
      email: masukan.email || undefined,
      password: masukan.password || undefined,
    });
    if (!hasil.success) {
      setGalat(galatPerField(hasil.error));
      return;
    }
    mulai(async () => {
      const { error } = await authClient.signUp.email(hasil.data);
      if (error) {
        // Better Auth mengembalikan 422 untuk email yang sudah terdaftar.
        setGalat(
          error.status === 422
            ? { email: "Email ini sudah terdaftar. Silakan masuk." }
            : error.status === 429
              ? { _form: "Terlalu banyak percobaan. Tunggu satu menit lalu coba lagi." }
              : { _form: error.message ?? "Pendaftaran gagal. Coba lagi." },
        );
        return;
      }
      router.replace("/dasbor");
      router.refresh();
    });
  }

  return (
    <form onSubmit={kirim} noValidate className="flex flex-col gap-4">
      <KolomTeks id="name" label="Nama lengkap" wajib autoComplete="name" defaultValue={nilai.name} galat={galat.name} />
      <KolomTeks
        id="email"
        type="email"
        label="Email"
        wajib
        autoComplete="email"
        defaultValue={nilai.email}
        galat={galat.email}
        petunjuk="Gunakan email yang sama dengan yang Anda berikan kepada panitia."
      />
      <KolomTeks
        id="password"
        type="password"
        label="Kata sandi"
        wajib
        autoComplete="new-password"
        galat={galat.password}
        petunjuk="Minimal 10 karakter. Frasa yang panjang lebih kuat daripada simbol acak."
      />
      {galat._form ? (
        <p role="alert" className="text-sm font-medium text-clay">
          {galat._form}
        </p>
      ) : null}
      <Tombol type="submit" disabled={sedangKirim}>
        {sedangKirim ? "Membuat akun…" : "Buat akun"}
      </Tombol>
    </form>
  );
}
