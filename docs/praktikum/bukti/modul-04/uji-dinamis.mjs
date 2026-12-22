// Uji rute dinamis DT4: kode status dari curl dan dari fetch (keduanya tanpa mengikuti redirect) serta pesan yang tampil.
// node uji-dinamis.mjs <folder-tera> <url-dasar>. Cookie dibaca dari playwright/.auth dan tidak dicetak.
import { readFileSync } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
const [akar, dasar] = process.argv.slice(2);
const cookie = (a) => JSON.parse(readFileSync(path.join(akar, "playwright/.auth", `${a}.json`), "utf8")).cookies.map((c) => `${c.name}=${c.value}`).join("; ");
const AKUN = { tamu: "", andi: cookie("andi"), bunga: cookie("bunga") };
const api = async (j, a) => (await fetch(dasar + j, { headers: { cookie: AKUN[a] } })).json();
const sert = (await api("/api/v1/sertifikat", "andi")).data;
const sah = sert.find((s) => s.status === "TERBIT").kode, cabut = sert.find((s) => s.status === "DICABUT").kode;
const kegAndi = (await api("/api/v1/kegiatan", "andi")).data[0].id;
const kegBunga = (await api("/api/v1/kegiatan", "bunga")).data[0].id;
const samar = (s) => s.replaceAll(sah, "{kode-sah}").replaceAll(cabut, "{kode-dicabut}").replaceAll(sah.toLowerCase(), "{kode-sah, huruf kecil}")
  .replaceAll(kegAndi.toUpperCase(), "<ID-KEGIATAN-ANDI, huruf besar>").replaceAll(kegAndi, "<id-kegiatan-andi>").replaceAll(kegBunga, "<id-kegiatan-bunga>");
const KASUS = [
  ["tamu", `/verifikasi/${sah}`], ["tamu", `/verifikasi/${cabut}`], ["tamu", `/verifikasi/${sah.toLowerCase()}`],
  ["tamu", "/verifikasi/TERA-0000-0000-0000-0000"], ["tamu", "/verifikasi/bukan-kode"], ["tamu", "/verifikasi/TERA-%ZZ"], ["tamu", "/verifikasi/%E0%A4%A"],
  ["tamu", `/api/v1/verifikasi/${sah}`], ["tamu", "/api/v1/verifikasi/TERA-0000-0000-0000-0000"], ["tamu", "/api/v1/verifikasi/bukan-kode"], ["tamu", "/api/v1/verifikasi/TERA-%ZZ"],
  ["andi", `/dasbor/kegiatan/${kegAndi}`], ["andi", `/dasbor/kegiatan/${kegBunga}`], ["andi", "/dasbor/kegiatan/3f6c1a2e-0000-4000-8000-000000000000"],
  ["andi", "/dasbor/kegiatan/bukan-uuid"], ["andi", "/dasbor/kegiatan/%ZZ"], ["andi", `/dasbor/kegiatan/${kegAndi.toUpperCase()}`], ["andi", `/dasbor/kegiatan/${kegAndi}/ubah`],
  ["bunga", `/dasbor/kegiatan/${kegAndi}/ubah`],
];
// Kolom curl: curl -s -o <null> -w "%{http_code}" [-H "cookie: <cookie>"] <url>, tanpa mengikuti redirect.
const curl = (j, a) => execFileSync("curl", ["-s", "-o", process.platform === "win32" ? "NUL" : "/dev/null", "-w", "%{http_code}", ...(AKUN[a] ? ["-H", `cookie: ${AKUN[a]}`] : []), dasar + j]).toString();
console.log("akun\tjalur\tcurl\tstatus (fetch)\tcontent-type\tpesan yang tampil");
for (const [a, j] of KASUS) {
  const r = await fetch(dasar + j, { headers: { cookie: AKUN[a] }, redirect: "manual" });
  const isi = await r.text();
  // Penanda: teks setiap <h1> di HTML (termasuk h1 yang dialirkan setelah kerangka loading.tsx), atau status JSON.
  let pesan = [...isi.matchAll(/<h1[^>]*>([^<]+)</g)].map((m) => m[1].trim()).join(" → ");
  if (!pesan && /<title>([^<]+)</.test(isi)) pesan = "title: " + isi.match(/<title>([^<]+)</)[1] + (isi.includes('id="__next_error__"') ? " (isi dirender di peramban)" : "");
  if (r.headers.get("content-type")?.includes("json")) { const o = JSON.parse(isi); pesan = o.status ?? o.title ?? ""; }
  if (r.headers.get("content-type")?.includes("text/plain")) pesan = "teks: " + isi.slice(0, 70);
  console.log(samar(`${a}\t${j}\t${curl(j, a)}\t${r.status}\t${(r.headers.get("content-type") ?? "-").split(";")[0]}\t${pesan || "-"}`));
}
