import type { StatusKunci, StatusSertifikat } from "@/lib/domain";

const WARNA = {
  TERBIT: "text-sage",
  AKTIF: "text-sage",
  NONAKTIF: "text-muted",
  DICABUT: "text-clay",
} as const;

const LABEL: Record<StatusSertifikat | StatusKunci, string> = {
  TERBIT: "Terbit",
  AKTIF: "Aktif",
  NONAKTIF: "Nonaktif",
  DICABUT: "Dicabut",
};

/** Lencana status ringkas: titik berwarna + teks, sehingga status tidak hanya dibedakan oleh warna. */
export function Lencana({ status }: { status: StatusSertifikat | StatusKunci }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider ${WARNA[status]}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {LABEL[status]}
    </span>
  );
}
