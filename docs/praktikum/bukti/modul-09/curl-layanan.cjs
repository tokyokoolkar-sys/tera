// Keluaran curl -i untuk DT9 §1. node curl-layanan.cjs <folder-tera> <url-dasar> <jalur> [POST]
// Cookie Andi dibaca dari playwright/.auth dan tidak dicetak; id dan kode sertifikat disamarkan.
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const [akar, dasar, jalur, metode = "GET"] = process.argv.slice(2);
const cookie = JSON.parse(readFileSync(path.join(akar, "playwright/.auth/andi.json"), "utf8")).cookies.map((c) => `${c.name}=${c.value}`).join("; ");
const argumen = ["-s", "-i", "-X", metode, ...(metode === "GET" ? [] : ["-H", `Origin: ${dasar}`, "-H", `cookie: ${cookie}`]), dasar + jalur];
const tampil = ["curl", "-s", "-i", "-X", metode, ...(metode === "GET" ? [] : ["-H", `"Origin: ${dasar}"`, "-H", '"cookie: <cookie>"']), dasar + jalur].join(" ");
const keluaran = execFileSync("curl", argumen).toString();
const samar = (s) => s.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<id>")
  .replace(/TERA-(?!0000-0000-0000-0000)[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}/g, "{kode}").replace(/kt_[0-9a-z]+/g, "<kid>")
  .replace(/^(date|x-request-id|set-cookie):.*$/gim, "$1: <dihapus>");
console.log(`$ ${samar(tampil)}`);
console.log(samar(keluaran).replace(/\r/g, ""));
