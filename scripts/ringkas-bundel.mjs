// Ringkasan JavaScript klien per rute dari analisis Turbopack (Modul 14).
//
//   MSYS_NO_PATHCONV=1 npx next analyze export --snapshot <nama> --route <rute> > graf.jsonl
//   node scripts/ringkas-bundel.mjs graf.jsonl [jumlah-teratas]
//
// Hanya "part" JavaScript (.js) yang berada di .next/static/chunks (dikirim ke peramban) yang dihitung; CSS tidak. Ukuran "asli" adalah byte
// modul setelah minifikasi; "terkompresi" adalah perkiraan gzip dari analyzer. Modul dikelompokkan per paket
// node_modules dan per berkas sumber proyek, lalu dipisah antara chunk awal (dimuat saat halaman dibuka) dan chunk
// asinkron (dimuat lewat import() dinamis).
import { readFileSync } from "node:fs";

const [berkas, teratasArg] = process.argv.slice(2);
if (!berkas) {
  console.error("pakai: node scripts/ringkas-bundel.mjs <graf.jsonl> [jumlah-teratas]");
  process.exit(2);
}
const teratas = Number(teratasArg ?? 8);
const catatan = readFileSync(berkas, "utf8")
  .trim()
  .split("\n")
  .map((b) => JSON.parse(b));

const rute = catatan.find((c) => c.type === "route")?.route ?? "?";
const asinkron = new Set(
  catatan.filter((c) => c.type === "group" && c.kind === "async").flatMap((c) => c.outputs ?? []),
);
const bagian = catatan.filter(
  (c) => c.type === "part" && c.filename.includes("/static/chunks/") && c.filename.endsWith(".js"),
);

function kelompok(sumber) {
  // React dan React DOM dikirim di dalam paket next (next/dist/compiled/...); dipisah agar terlihat sendiri.
  const terkompilasi = sumber.match(/node_modules\/next\/dist\/compiled\/((?:@[^/]+\/)?[^/]+)/);
  if (terkompilasi) return `paket ${terkompilasi[1]} (lewat next)`;
  const m = sumber.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/);
  if (m) return `paket ${m[1]}`;
  return sumber.replace("[project]/", "");
}

const jumlah = (daftar) =>
  daftar.reduce((a, p) => ({ asli: a.asli + p.size, gzip: a.gzip + p.compressed_size }), { asli: 0, gzip: 0 });
const kib = (n) => `${(n / 1024).toFixed(1)} KiB`;

for (const [judul, saring] of [
  ["chunk awal", (p) => !asinkron.has(p.filename)],
  ["chunk asinkron (import dinamis)", (p) => asinkron.has(p.filename)],
]) {
  const daftar = bagian.filter(saring);
  const total = jumlah(daftar);
  console.log(`== ${rute}: ${judul}: ${kib(total.asli)} asli, ~${kib(total.gzip)} gzip, ${daftar.length} modul`);
  const per = new Map();
  for (const p of daftar) {
    const k = kelompok(p.source_path);
    const s = per.get(k) ?? { asli: 0, gzip: 0, n: 0 };
    s.asli += p.size;
    s.gzip += p.compressed_size;
    s.n += 1;
    per.set(k, s);
  }
  [...per.entries()]
    .sort((a, b) => b[1].asli - a[1].asli)
    .slice(0, teratas)
    .forEach(([k, s]) => console.log(`   ${kib(s.asli).padStart(10)}  ~${kib(s.gzip).padStart(9)} gzip  ${String(s.n).padStart(4)} modul  ${k}`));
  if (daftar.length > 0) {
    console.log("   modul tunggal terbesar:");
    [...daftar]
      .sort((a, b) => b.size - a.size)
      .slice(0, 3)
      .forEach((p) => console.log(`   ${kib(p.size).padStart(10)}  ~${kib(p.compressed_size).padStart(9)} gzip  ${p.source_path.replace("[project]/", "")}`));
  }
}
