"use client";

import { useActionState, useState, type ReactNode } from "react";
import { KEADAAN_AWAL, type KeadaanForm } from "@/lib/form";
import { Tombol } from "./ui/button";
import { KolomArea, KolomPilihan, KolomTeks } from "./ui/field";

type Aksi = (sebelum: KeadaanForm, data: FormData) => Promise<KeadaanForm>;

function PesanGalat({ pesan }: { pesan?: string }) {
  return pesan ? (
    <p role="alert" className="text-sm font-medium text-clay">
      {pesan}
    </p>
  ) : null;
}

/**
 * Tindakan yang tidak dapat dibatalkan (hapus). Klik pertama hanya membuka konfirmasi;
 * tombol kedua yang mengirim formulir.
 */
export function FormHapus({ aksi, label, peringatan }: { aksi: Aksi; label: string; peringatan: ReactNode }) {
  const [keadaan, kirim, sedangKirim] = useActionState(aksi, KEADAAN_AWAL);
  const [terbuka, setTerbuka] = useState(false);

  if (!terbuka) {
    return (
      <div className="flex flex-col gap-2">
        <Tombol type="button" varian="bahaya" onClick={() => setTerbuka(true)}>
          {label}
        </Tombol>
        <PesanGalat pesan={keadaan.galat._form} />
      </div>
    );
  }
  return (
    <form action={kirim} className="flex flex-col gap-3 border border-clay/40 bg-paper p-4">
      <p className="text-sm">{peringatan}</p>
      <div className="flex flex-wrap gap-3">
        <Tombol type="submit" varian="bahaya" disabled={sedangKirim}>
          {sedangKirim ? "Menghapus…" : "Ya, hapus permanen"}
        </Tombol>
        <Tombol type="button" varian="garis" onClick={() => setTerbuka(false)} disabled={sedangKirim}>
          Batal
        </Tombol>
      </div>
      <PesanGalat pesan={keadaan.galat._form} />
    </form>
  );
}

export function FormCabutSertifikat({ aksi }: { aksi: Aksi }) {
  const [keadaan, kirim, sedangKirim] = useActionState(aksi, KEADAAN_AWAL);
  return (
    <form action={kirim} noValidate className="flex flex-col gap-4">
      <KolomArea
        id="alasan"
        label="Alasan pencabutan"
        wajib
        maxLength={200}
        defaultValue={keadaan.nilai?.alasan}
        galat={keadaan.galat.alasan}
        petunjuk="Ditampilkan kepada siapa pun yang memeriksa sertifikat ini."
      />
      <PesanGalat pesan={keadaan.galat._form} />
      <div>
        <Tombol type="submit" varian="bahaya" disabled={sedangKirim}>
          {sedangKirim ? "Mencabut…" : "Cabut sertifikat"}
        </Tombol>
      </div>
    </form>
  );
}

export function FormKoreksiSertifikat({
  aksi,
  nilaiAwal,
  pilihanPeran,
}: {
  aksi: Aksi;
  nilaiAwal: { namaPenerima: string; peran: string };
  pilihanPeran: { nilai: string; label: string }[];
}) {
  const [keadaan, kirim, sedangKirim] = useActionState(aksi, KEADAAN_AWAL);
  const nilai = { ...nilaiAwal, ...keadaan.nilai };
  return (
    <form action={kirim} noValidate className="flex flex-col gap-4">
      <KolomTeks
        id="namaPenerima"
        label="Nama penerima"
        wajib
        defaultValue={nilai.namaPenerima}
        galat={keadaan.galat.namaPenerima}
      />
      <KolomPilihan
        // <select> hanya membaca defaultValue saat dipasang; key memasangnya ulang setelah
        // server menolak, agar pilihan tidak kembali ke kosong saat React mereset formulir.
        key={nilai.peran ?? ""}
        id="peran"
        label="Peran"
        wajib
        pilihan={pilihanPeran}
        defaultValue={nilai.peran}
        galat={keadaan.galat.peran}
      />
      <PesanGalat pesan={keadaan.galat._form} />
      <div>
        <Tombol type="submit" varian="garis" disabled={sedangKirim}>
          {sedangKirim ? "Menandatangani ulang…" : "Simpan koreksi"}
        </Tombol>
      </div>
    </form>
  );
}
