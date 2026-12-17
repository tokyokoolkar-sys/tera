import type { HasilVerifikasi } from "@/lib/sertifikat/verifikasi";

type StatusCap = HasilVerifikasi["status"] | "TIDAK_DITEMUKAN";

const TAMPILAN: Record<StatusCap, { label: string; sub: string; warna: string }> = {
  SAH: { label: "SAH", sub: "tanda tangan cocok", warna: "text-sage border-sage" },
  DICABUT: { label: "DICABUT", sub: "oleh penerbit", warna: "text-amber border-amber" },
  TIDAK_SAH: { label: "TIDAK SAH", sub: "tidak dapat diterima", warna: "text-amber border-amber" },
  PALSU: { label: "PALSU", sub: "tanda tangan gagal", warna: "text-clay border-clay" },
  TIDAK_DITEMUKAN: { label: "TIDAK ADA", sub: "kode tidak terdaftar", warna: "text-muted border-muted" },
};

/** Cap bulat bergaya stempel tera. Teks status juga tersedia untuk pembaca layar. */
export function StatusCap({ status }: { status: StatusCap }) {
  const t = TAMPILAN[status];
  return (
    <div
      role="img"
      aria-label={`Status: ${t.label}, ${t.sub}`}
      className={`cap-masuk grid size-36 shrink-0 -rotate-6 place-items-center rounded-full border-[3px] border-double ${t.warna}`}
    >
      <div className={`grid size-28 place-items-center rounded-full border ${t.warna}`}>
        <div className="text-center leading-tight">
          <div className="font-serif text-2xl font-semibold tracking-wide">{t.label}</div>
          <div className="mt-1 font-mono text-[0.65rem] uppercase tracking-widest">{t.sub}</div>
        </div>
      </div>
    </div>
  );
}
