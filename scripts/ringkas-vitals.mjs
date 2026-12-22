// Ringkasan log web-vital (Modul 14): p75 per rute dan metrik dari baris log {"peristiwa":"web_vital",...}.
//
//   <log server> | node scripts/ringkas-vitals.mjs
//
// Baris yang bukan JSON atau bukan web_vital diabaikan, jadi log server dapat dialirkan apa adanya. p75 dipakai
// karena ambang Core Web Vitals dinilai pada persentil ke-75 kunjungan.
//
// Dikelompokkan juga per jenis navigasi. Next.js melaporkan navigasi klien ("soft-navigation") dan pemulihan
// bfcache sebagai metrik tersendiri; LCP-nya puluhan milidetik dan akan menarik p75 muatan penuh ("navigate") ke
// bawah bila dicampur. Bandingkan juga n LCP dengan n FCP per baris: LCP yang hilang terlihat sebagai selisihnya.
import { createInterface } from "node:readline";

const AMBANG = { LCP: [2500, 4000], INP: [200, 500], CLS: [0.1, 0.25], FCP: [1800, 3000], TTFB: [800, 1800] };

const per = new Map();
for await (const baris of createInterface({ input: process.stdin })) {
  const awal = baris.indexOf("{");
  if (awal < 0) continue;
  let d;
  try {
    d = JSON.parse(baris.slice(awal));
  } catch {
    continue;
  }
  if (d.peristiwa !== "web_vital") continue;
  const kunci = `${d.rute}\t${d.navigasi ?? "-"}\t${d.nama}`;
  if (!per.has(kunci)) per.set(kunci, []);
  per.get(kunci).push(d.nilai);
}

const p75 = (nilai) => {
  const urut = [...nilai].sort((a, b) => a - b);
  return urut[Math.min(urut.length - 1, Math.ceil(urut.length * 0.75) - 1)];
};
const status = (nama, v) => {
  const [baik, buruk] = AMBANG[nama] ?? [Infinity, Infinity];
  return v <= baik ? "baik" : v <= buruk ? "perlu perbaikan" : "buruk";
};

console.log(["rute", "navigasi", "metrik", "n", "p75", "status"].join("\t"));
for (const [kunci, nilai] of [...per.entries()].sort()) {
  const [rute, navigasi, nama] = kunci.split("\t");
  const v = p75(nilai);
  console.log([rute, navigasi, nama, nilai.length, nama === "CLS" ? v.toFixed(4) : Math.round(v), status(nama, v)].join("\t"));
}
