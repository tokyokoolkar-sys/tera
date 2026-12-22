// Tabel status HTTP setiap rute × kondisi akses, tanpa mengikuti redirect (DT4/DT9: Suspense, loading.tsx, dan
// Cache Components tidak boleh mengubah 307/404 menjadi 200).
// node status-rute.mjs <folder-tera> <url-dasar>
// Cookie sesi dibaca dari playwright/.auth/*.json (hasil uji E2E terakhir, basis data tera_test) dan tidak dicetak.
// Keluaran: TSV; id diganti <id-...>, kode sertifikat {kode}.
import { readFileSync } from "node:fs";
import path from "node:path";

const [akar, dasar] = process.argv.slice(2);
const cookie = (akun) =>
  JSON.parse(readFileSync(path.join(akar, "playwright/.auth", `${akun}.json`), "utf8"))
    .cookies.map((c) => `${c.name}=${c.value}`)
    .join("; ");
const KONDISI = {
  tamu: "",
  palsu: "better-auth.session_token=palsu.tandatanganpalsu",
  andi: cookie("andi"), // PENERBIT pemilik
  bunga: cookie("bunga"), // PENERBIT lain
  citra: cookie("citra"), // PENERIMA pemilik sertifikat
  dedi: cookie("dedi"), // PENERIMA lain
};

async function json(jalur, akun) {
  const r = await fetch(dasar + jalur, { headers: { cookie: KONDISI[akun] } });
  if (r.status !== 200) throw new Error(`${jalur} sebagai ${akun}: ${r.status}`);
  return r.json();
}
const kegiatan = (await json("/api/v1/kegiatan", "andi")).data[0].id;
const sertAndi = (await json("/api/v1/sertifikat", "andi")).data;
const kode = sertAndi.find((s) => s.status !== "DICABUT").kode;
const sertCitra = (await json("/api/v1/sertifikat", "citra")).data[0].id;
const ACAK = "3f6c1a2e-0000-4000-8000-000000000000";

const samaran = (s) =>
  s
    .replaceAll(kegiatan, "<id-kegiatan>")
    .replaceAll(sertCitra, "<id-sertifikat>")
    .replaceAll(kode, "{kode}")
    .replaceAll(encodeURIComponent(kegiatan), "<id-kegiatan>")
    .replaceAll(encodeURIComponent(sertCitra), "<id-sertifikat>");

const KASUS = [
  ["/", ["tamu"]],
  ["/verifikasi", ["tamu"]],
  [`/verifikasi/${kode}`, ["tamu"]],
  ["/verifikasi/TERA-0000-0000-0000-0000", ["tamu"]],
  ["/verifikasi/bukan-kode", ["tamu"]],
  ["/masuk", ["tamu", "andi"]],
  ["/daftar", ["tamu"]],
  ["/tidak-ada", ["tamu"]],
  ["/dasbor", ["tamu", "palsu", "citra", "andi"]],
  ["/dasbor/kunci", ["tamu", "palsu", "citra", "andi"]],
  ["/dasbor/kegiatan/baru", ["tamu", "palsu", "citra", "andi"]],
  [`/dasbor/kegiatan/${kegiatan}`, ["tamu", "palsu", "citra", "bunga", "andi"]],
  [`/dasbor/kegiatan/${kegiatan}/ubah`, ["tamu", "palsu", "citra", "bunga", "andi"]],
  [`/dasbor/kegiatan/${ACAK}`, ["andi"]],
  ["/dasbor/kegiatan/bukan-uuid", ["andi"]],
  [`/dasbor/sertifikat/${sertCitra}`, ["tamu", "palsu", "dedi", "andi", "citra"]],
  ["/dasbor/sertifikat/bukan-uuid", ["citra"]],
  ["/api/v1/kegiatan", ["tamu", "palsu", "andi"]],
  [`/api/v1/kegiatan/${kegiatan}`, ["bunga", "andi"]],
  [`/api/v1/verifikasi/${kode}`, ["tamu"]],
];

console.log(["kondisi", "jalur", "status", "location"].join("\t"));
for (const [jalur, kondisi] of KASUS) {
  for (const k of kondisi) {
    const r = await fetch(dasar + jalur, { redirect: "manual", headers: { cookie: KONDISI[k] } });
    const lokasi = r.headers.get("location") ?? "";
    await r.arrayBuffer();
    console.log([k, samaran(jalur), r.status, samaran(lokasi.replace(dasar, ""))].join("\t"));
  }
}
