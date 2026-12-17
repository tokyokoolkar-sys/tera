// Mengubah keluaran reporter JSON Vitest menjadi laporan Markdown dengan kolom
// skenario, hasil yang diharapkan, hasil aktual, dan status (ketentuan Tugas 3 Pemweb).
//
// Pemakaian: npm run test:laporan
//   (menjalankan vitest dengan reporter JSON ke test-results/vitest.json, lalu skrip ini)
//
// Judul uji ditulis "skenario → hasil yang diharapkan". Judul tanpa panah dibaca sebagai
// pernyataan perilaku: skenarionya adalah kelompok `describe`, harapannya adalah judul itu.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const masukan = process.argv[2] ?? "test-results/vitest.json";
const keluaran = process.argv[3] ?? "docs/evaluasi/laporan-uji.md";

const hasil = JSON.parse(readFileSync(masukan, "utf8"));
const sel = (teks) => String(teks).replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim();
const relatif = (berkas) => path.relative(process.cwd(), berkas).split(path.sep).join("/");

const STATUS = { passed: "LULUS", failed: "GAGAL", skipped: "DILEWATI", pending: "DILEWATI", todo: "DILEWATI" };

function aktual(uji) {
  if (uji.status === "passed") return "Sesuai harapan; semua asersi terpenuhi";
  if (uji.status === "failed") {
    const pesan = (uji.failureMessages?.[0] ?? "").split("\n").find((b) => b.trim()) ?? "galat tidak diketahui";
    return `Tidak sesuai: ${pesan.slice(0, 160)}`;
  }
  return "Tidak dijalankan";
}

function pecah(uji) {
  const kelompok = uji.ancestorTitles.join(" › ");
  const i = uji.title.indexOf("→");
  if (i === -1) return { skenario: kelompok || "—", harapan: uji.title };
  const depan = uji.title.slice(0, i).trim();
  return { skenario: kelompok ? `${kelompok} › ${depan}` : depan, harapan: uji.title.slice(i + 1).trim() };
}

const berkas = [...hasil.testResults].sort((a, b) => relatif(a.name).localeCompare(relatif(b.name)));
const waktu = new Date(hasil.startTime);
const baris = [];

baris.push("# Laporan pengujian otomatis");
baris.push("");
baris.push("> Berkas ini dibuat otomatis oleh `npm run test:laporan` (`scripts/laporan-uji.mjs`) dari keluaran");
baris.push("> reporter JSON Vitest. Jangan disunting manual; jalankan ulang perintah untuk memperbaruinya.");
baris.push("");
baris.push(`- Waktu eksekusi: ${waktu.toISOString()}`);
baris.push(`- Node.js: ${process.version}`);
baris.push(
  `- Ringkasan: **${hasil.numPassedTests} lulus**, ${hasil.numFailedTests} gagal, ${hasil.numPendingTests + (hasil.numTodoTests ?? 0)} dilewati, dari ${hasil.numTotalTests} uji dalam ${berkas.length} berkas`,
);
baris.push("- Uji unit berjalan tanpa basis data; uji integrasi berjalan terhadap PostgreSQL `tera_test` yang dikosongkan sebelum setiap uji.");
baris.push("- Layanan eksternal (Mailtrap, Pwned Passwords) diganti tiruan dalam uji agar hasil dapat diulang tanpa jaringan.");
baris.push("");
baris.push("## Ringkasan per berkas");
baris.push("");
baris.push("| Berkas | Lulus | Gagal | Total |");
baris.push("|---|---:|---:|---:|");
for (const b of berkas) {
  const lulus = b.assertionResults.filter((u) => u.status === "passed").length;
  const gagal = b.assertionResults.filter((u) => u.status === "failed").length;
  baris.push(`| [\`${relatif(b.name)}\`](../../${relatif(b.name)}) | ${lulus} | ${gagal} | ${b.assertionResults.length} |`);
}

for (const b of berkas) {
  baris.push("");
  baris.push(`## \`${relatif(b.name)}\``);
  baris.push("");
  baris.push("| No | Skenario | Hasil yang diharapkan | Hasil aktual | Status |");
  baris.push("|---:|---|---|---|---|");
  b.assertionResults.forEach((u, i) => {
    const { skenario, harapan } = pecah(u);
    baris.push(`| ${i + 1} | ${sel(skenario)} | ${sel(harapan)} | ${sel(aktual(u))} | ${STATUS[u.status] ?? u.status} |`);
  });
}

mkdirSync(path.dirname(keluaran), { recursive: true });
writeFileSync(keluaran, `${baris.join("\n")}\n`);
console.log(`Laporan ditulis ke ${keluaran}: ${hasil.numPassedTests}/${hasil.numTotalTests} lulus.`);
if (hasil.numFailedTests > 0) process.exitCode = 1;
