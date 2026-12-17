"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

/** Tautan navigasi yang menandai halaman aktif dengan aria-current dan garis bawah warna cap. */
export function TautanNav({ href, children }: { href: ComponentProps<typeof Link>["href"]; children: string }) {
  const lokasi = usePathname();
  const tujuan = typeof href === "string" ? href : (href.pathname ?? "/");
  const aktif = tujuan === "/" ? lokasi === "/" : lokasi.startsWith(tujuan);
  return (
    <Link
      href={href}
      aria-current={aktif ? "page" : undefined}
      className="inline-flex min-h-11 items-center border-b-2 border-transparent px-1 text-sm hover:border-line aria-[current=page]:border-ember aria-[current=page]:font-medium"
    >
      {children}
    </Link>
  );
}
