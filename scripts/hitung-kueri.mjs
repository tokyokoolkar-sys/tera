// Jumlah kueri SQL per permintaan halaman untuk Modul 14 (pemeriksaan N+1).
//
//   node scripts/hitung-kueri.mjs <url-dasar-dev> <berkas-log-server> <label> <folder-keluaran> [kode] [id-kegiatan]
//
// Server harus server pengembangan dengan TERA_LOG_PRISMA=1 (log kueri Prisma dimatikan di produksi) dan keluarannya
// ditulis ke <berkas-log-server>. Setiap halaman diminta sekali untuk kompilasi, lalu dua kali untuk dihitung: baris
// "prisma:query" yang muncul di log selama satu permintaan = jumlah kueri permintaan itu (termasuk kueri sesi Better
// Auth). Teks SQL disimpan tanpa nilai parameter (Prisma hanya mencetak placeholder $1, $2, ...).
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as tunggu } from "node:timers/promises";
import { parse } from "dotenv";

const [dasar, berkasLog, label, keluaran, kode, idKegiatan] = process.argv.slice(2);
if (!dasar || !berkasLog || !label || !keluaran) {
  console.error("pakai: node scripts/hitung-kueri.mjs <url-dasar-dev> <berkas-log> <label> <folder-keluaran> [kode] [id-kegiatan]");
  process.exit(2);
}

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

// Kode warna ANSI dari terminal dihapus agar baris log dapat dicocokkan.
const tanpaWarna = (s) => s.replace(/\u001b\[[0-9;]*m/g, "");

async function kueriSelama(permintaan) {
  const awal = statSync(berkasLog).size;
  const res = await permintaan();
  await res.arrayBuffer();
  await tunggu(800); // beri waktu log tertulis ke berkas
  const baru = readFileSync(berkasLog).subarray(awal).toString("utf8");
  return {
    status: res.status,
    kueri: tanpaWarna(baru)
      .split(/\r?\n/)
      .filter((b) => b.includes("prisma:query"))
      .map((b) => b.slice(b.indexOf("prisma:query") + "prisma:query".length).trim()),
  };
}

const cookies = new Map();
for (const h of halaman) if (h.akun && !cookies.has(h.akun)) cookies.set(h.akun, await masuk(h.akun));
const hasil = [];
try {
  for (const h of halaman) {
    const minta = () =>
      fetch(`${dasar}${h.jalur}`, { headers: h.akun ? { cookie: cookies.get(h.akun) } : {}, redirect: "manual" });
    await kueriSelama(minta); // kompilasi pertama di server pengembangan
    const hitungan = [];
    let contoh = [];
    for (let i = 0; i < 2; i++) {
      const { status, kueri } = await kueriSelama(minta);
      if (status !== 200) throw new Error(`${h.jalur}: HTTP ${status}`);
      hitungan.push(kueri.length);
      contoh = kueri;
    }
    const tampil = h.tampil ?? h.jalur;
    hasil.push({ halaman: tampil, jumlahKueri: hitungan, kueri: contoh });
    console.log(`${tampil.padEnd(24)} kueri per permintaan: ${hitungan.join(", ")}`);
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
let teks = JSON.stringify({ label, dasar, diukur: new Date().toISOString(), hasil }, null, 2);
if (kode) teks = teks.split(kode).join("{kode}");
if (idKegiatan) teks = teks.split(idKegiatan).join("<id>");
mkdirSync(keluaran, { recursive: true });
writeFileSync(path.join(keluaran, `kueri-${label}.json`), teks);
