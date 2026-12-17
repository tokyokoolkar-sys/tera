import type { ReactNode } from "react";

export function KepalaHalaman({
  label,
  judul,
  keterangan,
  aksi,
}: {
  label?: string;
  judul: ReactNode;
  keterangan?: ReactNode;
  aksi?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 border-b border-line pb-6 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        {label ? <p className="font-mono text-xs uppercase tracking-widest text-muted">{label}</p> : null}
        <h1 className="mt-2 font-serif text-3xl leading-tight md:text-4xl">{judul}</h1>
        {keterangan ? <p className="mt-3 text-muted">{keterangan}</p> : null}
      </div>
      {aksi ? <div className="flex flex-wrap gap-3">{aksi}</div> : null}
    </header>
  );
}

export function KeadaanKosong({ judul, keterangan, aksi }: { judul: string; keterangan: string; aksi?: ReactNode }) {
  return (
    <div className="border border-dashed border-line px-6 py-12 text-center">
      <p className="font-serif text-xl">{judul}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">{keterangan}</p>
      {aksi ? <div className="mt-6 flex justify-center">{aksi}</div> : null}
    </div>
  );
}
