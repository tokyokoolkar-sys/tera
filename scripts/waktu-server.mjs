// Waktu respons server untuk Modul 14: N permintaan berurutan per halaman, lalu p50/p95/maks dan ukuran HTML.
// Lighthouse mengukur satu permintaan per ulangan; skrip ini melihat sisi server dengan sampel yang lebih besar.
//
//   node scripts/waktu-server.mjs <url-dasar> <label> <folder-keluaran> [kode-sertifikat] [id-kegiatan]
//
// Dua waktu per permintaan: "header" (fetch selesai menerima status dan header, yaitu saat server mulai mengirim)
// dan "total" (seluruh body HTML diterima). Tanpa streaming keduanya hampir sama; dengan streaming, header datang
// lebih awal. Dasbor diminta sebagai akun seed (penerbit Andi, penerima Citra). Kata sandi dibaca dari SEED_PASSWORD
// (atau .env) dan tidak dicetak; cookie tidak ditulis ke berkas, dan sesi dikeluarkan setelah selesai.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parse } from "dotenv";

const [dasar, label, keluaran, kode, idKegiatan] = process.argv.slice(2);
if (!dasar || !label || !keluaran) {
  console.error("pakai: node scripts/waktu-server.mjs <url-dasar> <label> <folder-keluaran> [kode-sertifikat] [id-kegiatan]");
  process.exit(2);
}
const JUMLAH = Number(process.env.JUMLAH ?? 50);
const PEMANASAN = 5;

const halaman = [
  { jalur: "/" },
  ...(kode ? [{ jalur: `/verifikasi/${kode}`, tampil: "/verifikasi/{kode}" }] : []),
  { jalur: "/dasbor", akun: "andi.penerbit@tera.test" },
  ...(idKegiatan
    ? [{ jalur: `/dasbor/kegiatan/${idKegiatan}`, tampil: "/dasbor/kegiatan/<id>", akun: "andi.penerbit@tera.test" }]
    : []),
  { jalur: "/dasbor", tampil: "/dasbor (penerima)", akun: "citra@tera.test" },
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
  return res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}

const persentil = (urut, p) => urut[Math.min(urut.length - 1, Math.ceil((p / 100) * urut.length) - 1)];
const bulat = (n) => Math.round(n * 10) / 10;

function statistik(nilai) {
  const urut = [...nilai].sort((a, b) => a - b);
  return { p50: bulat(persentil(urut, 50)), p95: bulat(persentil(urut, 95)), maks: bulat(urut.at(-1)) };
}

async function ukur(jalur, cookie) {
  const headers = cookie ? { cookie } : {};
  const header = [];
  const total = [];
  let byte = 0;
  for (let i = 0; i < PEMANASAN + JUMLAH; i++) {
    const awal = performance.now();
    const res = await fetch(`${dasar}${jalur}`, { headers, redirect: "manual" });
    const tHeader = performance.now() - awal;
    const isi = await res.arrayBuffer();
    const tTotal = performance.now() - awal;
    if (res.status !== 200) throw new Error(`${jalur}: HTTP ${res.status}`);
    if (i >= PEMANASAN) {
      header.push(tHeader);
      total.push(tTotal);
      byte = isi.byteLength;
    }
  }
  return { n: JUMLAH, header: statistik(header), total: statistik(total), htmlByte: byte };
}

const cookies = new Map();
for (const h of halaman) if (h.akun && !cookies.has(h.akun)) cookies.set(h.akun, await masuk(h.akun));
const hasil = [];
try {
  for (const h of halaman) {
    const r = await ukur(h.jalur, h.akun ? cookies.get(h.akun) : null);
    hasil.push({ halaman: h.tampil ?? h.jalur, ...r });
    console.log(
      `${(h.tampil ?? h.jalur).padEnd(24)} n=${r.n}  header p50 ${r.header.p50} / p95 ${r.header.p95} ms  ` +
        `total p50 ${r.total.p50} / p95 ${r.total.p95} / maks ${r.total.maks} ms  HTML ${(r.htmlByte / 1024).toFixed(1)} KiB`,
    );
  }
} finally {
  for (const cookie of cookies.values()) {
    try {
      const res = await fetch(`${dasar}/api/auth/sign-out`, { method: "POST", headers: { cookie, origin: dasar } });
      console.log(`sesi pengukuran dikeluarkan: HTTP ${res.status}`);
    } catch (galat) {
      console.error(`sign-out gagal (${galat.cause?.code ?? galat.message}); sesi berakhir sendiri saat kedaluwarsa`);
    }
  }
}
mkdirSync(keluaran, { recursive: true });
writeFileSync(
  path.join(keluaran, `waktu-server-${label}.json`),
  JSON.stringify({ label, dasar, diukur: new Date().toISOString(), pemanasan: PEMANASAN, hasil }, null, 2),
);
