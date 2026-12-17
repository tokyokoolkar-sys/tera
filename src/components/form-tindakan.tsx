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
 * Tindakan berdampak besar (hapus, rotasi kunci). Klik pertama hanya membuka konfirmasi;
 * tombol kedua yang mengirim formulir.
 */
export function FormKonfirmasi({
  aksi,
  label,
  peringatan,
  labelYakin,
  labelProses,
  varian = "bahaya",
}: {
  aksi: Aksi;
  label: string;
  peringatan: ReactNode;
  labelYakin: string;
  labelProses: string;
  varian?: "bahaya" | "garis";
}) {
  const [keadaan, kirim, sedangKirim] = useActionState(aksi, KEADAAN_AWAL);
  const [terbuka, setTerbuka] = useState(false);

  if (!terbuka) {
    return (
      <div className="flex flex-col items-start gap-2">
        <Tombol type="button" varian={varian} onClick={() => setTerbuka(true)}>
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
        <Tombol type="submit" varian={varian} disabled={sedangKirim}>
          {sedangKirim ? labelProses : labelYakin}
        </Tombol>
        <Tombol type="button" varian="garis" onClick={() => setTerbuka(false)} disabled={sedangKirim}>
          Batal
        </Tombol>
      </div>
      <PesanGalat pesan={keadaan.galat._form} />
    </form>
  );
}

export function FormHapus({ aksi, label, peringatan }: { aksi: Aksi; label: string; peringatan: ReactNode }) {
  return (
    <FormKonfirmasi
      aksi={aksi}
      label={label}
      peringatan={peringatan}
      labelYakin="Ya, hapus permanen"
      labelProses="Menghapus…"
    />
  );
}

/** Kirim ulang email pemberitahuan ke penerima, dengan status proses dan hasil. */
export function FormKirimUlangNotifikasi({ aksi }: { aksi: Aksi }) {
  const [keadaan, kirim, sedangKirim] = useActionState(aksi, KEADAAN_AWAL);
  return (
    <form action={kirim} className="mt-2 flex flex-col items-start gap-2">
      <Tombol type="submit" varian="garis" disabled={sedangKirim}>
        {sedangKirim ? "Mengirim email…" : "Kirim ulang email pemberitahuan"}
      </Tombol>
      <div role="status" aria-live="polite" className="text-sm empty:hidden">
        {keadaan.pesan ? <p className="text-sage">{keadaan.pesan}</p> : null}
        {keadaan.galat._form ? <p className="text-clay">{keadaan.galat._form}</p> : null}
      </div>
    </form>
  );
}

/**
 * Pencabutan kunci. Waktu dugaan bocor diisi dengan zona waktu peramban (datetime-local),
 * lalu dikirim sebagai ISO 8601 UTC agar server tidak perlu menebak zona waktu.
 */
export function FormCabutKunci({ aksi }: { aksi: Aksi }) {
  const [keadaan, kirim, sedangKirim] = useActionState(aksi, KEADAAN_AWAL);
  const [sejakIso, setSejakIso] = useState("");
  return (
    <form action={kirim} noValidate className="flex flex-col gap-4">
      <KolomArea
        id="alasan"
        label="Alasan pencabutan"
        wajib
        maxLength={200}
        defaultValue={keadaan.nilai?.alasan}
        galat={keadaan.galat.alasan}
      />
      <KolomTeks
        id="sejakLokal"
        type="datetime-local"
        label="Diduga bocor sejak"
        galat={keadaan.galat.sejak}
        onChange={(e) => setSejakIso(e.currentTarget.value ? new Date(e.currentTarget.value).toISOString() : "")}
        petunjuk="Kosongkan bila tidak tahu: dianggap sejak sekarang. Sertifikat yang ditandatangani kunci ini sejak waktu tersebut akan TIDAK SAH."
      />
      <input type="hidden" name="sejak" value={sejakIso} />
      <PesanGalat pesan={keadaan.galat._form} />
      <div>
        <Tombol type="submit" varian="bahaya" disabled={sedangKirim}>
          {sedangKirim ? "Mencabut…" : "Cabut kunci"}
        </Tombol>
      </div>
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
