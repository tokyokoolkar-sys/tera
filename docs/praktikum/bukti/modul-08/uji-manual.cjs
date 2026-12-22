// Uji manual REST API Modul 8 dengan curl -i sungguhan terhadap build produksi lokal (basis data tera_test).
// node uji-manual.cjs <folder-tera> <url-dasar> <openapi.json> <folder-keluaran>
// Cookie sesi sintetis dibaca dari playwright/.auth dan dikirim sebagai argumen header; tidak pernah dicetak
// (curl -i hanya menampilkan header respons). Data yang dibuat dihapus lagi di akhir (kasus 204).
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const [akar, dasar, berkasSpek, keluar] = process.argv.slice(2);
const spek = JSON.parse(fs.readFileSync(berkasSpek, "utf8"));

// Body respons dicocokkan dengan skema respons di OpenAPI memakai Ajv 6 (draft-07) yang sudah terpasang sebagai
// dependensi ESLint; spesifikasi tidak memakai kata kunci khusus 2020-12 (diperiksa dengan grep), jadi hasilnya setara.
const Ajv = require(path.join(akar, "node_modules/ajv"));
const ajv = new Ajv({ allErrors: true, validateSchema: false, unknownFormats: "ignore" });
const ubahRef = (o) => JSON.parse(JSON.stringify(o).replace(/"\$ref":"#\//g, '"$ref":"spek#/'));
ajv.addSchema({ $id: "spek", components: ubahRef({ schemas: spek.components.schemas }) });
function skemaRespons(pola, metode, status, jenisKonten) {
  let r = spek.paths[pola]?.[metode.toLowerCase()]?.responses?.[status];
  if (r?.$ref) r = r.$ref.split("/").slice(1).reduce((o, k) => o[k], spek);
  if (!r?.content) return null;
  const konten = r.content[jenisKonten] ?? null;
  return konten?.schema ? ubahRef(konten.schema) : null;
}
const cookie = (akun) =>
  JSON.parse(fs.readFileSync(path.join(akar, "playwright/.auth", `${akun}.json`), "utf8"))
    .cookies.map((c) => `${c.name}=${c.value}`)
    .join("; ");
const SESI = { andi: cookie("andi"), bunga: cookie("bunga"), citra: cookie("citra") };

/** Mencari operasi OpenAPI yang cocok dengan metode dan jalur nyata. */
function operasi(metode, jalur) {
  const bersih = jalur.split("?")[0];
  for (const [pola, ops] of Object.entries(spek.paths)) {
    const re = new RegExp("^" + pola.replace(/\{[^}]+\}/g, "[^/]+") + "$");
    if (re.test(bersih) && ops[metode.toLowerCase()]) return { pola, kode: Object.keys(ops[metode.toLowerCase()].responses) };
  }
  return null;
}

// Skema respons di spesifikasi terbuka (tanpa additionalProperties: false; Sertifikat diperluas lewat allOf), jadi Ajv
// tidak menolak field tambahan. Pemeriksaan ini menelusuri properti yang dideklarasikan (lewat $ref, allOf, items) dan
// melaporkan field di body yang tidak ada di spesifikasi, mis. kolom basis data yang bocor dari DTO.
// Masalah (RFC 9457) sengaja dikecualikan karena boleh membawa anggota ekstensi.
function cari(ref) { return ref.split("/").slice(1).reduce((o, k) => o[k], spek); }
function fieldLebih(skema, data, jalur = "") {
  if (!skema || data === null || typeof data !== "object") return [];
  if (skema.$ref) return skema.$ref.endsWith("/Masalah") ? [] : fieldLebih(cari(skema.$ref.replace(/^spek/, "")), data, jalur);
  // anyOf (mis. daftar sertifikat yang bentuknya bergantung peran): cabang yang sah dengan field lebih paling sedikit.
  if (skema.anyOf) {
    const sah = skema.anyOf.filter((b) => ajv.validate(ubahRef(b), data));
    return sah.length ? sah.map((b) => fieldLebih(b, data, jalur)).sort((x, y) => x.length - y.length)[0] : [];
  }
  if (Array.isArray(data)) return data.flatMap((d, i) => fieldLebih(skema.items, d, `${jalur}[${i}]`));
  const bagian = [skema, ...(skema.allOf ?? []).map((b) => (b.$ref ? cari(b.$ref.replace(/^spek/, "")) : b))];
  const dikenal = new Map(bagian.flatMap((b) => Object.entries(b.properties ?? {})));
  if (dikenal.size === 0) return [];
  return Object.entries(data).flatMap(([k, v]) =>
    dikenal.has(k) ? fieldLebih(dikenal.get(k), v, `${jalur}.${k}`) : [`${jalur}.${k}`]);
}

const hasil = [];
let log = "";
function uji(no, judul, harapan, { metode = "GET", jalur, akun, body, jenis = "application/json", origin }) {
  const argumen = ["-sS", "-i", "-X", metode, `${dasar}${jalur}`];
  if (akun) argumen.push("-H", `cookie: ${SESI[akun]}`);
  if (origin) argumen.push("-H", `Origin: ${origin}`);
  if (body !== undefined) argumen.push("-H", `Content-Type: ${jenis}`, "--data-binary", body);
  const keluaran = execFileSync("curl", argumen, { encoding: "utf8" });
  const status = Number(keluaran.match(/^HTTP\/[\d.]+ (\d{3})/)[1]);
  const isi = keluaran.split(/\r?\n\r?\n/).slice(1).join("\n\n");
  const op = operasi(metode, jalur);
  const diSpek = op ? op.kode.includes(String(status)) : false;
  const jenisKonten = (keluaran.match(/^content-type: ([^;\r\n]+)/im) ?? [])[1] ?? null;
  const skema = op && jenisKonten ? skemaRespons(op.pola, metode, status, jenisKonten) : null;
  let cocokSkema = "tanpa body";
  if (skema) {
    const cocok = ajv.validate(skema, JSON.parse(isi));
    const lebih = [...new Set(fieldLebih(skema, JSON.parse(isi)).map((j) => j.replace(/\[\d+\]/g, "[]")))];
    cocokSkema = !cocok ? "TIDAK COCOK: " + ajv.errorsText(ajv.errors) : lebih.length ? "FIELD DI LUAR SPESIFIKASI: " + lebih.join(", ") : "cocok";
  } else if (isi.trim()) cocokSkema = `body ${jenisKonten} tanpa skema di spesifikasi`;
  hasil.push({ no, judul, permintaan: `${metode} ${jalur}${akun ? ` (${akun})` : " (tanpa sesi)"}`, harapan, status, lulus: status === harapan, op: op?.pola ?? "-", diSpek, body: cocokSkema });
  const tampil = `$ curl -i -X ${metode} ${dasar}${jalur}${akun ? ` -H "cookie: <sesi ${akun}>"` : ""}${origin ? ` -H "Origin: ${origin}"` : ""}${body !== undefined ? ` -H "Content-Type: ${jenis}" --data-binary '${body}'` : ""}`;
  log += `\n### ${no}. ${judul}\n${tampil}\n${keluaran.trimEnd()}\n`;
  return { status, isi, json: () => JSON.parse(isi) };
}

const KEGIATAN = { nama: "Uji API Modul 8", kategori: "SEMINAR", lokasi: "Ruang 1", tanggalMulai: "2026-12-30" };
uji(1, "Daftar kegiatan per halaman", 200, { jalur: "/api/v1/kegiatan?batas=1", akun: "andi" });
uji(2, "Daftar kegiatan tanpa sesi", 401, { jalur: "/api/v1/kegiatan" });
uji(3, "Penerima membuat kegiatan", 403, { metode: "POST", jalur: "/api/v1/kegiatan", akun: "citra", body: JSON.stringify(KEGIATAN) });
const baru = uji(4, "Membuat kegiatan", 201, { metode: "POST", jalur: "/api/v1/kegiatan", akun: "andi", body: JSON.stringify(KEGIATAN) }).json();
uji(5, "Body bukan JSON", 400, { metode: "POST", jalur: "/api/v1/kegiatan", akun: "andi", body: '{"nama": "Seminar' });
uji(6, "Jenis media bukan JSON", 415, { metode: "POST", jalur: "/api/v1/kegiatan", akun: "andi", body: "nama=Seminar", jenis: "text/plain" });
uji(7, "Field wajib kosong dan penerbitId disisipkan", 422, { metode: "POST", jalur: "/api/v1/kegiatan", akun: "andi", body: JSON.stringify({ nama: "", penerbitId: "akun-lain" }) });
uji(8, "Detail kegiatan milik sendiri", 200, { jalur: `/api/v1/kegiatan/${baru.id}`, akun: "andi" });
uji(9, "Tanggal selesai sebelum tanggal mulai", 422, { metode: "PATCH", jalur: `/api/v1/kegiatan/${baru.id}`, akun: "andi", body: JSON.stringify({ tanggalSelesai: "2026-12-01" }) });
uji(10, "Kegiatan dengan UUID yang tidak ada", 404, { jalur: "/api/v1/kegiatan/3f6c1a2e-0000-4000-8000-000000000000", akun: "andi" });
uji(11, "Kegiatan milik penerbit lain (Bunga membuka milik Andi)", 404, { jalur: `/api/v1/kegiatan/${baru.id}`, akun: "bunga" });
const s = uji(12, "Menerbitkan sertifikat", 201, { metode: "POST", jalur: `/api/v1/kegiatan/${baru.id}/sertifikat`, akun: "andi", body: JSON.stringify({ namaPenerima: "Gita Maharani", emailPenerima: "gita@tera.test", peran: "PESERTA" }) }).json();
uji(13, "Menghapus kegiatan yang masih punya sertifikat", 409, { metode: "DELETE", jalur: `/api/v1/kegiatan/${baru.id}`, akun: "andi" });
uji(14, "Mencabut sertifikat", 200, { metode: "POST", jalur: `/api/v1/sertifikat/${s.id}/cabut`, akun: "andi", body: JSON.stringify({ alasan: "Uji Modul 8" }) });
uji(15, "Mencabut sertifikat yang sudah dicabut", 409, { metode: "POST", jalur: `/api/v1/sertifikat/${s.id}/cabut`, akun: "andi", body: JSON.stringify({ alasan: "Uji Modul 8" }) });
uji(16, "Verifikasi kode yang tidak terdaftar", 404, { jalur: "/api/v1/verifikasi/TERA-AAAA-BBBB-CCCC-DDDD" });
uji(17, "Verifikasi dengan format kode salah", 400, { jalur: "/api/v1/verifikasi/bukan-kode" });
uji(18, "Batas halaman di atas maksimum", 422, { jalur: "/api/v1/kegiatan?batas=101", akun: "andi" });
uji(19, "Kursor halaman yang tidak dikenal", 422, { jalur: "/api/v1/kegiatan?setelah=3f6c1a2e-0000-4000-8000-000000000000", akun: "andi" });
uji(20, "Permintaan dari situs lain walau sesi sah (CSRF)", 403, { metode: "POST", jalur: "/api/v1/kegiatan", akun: "andi", origin: "https://situs-jahat.example", body: JSON.stringify(KEGIATAN) });
uji(21, "Menghapus sertifikat", 204, { metode: "DELETE", jalur: `/api/v1/sertifikat/${s.id}`, akun: "andi" });
uji(22, "Menghapus kegiatan yang sudah kosong", 204, { metode: "DELETE", jalur: `/api/v1/kegiatan/${baru.id}`, akun: "andi" });
uji(23, "Daftar sertifikat penerbit per halaman", 200, { jalur: "/api/v1/sertifikat?batas=2", akun: "andi" });
uji(24, "Daftar sertifikat penerima", 200, { jalur: "/api/v1/sertifikat", akun: "citra" });
uji(25, "Registri kunci publik tanpa sesi", 200, { jalur: "/api/v1/kunci" });
const berisi = uji(27, "(persiapan) daftar kegiatan penerbit", 200, { jalur: "/api/v1/kegiatan", akun: "andi" }).json().data
  .find((k) => k.jumlahSertifikat > 1);
hasil.pop(); // langkah persiapan, bukan kasus uji
log = log.slice(0, log.lastIndexOf("\n### 27."));
uji(26, "Sertifikat satu kegiatan per halaman", 200, { jalur: `/api/v1/kegiatan/${berisi.id}/sertifikat?batas=2`, akun: "andi" });

const lulus = hasil.filter((h) => h.lulus).length;
const tabel = hasil.map((h) => [h.no, h.judul, h.permintaan, h.harapan, h.status, h.lulus ? "lulus" : "GAGAL", h.op, h.diSpek ? "ya" : "TIDAK", h.body].join("\t"));
fs.writeFileSync(path.join(keluar, "uji-manual.tsv"), ["no\tskenario\tpermintaan\tharapan\taktual\thasil\toperasi OpenAPI\tstatus ada di spesifikasi\tbody sesuai skema", ...tabel].join("\n") + "\n");
fs.writeFileSync(path.join(keluar, "curl-i.txt"), `# Uji manual Modul 8: curl -i terhadap build produksi lokal (next start), basis data tera_test, ${new Date().toISOString()}\n# ${lulus}/${hasil.length} lulus\n${log}`);
console.log(tabel.join("\n"));
const beda = hasil.filter((h) => h.body !== "cocok" && h.body !== "tanpa body");
console.log(`${lulus}/${hasil.length} lulus; status di luar spesifikasi: ${hasil.filter((h) => !h.diSpek).map((h) => h.no).join(", ") || "tidak ada"}; body tidak sesuai skema: ${beda.map((h) => h.no).join(", ") || "tidak ada"}`);
