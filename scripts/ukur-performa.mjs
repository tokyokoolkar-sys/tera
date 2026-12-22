// Pengukuran Lighthouse untuk Modul 14: lima ulangan per halaman pada build produksi, median dan rentangnya.
//
//   node scripts/ukur-performa.mjs <url-dasar> <label> <folder-keluaran> [kode-sertifikat] [id-kegiatan]
//
// Halaman dasbor diukur sebagai akun seed: penerbit Andi dan penerima Citra. Kata sandi dibaca dari SEED_PASSWORD
// (atau .env) dan tidak pernah dicetak. Cookie sesi dikirim ke Lighthouse lewat berkas --extra-headers di folder
// sementara sistem (bukan di folder keluaran), dihapus dari setiap laporan yang disimpan, dan sesinya dikeluarkan
// setelah pengukuran. Kode sertifikat dan id kegiatan diganti {kode} dan <id> di laporan.
//
// Laporan disimpan tanpa tangkapan layar (fullPageScreenshot, screenshot-thumbnails, final-screenshot) agar ukuran
// bukti di repositori wajar; semua metrik dan audit lain utuh.
//
// Selain metrik simulasi (throttling 4× CPU, RTT 150 ms), dicatat juga metrik "observed" dari jejak tanpa throttling:
// pada mesin pengujian lokal skor simulasi sudah 100, jadi metrik observasi yang lebih peka terhadap perubahan.
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parse } from "dotenv";

const [dasar, label, keluaran, kode, idKegiatan] = process.argv.slice(2);
if (!dasar || !label || !keluaran) {
  console.error("pakai: node scripts/ukur-performa.mjs <url-dasar> <label> <folder-keluaran> [kode-sertifikat]");
  process.exit(2);
}
const ULANGAN = Number(process.env.ULANGAN ?? 5);
// RINGKAS_ULANG=1: tidak mengukur, hanya membaca ulang laporan JSON yang sudah tersimpan di folder keluaran.
const RINGKAS_ULANG = process.env.RINGKAS_ULANG === "1";
const LIGHTHOUSE = "lighthouse@13.9.1";

const halaman = [
  { nama: "beranda", jalur: "/" },
  ...(kode ? [{ nama: "verifikasi-hasil", jalur: `/verifikasi/${kode}`, tampil: "/verifikasi/{kode}" }] : []),
  { nama: "dasbor-penerbit", jalur: "/dasbor", akun: "andi.penerbit@tera.test" },
  ...(idKegiatan
    ? [
        {
          nama: "kegiatan-penerbit",
          jalur: `/dasbor/kegiatan/${idKegiatan}`,
          tampil: "/dasbor/kegiatan/<id>",
          akun: "andi.penerbit@tera.test",
        },
      ]
    : []),
  { nama: "dasbor-penerima", jalur: "/dasbor", tampil: "/dasbor (penerima)", akun: "citra@tera.test" },
];

function sandiSeed() {
  const berkas = existsSync(".env") ? parse(readFileSync(".env")) : {};
  const nilai = process.env.SEED_PASSWORD ?? berkas.SEED_PASSWORD;
  if (!nilai) throw new Error("SEED_PASSWORD tidak ditemukan");
  return nilai;
}

async function masuk(email) {
  const res = await fetch(`${dasar}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: dasar },
    body: JSON.stringify({ email, password: sandiSeed() }),
  });
  if (!res.ok) throw new Error(`masuk gagal: HTTP ${res.status}`);
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  if (!cookie.includes("session_token")) throw new Error("cookie sesi tidak diterima");
  return cookie;
}

// Setelah pengukuran panjang, koneksi keep-alive lama sudah ditutup server dan POST tidak diulang otomatis oleh
// fetch (ECONNABORTED, 22 Des 2026). Karena itu sign-out dicoba sekali lagi, dan kegagalannya tidak menggagalkan skrip.
async function keluar(cookie) {
  for (let coba = 1; coba <= 2; coba++) {
    try {
      const res = await fetch(`${dasar}/api/auth/sign-out`, { method: "POST", headers: { cookie, origin: dasar } });
      console.log(`sesi pengukuran dikeluarkan: HTTP ${res.status}`);
      return;
    } catch (galat) {
      if (coba === 2) console.error(`sign-out gagal (${galat.cause?.code ?? galat.message}); sesi berakhir sendiri saat kedaluwarsa`);
    }
  }
}

function median(nilai) {
  const urut = [...nilai].sort((a, b) => a - b);
  return urut[Math.floor(urut.length / 2)];
}

function ambilMetrik(lhr) {
  const a = lhr.audits;
  const m = a.metrics.details.items[0];
  const ringkasan = a["resource-summary"]?.details?.items ?? [];
  const byte = (jenis) => ringkasan.find((i) => i.resourceType === jenis)?.transferSize ?? 0;
  // Lighthouse 13: elemen LCP dan rinciannya ada di lcp-breakdown-insight (audit lama largest-contentful-paint-element sudah tidak ada).
  const rincianLcp = a["lcp-breakdown-insight"]?.details?.items ?? [];
  const elemenLcp = rincianLcp.find((i) => i.type === "node");
  const bagianLcp = Object.fromEntries(
    (rincianLcp.find((i) => i.type === "table")?.items ?? []).map((i) => [i.subpart, Math.round(i.duration)]),
  );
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
    tti: m.interactive,
    obsFcp: m.observedFirstContentfulPaint,
    obsLcp: m.observedLargestContentfulPaint,
    obsDcl: m.observedDomContentLoaded,
    obsLoad: m.observedLoad,
    obsCls: m.observedCumulativeLayoutShift,
    jsByte: byte("script"),
    fontByte: byte("font"),
    totalByte: byte("total"),
    elemenLcp: elemenLcp ? { selector: elemenLcp.selector, teks: elemenLcp.nodeLabel?.slice(0, 120) } : null,
    bagianLcp,
    pergeseran,
  };
}

async function main() {
  mkdirSync(keluaran, { recursive: true });
  const cookies = new Map();
  if (!RINGKAS_ULANG) for (const h of halaman) if (h.akun && !cookies.has(h.akun)) cookies.set(h.akun, await masuk(h.akun));
  const berkasHeader = path.join(tmpdir(), `tera-lh-${randomUUID()}.json`);
  const hasil = [];
  try {
    for (const h of halaman) {
      const runs = [];
      for (let i = 1; i <= ULANGAN; i++) {
        const target = path.join(keluaran, `${h.nama}-${label}-${i}.json`);
        if (RINGKAS_ULANG) {
          const lhr = JSON.parse(readFileSync(target, "utf8"));
          runs.push({ ulangan: i, waktu: lhr.fetchTime, ...ambilMetrik(lhr) });
          continue;
        }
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
        if (h.akun) {
          writeFileSync(berkasHeader, JSON.stringify({ Cookie: cookies.get(h.akun) }));
          argumen.push(`--extra-headers=${berkasHeader}`);
        }
        // Satu kali coba ulang: di Windows, Lighthouse sesekali keluar dengan galat peluncur Chrome sebelum menulis
        // laporan. Percobaan yang gagal dicatat ke stderr, bukan disembunyikan.
        for (let percobaan = 1; ; percobaan++) {
          try {
            execFileSync("npx", argumen, { stdio: "inherit", shell: process.platform === "win32" });
            break;
          } catch (galat) {
            console.error(`${h.nama} #${i}: Lighthouse gagal (percobaan ${percobaan}, status ${galat.status})`);
            if (percobaan >= 2) throw galat;
          }
        }
        const lhr = JSON.parse(readFileSync(target, "utf8"));
        // Cookie sesi tidak boleh tersimpan di laporan: hapus header tambahan dari konfigurasi yang dicatat.
        delete lhr.configSettings.extraHeaders;
        delete lhr.fullPageScreenshot;
        delete lhr.audits["screenshot-thumbnails"]?.details;
        delete lhr.audits["final-screenshot"]?.details;
        if (h.tampil) {
          lhr.requestedUrl = lhr.requestedUrl.replace(h.jalur, h.tampil);
          lhr.finalDisplayedUrl = lhr.finalDisplayedUrl.replace(h.jalur, h.tampil);
          lhr.mainDocumentUrl = lhr.mainDocumentUrl?.replace(h.jalur, h.tampil);
        }
        let teks = JSON.stringify(lhr);
        for (const c of cookies.values()) teks = teks.split(c).join("<cookie>");
        if (kode) teks = teks.split(kode).join("{kode}");
        if (idKegiatan) teks = teks.split(idKegiatan).join("<id>");
        writeFileSync(target, teks);
        runs.push({ ulangan: i, waktu: lhr.fetchTime, ...ambilMetrik(lhr) });
        console.log(`${h.nama} #${i}: skor ${runs.at(-1).skor}, LCP ${Math.round(runs.at(-1).lcp)} ms`);
      }
      const angka = (k) => runs.map((r) => r[k]);
      const ringkas = Object.fromEntries(
        [
          "skor", "fcp", "lcp", "tbt", "cls", "si", "ttfb", "tti",
          "obsFcp", "obsLcp", "obsDcl", "obsLoad", "obsCls", "jsByte", "fontByte", "totalByte",
        ].map((k) => [
          k,
          { median: median(angka(k)), min: Math.min(...angka(k)), maks: Math.max(...angka(k)) },
        ]),
      );
      hasil.push({ halaman: h.tampil ?? h.jalur, ulangan: ULANGAN, median: ringkas, runs });
    }
  } finally {
    rmSync(berkasHeader, { force: true });
    for (const c of cookies.values()) await keluar(c);
  }
  const waktuRun = hasil.flatMap((h) => h.runs.map((r) => r.waktu)).sort();
  const ringkasan = { label, lighthouse: LIGHTHOUSE, dasar, pertama: waktuRun[0], terakhir: waktuRun.at(-1), hasil };
  writeFileSync(path.join(keluaran, `ringkasan-${label}.json`), JSON.stringify(ringkasan, null, 2));
  for (const r of hasil) {
    const m = r.median;
    console.log(
      `${r.halaman.padEnd(20)} skor ${m.skor.median} (${m.skor.min}–${m.skor.maks})  LCP ${Math.round(m.lcp.median)} ms  ` +
        `TBT ${Math.round(m.tbt.median)} ms  CLS ${m.cls.median.toFixed(3)}  JS ${Math.round(m.jsByte.median / 1024)} KiB  ` +
        `| obs LCP ${Math.round(m.obsLcp.median)} (${Math.round(m.obsLcp.min)}–${Math.round(m.obsLcp.maks)}) ms  obs load ${Math.round(m.obsLoad.median)} ms`,
    );
  }
}

await main();
