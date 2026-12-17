import Link from "next/link";
import type { ComponentProps } from "react";

type Varian = "utama" | "garis" | "bahaya" | "teks";

const DASAR =
  "inline-flex min-h-11 items-center justify-center gap-2 px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60";

const VARIAN: Record<Varian, string> = {
  // Bayangan pejal di bawah memberi tombol "ketebalan" agar tidak tenggelam di latar kertas.
  utama: "bg-ember text-white shadow-[0_3px_0_var(--color-ember-dark)] hover:bg-ember-dark active:translate-y-px",
  garis: "border border-ink/80 bg-paper text-ink hover:bg-bone",
  bahaya: "border border-clay text-clay hover:bg-clay hover:text-white",
  teks: "px-0 text-ink underline decoration-line underline-offset-4 hover:decoration-ember",
};

export function kelasTombol(varian: Varian = "utama", tambahan = ""): string {
  return `${DASAR} ${VARIAN[varian]} ${tambahan}`.trim();
}

export function Tombol({
  varian = "utama",
  className = "",
  ...props
}: ComponentProps<"button"> & { varian?: Varian }) {
  return <button className={kelasTombol(varian, className)} {...props} />;
}

export function TautanTombol({
  varian = "utama",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { varian?: Varian }) {
  return <Link className={kelasTombol(varian, className)} {...props} />;
}
