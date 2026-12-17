"use client";

import { useActionState } from "react";
import { KATEGORI_KEGIATAN, LABEL_KATEGORI } from "@/lib/domain";
import { KEADAAN_AWAL, type KeadaanForm } from "@/lib/form";
import { Tombol } from "./ui/button";
import { KolomArea, KolomPilihan, KolomTeks } from "./ui/field";

const PILIHAN_KATEGORI = KATEGORI_KEGIATAN.map((k) => ({ nilai: k, label: LABEL_KATEGORI[k] }));

export interface NilaiKegiatan {
  nama?: string;
  deskripsi?: string;
  kategori?: string;
  lokasi?: string;
  tanggalMulai?: string;
  tanggalSelesai?: string;
}

/** Formulir buat/ubah kegiatan. Validasi utama di server; galatnya ditampilkan per kolom. */
export function FormKegiatan({
  aksi,
  nilaiAwal = {},
  labelKirim,
}: {
  aksi: (sebelum: KeadaanForm, data: FormData) => Promise<KeadaanForm>;
  nilaiAwal?: NilaiKegiatan;
  labelKirim: string;
}) {
  const [keadaan, kirim, sedangKirim] = useActionState(aksi, KEADAAN_AWAL);
  const nilai = { ...nilaiAwal, ...keadaan.nilai };
  const { galat } = keadaan;

  return (
    <form action={kirim} noValidate className="flex flex-col gap-5">
      <KolomTeks id="nama" label="Nama kegiatan" wajib defaultValue={nilai.nama} galat={galat.nama} maxLength={120} />
      <div className="grid gap-5 sm:grid-cols-2">
        <KolomPilihan
          // <select> hanya membaca defaultValue saat dipasang; key memasangnya ulang setelah
          // server menolak, agar pilihan tidak kembali ke kosong saat React mereset formulir.
          key={nilai.kategori ?? ""}
          id="kategori"
          label="Kategori"
          wajib
          pilihan={PILIHAN_KATEGORI}
          defaultValue={nilai.kategori ?? ""}
          galat={galat.kategori}
        />
        <KolomTeks id="lokasi" label="Lokasi" wajib defaultValue={nilai.lokasi} galat={galat.lokasi} maxLength={120} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <KolomTeks
          id="tanggalMulai"
          type="date"
          label="Tanggal mulai"
          wajib
          defaultValue={nilai.tanggalMulai}
          galat={galat.tanggalMulai}
        />
        <KolomTeks
          id="tanggalSelesai"
          type="date"
          label="Tanggal selesai"
          defaultValue={nilai.tanggalSelesai}
          galat={galat.tanggalSelesai}
          petunjuk="Kosongkan bila kegiatan berlangsung satu hari."
        />
      </div>
      <KolomArea
        id="deskripsi"
        label="Deskripsi"
        defaultValue={nilai.deskripsi}
        galat={galat.deskripsi}
        maxLength={1000}
      />
      {galat._form ? (
        <p role="alert" className="text-sm font-medium text-clay">
          {galat._form}
        </p>
      ) : null}
      <div>
        <Tombol type="submit" disabled={sedangKirim}>
          {sedangKirim ? "Menyimpan…" : labelKirim}
        </Tombol>
      </div>
    </form>
  );
}
