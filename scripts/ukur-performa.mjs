// Pengukuran Lighthouse untuk Modul 14: lima ulangan per halaman pada build produksi, median dan rentangnya.
//
//   node scripts/ukur-performa.mjs <url-dasar> <label> <folder-keluaran> [kode-sertifikat]
//
// Halaman /dasbor diukur sebagai penerbit seed (Andi). Kata sandi dibaca dari SEED_PASSWORD (atau .env) dan tidak
// pernah dicetak. Cookie sesi dikirim ke Lighthouse lewat --extra-headers, lalu DIHAPUS dari setiap laporan
// JSON yang disimpan (configSettings.extraHeaders), dan sesi dikeluarkan (sign-out) setelah pengukuran selesai.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parse } from "dotenv";

const [dasar, label, keluaran, kode] = process.argv.slice(2);
if (!dasar || !label || !keluaran) {
  console.error("pakai: node scripts/ukur-performa.mjs <url-dasar> <label> <folder-keluaran> [kode-sertifikat]");
  process.exit(2);
}
const ULANGAN = Number(process.env.ULANGAN ?? 5);
const LIGHTHOUSE = "lighthouse@13.9.1";

const halaman = [
  { nama: "beranda", jalur: "/" },
  ...(kode ? [{ nama: "verifikasi-hasil", jalur: `/verifikasi/${kode}`, tampil: "/verifikasi/{kode}" }] : []),
  { nama: "dasbor-penerbit", jalur: "/dasbor", masuk: true },
];

function sandiSeed() {
  const berkas = existsSync(".env") ? parse(readFileSync(".env")) : {};
  const nilai = process.env.SEED_PASSWORD ?? berkas.SEED_PASSWORD;
  if (!nilai) throw new Error("SEED_PASSWORD tidak ditemukan");
  return nilai;
}

async function masuk() {
  const res = await fetch(`${dasar}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: dasar },
    body: JSON.stringify({ email: "andi.penerbit@tera.test", password: sandiSeed() }),
  });
  if (!res.ok) throw new Error(`masuk gagal: HTTP ${res.status}`);
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  if (!cookie.includes("session_token")) throw new Error("cookie sesi tidak diterima");
  return cookie;
}

async function keluar(cookie) {
  const res = await fetch(`${dasar}/api/auth/sign-out`, { method: "POST", headers: { cookie, origin: dasar } });
  console.log(`sesi pengukuran dikeluarkan: HTTP ${res.status}`);
}

function median(nilai) {
  const urut = [...nilai].sort((a, b) => a - b);
  return urut[Math.floor(urut.length / 2)];
}

function ambilMetrik(lhr) {
  const a = lhr.audits;
  const ringkasan = a["resource-summary"]?.details?.items ?? [];
  const byte = (jenis) => ringkasan.find((i) => i.resourceType === jenis)?.transferSize ?? 0;
  const elemenLcp = a["largest-contentful-paint-element"]?.details?.items?.[0]?.items?.[0]?.node;
  const pergeseran = (a["layout-shifts"]?.details?.items ?? []).map((i) => ({
    skor: Number(i.score?.toFixed?.(4) ?? i.score),
    elemen: i.node?.selector,
  }));
  return {
    skor: Math.round((lhr.categories.performance.score ?? 0) * 100),
    fcp: a["first-contentful-paint"].numericValue,
    lcp: a["largest-contentful-paint"].numericValue,
    tbt: a["total-blocking-time"].numericValue,
    cls: a["cumulative-layout-shift"].numericValue,
    si: a["speed-index"].numericValue,
    ttfb: a["server-response-time"]?.numericValue ?? null,
    jsByte: byte("script"),
    fontByte: byte("font"),
    totalByte: byte("total"),
    elemenLcp: elemenLcp ? { selector: elemenLcp.selector, cuplikan: elemenLcp.snippet?.slice(0, 160) } : null,
    pergeseran,
  };
}

async function main() {
  mkdirSync(keluaran, { recursive: true });
  const cookie = halaman.some((h) => h.masuk) ? await masuk() : null;
  const berkasHeader = path.join(keluaran, ".header-sementara.json");
  const hasil = [];
  try {
    for (const h of halaman) {
      const runs = [];
      for (let i = 1; i <= ULANGAN; i++) {
        const target = path.join(keluaran, `${h.nama}-${label}-${i}.json`);
        const argumen = [
          "--offline",
          LIGHTHOUSE,
          `${dasar}${h.jalur}`,
          "--only-categories=performance",
          "--output=json",
          `--output-path=${target}`,
          "--chrome-flags=--headless=new",
          "--quiet",
        ];
        if (h.masuk) {
          writeFileSync(berkasHeader, JSON.stringify({ Cookie: cookie }));
          argumen.push(`--extra-headers=${berkasHeader}`);
        }
        execFileSync("npx", argumen, { stdio: "inherit", shell: process.platform === "win32" });
        const lhr = JSON.parse(readFileSync(target, "utf8"));
        // Cookie sesi tidak boleh tersimpan di laporan: hapus header tambahan dari konfigurasi yang dicatat.
        delete lhr.configSettings.extraHeaders;
        if (h.tampil) {
          lhr.requestedUrl = lhr.requestedUrl.replace(h.jalur, h.tampil);
          lhr.finalDisplayedUrl = lhr.finalDisplayedUrl.replace(h.jalur, h.tampil);
          lhr.mainDocumentUrl = lhr.mainDocumentUrl?.replace(h.jalur, h.tampil);
        }
        let teks = JSON.stringify(lhr);
        if (cookie) teks = teks.split(cookie).join("<cookie>");
        if (kode) teks = teks.split(kode).join("{kode}");
        writeFileSync(target, teks);
        runs.push({ ulangan: i, waktu: lhr.fetchTime, ...ambilMetrik(lhr) });
        console.log(`${h.nama} #${i}: skor ${runs.at(-1).skor}, LCP ${Math.round(runs.at(-1).lcp)} ms`);
      }
      const angka = (k) => runs.map((r) => r[k]);
      const ringkas = Object.fromEntries(
        ["skor", "fcp", "lcp", "tbt", "cls", "si", "ttfb", "jsByte", "fontByte", "totalByte"].map((k) => [
          k,
          { median: median(angka(k)), min: Math.min(...angka(k)), maks: Math.max(...angka(k)) },
        ]),
      );
      hasil.push({ halaman: h.tampil ?? h.jalur, ulangan: ULANGAN, median: ringkas, runs });
    }
  } finally {
    rmSync(berkasHeader, { force: true });
    if (cookie) await keluar(cookie);
  }
  const ringkasan = { label, lighthouse: LIGHTHOUSE, dasar, diukur: new Date().toISOString(), hasil };
  writeFileSync(path.join(keluaran, `ringkasan-${label}.json`), JSON.stringify(ringkasan, null, 2));
  for (const r of hasil) {
    const m = r.median;
    console.log(
      `${r.halaman.padEnd(20)} skor ${m.skor.median} (${m.skor.min}–${m.skor.maks})  LCP ${Math.round(m.lcp.median)} ms  ` +
        `TBT ${Math.round(m.tbt.median)} ms  CLS ${m.cls.median.toFixed(3)}  JS ${Math.round(m.jsByte.median / 1024)} KiB`,
    );
  }
}

await main();
