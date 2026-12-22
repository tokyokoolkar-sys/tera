"use client";

import { useReportWebVitals } from "next/web-vitals";
import { NAMA_VITAL, polaRute } from "@/lib/vitals";

// Mengirim Core Web Vitals pengguna nyata ke /api/vitals (Modul 14): nama metrik, nilai, rating, pola rute, dan
// jenis navigasi. Tanpa id metrik, URL lengkap, atau data pribadi.

type Metrik = Parameters<Parameters<typeof useReportWebVitals>[0]>[0];

const DIKIRIM = new Set<string>(NAMA_VITAL);

// Didefinisikan di luar komponen agar fungsi yang diberikan ke useReportWebVitals stabil antar-render.
function kirim(m: Metrik) {
  if (!DIKIRIM.has(m.name)) return;
  const isi = JSON.stringify({
    nama: m.name,
    nilai: Math.round(m.value * 1000) / 1000,
    rating: "rating" in m ? m.rating : undefined,
    rute: polaRute(location.pathname),
    navigasi: "navigationType" in m ? m.navigationType : undefined,
  });
  // sendBeacon dengan Blob ber-type application/json; string biasa akan terkirim sebagai text/plain dan ditolak.
  const blob = new Blob([isi], { type: "application/json" });
  if (!navigator.sendBeacon?.("/api/vitals", blob)) {
    void fetch("/api/vitals", {
      method: "POST",
      body: isi,
      headers: { "content-type": "application/json" },
      keepalive: true,
    }).catch(() => {});
  }
}

export function LaporVitals() {
  useReportWebVitals(kirim);
  return null;
}
