"use client";

import { useActionState } from "react";
import { LABEL_PERAN_SERTIFIKAT, PERAN_SERTIFIKAT } from "@/lib/domain";
import { KEADAAN_AWAL, type KeadaanForm } from "@/lib/form";
import { Tombol } from "./ui/button";
import { KolomPilihan, KolomTeks } from "./ui/field";

export const PILIHAN_PERAN = PERAN_SERTIFIKAT.map((p) => ({ nilai: p, label: LABEL_PERAN_SERTIFIKAT[p] }));

/** Penerbitan sertifikat: server memvalidasi, mengenkripsi email, dan menandatangani payload. */
export function FormSertifikat({ aksi }: { aksi: (sebelum: KeadaanForm, data: FormData) => Promise<KeadaanForm> }) {
  const [keadaan, kirim, sedangKirim] = useActionState(aksi, KEADAAN_AWAL);
  const { galat, nilai = {} } = keadaan;

  return (
    <form action={kirim} noValidate className="flex flex-col gap-4">
      <KolomTeks
        id="namaPenerima"
        label="Nama penerima"
        wajib
        autoComplete="off"
        defaultValue={nilai.namaPenerima}
        galat={galat.namaPenerima}
        petunjuk="Tercetak di sertifikat dan ikut ditandatangani."
      />
      <KolomTeks
        id="emailPenerima"
        type="email"
        label="Email penerima"
        wajib
        autoComplete="off"
        defaultValue={nilai.emailPenerima}
        galat={galat.emailPenerima}
        petunjuk="Disimpan terenkripsi; tidak tercetak di sertifikat."
      />
      <KolomPilihan
        // <select> hanya membaca defaultValue saat dipasang; key memasangnya ulang setelah
        // server menolak, agar pilihan tidak kembali ke kosong saat React mereset formulir.
        key={nilai.peran ?? ""}
        id="peran"
        label="Peran"
        wajib
        pilihan={PILIHAN_PERAN}
        defaultValue={nilai.peran ?? ""}
        galat={galat.peran}
      />
      {galat._form ? (
        <p role="alert" className="text-sm font-medium text-clay">
          {galat._form}
        </p>
      ) : null}
      <Tombol type="submit" disabled={sedangKirim}>
        {sedangKirim ? "Menandatangani dan mengirim email…" : "Terbitkan sertifikat"}
      </Tombol>
      <div role="status" aria-live="polite" className="flex flex-col gap-1 text-sm empty:hidden">
        {keadaan.pesan ? <p className="text-sage">{keadaan.pesan}</p> : null}
        {keadaan.peringatan ? <p className="text-amber">{keadaan.peringatan}</p> : null}
      </div>
    </form>
  );
}
