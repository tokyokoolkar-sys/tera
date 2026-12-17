import Link from "next/link";
import { LABEL_PERAN_SERTIFIKAT, type PeranSertifikat, type StatusSertifikat } from "@/lib/domain";
import { formatTanggal } from "@/lib/format";
import { Lencana } from "./lencana";

export interface BarisSertifikat {
  id: string;
  kode: string;
  namaPenerima: string;
  peran: PeranSertifikat;
  status: StatusSertifikat;
  diterbitkanPada: Date;
  kegiatan: { id: string; nama: string; penerbit: { name: string } };
}

/** Tabel sertifikat. Kolom "kegiatan" disembunyikan pada halaman satu kegiatan. */
export function TabelSertifikat({
  baris,
  tampilkanKegiatan = true,
  tampilkanPenerbit = false,
}: {
  baris: BarisSertifikat[];
  tampilkanKegiatan?: boolean;
  tampilkanPenerbit?: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[36rem] text-left text-sm">
        <thead>
          <tr className="border-b border-ink/70 font-mono text-xs uppercase tracking-wider text-muted">
            <th scope="col" className="py-3 pr-3 font-normal">
              Penerima
            </th>
            {tampilkanKegiatan ? (
              <th scope="col" className="py-3 pr-3 font-normal">
                Kegiatan
              </th>
            ) : null}
            <th scope="col" className="py-3 pr-3 font-normal">
              Kode
            </th>
            <th scope="col" className="py-3 pr-3 font-normal">
              Terbit
            </th>
            <th scope="col" className="py-3 font-normal">
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {baris.map((s) => (
            <tr key={s.id} className="border-b border-line">
              <th scope="row" className="py-3 pr-3 font-medium">
                <Link
                  href={`/dasbor/sertifikat/${s.id}`}
                  className="underline decoration-line underline-offset-4 hover:decoration-ember"
                >
                  {s.namaPenerima}
                </Link>
                <span className="block text-xs font-normal text-muted">{LABEL_PERAN_SERTIFIKAT[s.peran]}</span>
              </th>
              {tampilkanKegiatan ? (
                <td className="py-3 pr-3">
                  {s.kegiatan.nama}
                  {tampilkanPenerbit ? (
                    <span className="block text-xs text-muted">{s.kegiatan.penerbit.name}</span>
                  ) : null}
                </td>
              ) : null}
              <td className="py-3 pr-3">
                <Link href={`/verifikasi/${s.kode}`} className="font-mono text-xs underline underline-offset-4">
                  {s.kode}
                </Link>
              </td>
              <td className="tabular py-3 pr-3 text-muted">{formatTanggal(s.diterbitkanPada)}</td>
              <td className="py-3">
                <Lencana status={s.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
