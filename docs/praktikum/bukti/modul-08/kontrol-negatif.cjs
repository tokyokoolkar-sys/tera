// Kontrol negatif untuk pencocokan skema di uji-manual.cjs: body yang sengaja dirusak harus DITOLAK.
// node kontrol-negatif.cjs <folder-tera> <openapi.json>
const fs = require("node:fs");
const path = require("node:path");
const [akar, berkasSpek] = process.argv.slice(2);
const spek = JSON.parse(fs.readFileSync(berkasSpek, "utf8"));
const Ajv = require(path.join(akar, "node_modules/ajv"));
const ajv = new Ajv({ allErrors: true, validateSchema: false, unknownFormats: "ignore" });
const ubahRef = (o) => JSON.parse(JSON.stringify(o).replace(/"\$ref":"#\//g, '"$ref":"spek#/'));
ajv.addSchema({ $id: "spek", components: ubahRef({ schemas: spek.components.schemas }) });
const skema = (nama) => ({ $ref: `spek#/components/schemas/${nama}` });

const kegiatan = { id: "3f6c1a2e-0000-4000-8000-000000000000", nama: "Seminar Uji", deskripsi: null, kategori: "SEMINAR",
  lokasi: "Ruang 1", tanggalMulai: "2026-12-30", tanggalSelesai: null, jumlahSertifikat: 0,
  dibuatPada: "2026-12-22T13:39:29.796Z", diperbaruiPada: "2026-12-22T13:39:29.796Z" };
const masalah = { type: "https://github.com/tokyokoolkar-sys/tera/blob/main/docs/api/masalah.md#konflik",
  title: "Konflik dengan keadaan saat ini", status: 409, detail: "Sertifikat ini sudah dicabut" };
const kasus = [
  ["DaftarKegiatan asli", "DaftarKegiatan", { data: [kegiatan], berikutnya: null }, true],
  ["DaftarKegiatan tanpa berikutnya", "DaftarKegiatan", { data: [kegiatan] }, false],
  ["DaftarKegiatan berikutnya bukan string/null", "DaftarKegiatan", { data: [kegiatan], berikutnya: 5 }, false],
  ["Kegiatan tanpa nama", "Kegiatan", { ...kegiatan, nama: undefined }, false],
  ["Kegiatan kategori di luar enum", "Kegiatan", { ...kegiatan, kategori: "KONSER" }, false],
  ["Kegiatan dengan field bocoran penerbitId", "Kegiatan", { ...kegiatan, penerbitId: "x" }, null],
  ["Masalah asli", "Masalah", masalah, true],
  ["Masalah status berupa teks", "Masalah", { ...masalah, status: "409" }, false],
  ["Masalah tanpa title", "Masalah", { ...masalah, title: undefined }, false],
];
for (const [judul, nama, data, harapan] of kasus) {
  const ok = ajv.validate(skema(nama), JSON.parse(JSON.stringify(data)));
  const tanda = harapan === null ? "(info)" : ok === harapan ? "sesuai" : "TIDAK SESUAI";
  console.log(`${tanda}\t${judul}: ${ok ? "diterima" : "ditolak — " + ajv.errorsText(ajv.errors)}`);
}

// Kontrol negatif untuk fieldLebih (disalin dari uji-manual.cjs): field yang tidak dideklarasikan harus dilaporkan.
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

const sert = { id: "3f6c1a2e-0000-4000-8000-000000000000", kode: "TERA-ABCD-EFGH-JKMN-PQRS", namaPenerima: "Citra Dewi",
  peran: "PESERTA", status: "TERBIT", alasanCabut: null, dicabutPada: null, diterbitkanPada: "2026-12-22T13:39:29.796Z",
  sidikJari: "0".repeat(64), kid: "kunci-uji", kegiatan: { id: "3f6c1a2e-0000-4000-8000-000000000000", nama: "Seminar Uji",
  kategori: "SEMINAR", penerbit: "Andi Pratama" } };
const sertPenerbit = { ...sert, notifikasi: { status: "TERKIRIM", pada: "2026-12-22T13:39:29.796Z", galat: null } };
const anyDaftar = spek.paths["/api/v1/sertifikat"].get.responses["200"].content["application/json"].schema;
const kasusLebih = [
  ["Kegiatan dengan penerbitId", skema("Kegiatan"), { ...kegiatan, penerbitId: "x" }, [".penerbitId"]],
  ["DaftarKegiatan, baris kedua membawa kunciPrivat", skema("DaftarKegiatan"), { data: [kegiatan, { ...kegiatan, kunciPrivat: "x" }], berikutnya: null }, [".data[1].kunciPrivat"]],
  ["Kegiatan asli", skema("Kegiatan"), kegiatan, []],
  ["Masalah dengan anggota ekstensi (boleh)", skema("Masalah"), { ...masalah, errors: [] }, []],
  ["anyOf: daftar penerbit asli", anyDaftar, { data: [sertPenerbit], berikutnya: null }, []],
  ["anyOf: daftar penerbit dengan kunciPrivat", anyDaftar, { data: [{ ...sertPenerbit, kunciPrivat: "x" }], berikutnya: null }, [".data[0].kunciPrivat"]],
  ["anyOf: daftar penerima asli", anyDaftar, { data: [sert], berikutnya: null }, []],
];
// Batas yang diketahui: baris penerima yang membawa notifikasi cocok dengan cabang penerbit, jadi tidak terdeteksi di
// sini. Pemisahan peran itu diuji di tests/integrasi/api.test.ts ("penerima melihat sertifikatnya tanpa ...").
console.log(`(info)\tfieldLebih — anyOf: baris penerima yang membawa notifikasi: ${JSON.stringify(fieldLebih(anyDaftar, { data: [{ ...sert, notifikasi: sertPenerbit.notifikasi }], berikutnya: null }))} (tidak terdeteksi; lihat uji integrasi)`);
for (const [judul, sk, data, harapan] of kasusLebih) {
  const lebih = fieldLebih(sk, data);
  console.log(`${JSON.stringify(lebih) === JSON.stringify(harapan) ? "sesuai" : "TIDAK SESUAI"}\tfieldLebih — ${judul}: ${JSON.stringify(lebih)}`);
}
