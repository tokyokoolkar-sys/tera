// Mengukur ukuran dan waktu respons GET /api/v1/sertifikat?batas=N (penerbit) pada build produksi lokal, tera_test.
// node ukur-batas.cjs <folder-tera> <url-dasar>
// Menerbitkan 100 sertifikat sintetis (peserta-NNN@tera.test) lebih dulu. Cookie sesi tidak dicetak.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const [akar, dasar] = process.argv.slice(2);
const cookie = JSON.parse(fs.readFileSync(path.join(akar, "playwright/.auth/andi.json"), "utf8"))
  .cookies.map((c) => `${c.name}=${c.value}`).join("; ");
// Galat curl dilempar ulang tanpa argumen perintah, agar cookie tidak ikut tercetak.
function curl(args) {
  try {
    return execFileSync("curl", ["-sS", "-H", `cookie: ${cookie}`, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (e) {
    throw new Error(`curl gagal (status ${e.status}): ${String(e.stderr).trim()}`);
  }
}
function json(metode, jalur, body, harapan) {
  const keluaran = curl(["-X", metode, "-H", "Content-Type: application/json", "--data-binary", JSON.stringify(body),
    "-w", "\n%{http_code}", dasar + jalur]);
  const status = Number(keluaran.slice(keluaran.lastIndexOf("\n") + 1));
  const isi = keluaran.slice(0, keluaran.lastIndexOf("\n"));
  if (status !== harapan) throw new Error(`${metode} ${jalur} → ${status}: ${isi.slice(0, 300)}`);
  return JSON.parse(isi);
}

const k = json("POST", "/api/v1/kegiatan", { nama: "Pengukuran Batas Halaman", kategori: "SEMINAR", lokasi: "Ruang 1", tanggalMulai: "2026-12-31" }, 201);
for (let i = 1; i <= 100; i++) {
  const n = String(i).padStart(3, "0");
  json("POST", `/api/v1/kegiatan/${k.id}/sertifikat`, { namaPenerima: `Peserta Uji ${String.fromCharCode(65 + Math.floor((i - 1) / 26))}${String.fromCharCode(97 + ((i - 1) % 26))}`, emailPenerima: `peserta-${n}@tera.test`, peran: "PESERTA" }, 201);
}
const total = JSON.parse(curl([dasar + "/api/v1/sertifikat?batas=100"])).data.length;
console.log(`# GET /api/v1/sertifikat?batas=N sebagai penerbit (Andi), ${new Date().toISOString()}; ${total} baris pada batas=100`);
console.log("batas\tbaris\tbyte (tanpa kompresi)\tbyte (gzip)\twaktu median 7 kali (ms)");
for (const batas of [10, 50, 100]) {
  const url = `${dasar}/api/v1/sertifikat?batas=${batas}`;
  const baris = JSON.parse(curl([url])).data.length;
  const ukur = (extra) => curl([...extra, "-o", "NUL", "-w", "%{size_download} %{time_total}", url]).split(" ").map(Number);
  const waktu = [];
  let mentah = 0;
  for (let i = 0; i < 7; i++) { const [b, t] = ukur([]); mentah = b; waktu.push(t * 1000); }
  const [gzip] = ukur(["-H", "Accept-Encoding: gzip"]);
  waktu.sort((a, b) => a - b);
  console.log(`${batas}\t${baris}\t${mentah}\t${gzip}\t${waktu[3].toFixed(1)}`);
}
