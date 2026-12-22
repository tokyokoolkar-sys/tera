// Pembatalan tag melewati restart? node uji-restart.cjs <folder-tera> <url-dasar> sebelum|sesudah
// "sebelum": rotasi (kunci baru X), GET registri (X AKTIF masuk cache), cabut kunci aktif Andi lewat API, TANPA GET sesudahnya. "sesudah": dijalankan setelah server
// di-restart; GET registri lalu bandingkan status kunci itu dengan basis data. kid disamarkan.
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { readFileSync, writeFileSync, existsSync } = require("node:fs");
const [akar, dasar, tahap] = process.argv.slice(2);
const cookie = JSON.parse(readFileSync(path.join(akar, "playwright/.auth/andi.json"), "utf8")).cookies.map((c) => `${c.name}=${c.value}`).join("; ");
const catatan = path.join(__dirname, "restart-kid.txt");
const api = async (metode, jalur, body) => {
  const r = await fetch(dasar + jalur, { method: metode,
    headers: { cookie, Origin: dasar, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, isi: await r.json().catch(() => null) };
};
const psql = (sql) => execFileSync("docker", ["exec", "tera-db-1", "sh", "-c", `psql -U "$POSTGRES_USER" -d tera_test -Atc "${sql}"`]).toString().trim();
(async () => {
  const waktu = new Date().toISOString();
  if (tahap === "sebelum") {
    const andiId = (await api("GET", "/api/auth/get-session")).isi.user.id;
    void andiId;
    const kid = (await api("POST", "/api/v1/kunci/rotasi")).isi.kid;
    const r1 = await api("GET", "/api/v1/kunci");
    const st1 = r1.isi.keys.find((k) => k.kid === kid)?.status ?? "tidak ada";
    const c = await api("POST", `/api/v1/kunci/${kid}/cabut`, { alasan: "Uji restart Modul 9" });
    writeFileSync(catatan, kid);
    console.log(`${waktu}  POST /api/v1/kunci/rotasi → kunci baru X`);
    console.log(`${waktu}  sebelum restart: GET registri → diambilPada ${r1.isi.diambilPada}, kunci X ${st1}`);
    console.log(`${waktu}  POST /api/v1/kunci/X/cabut → ${c.status} ${c.isi?.status}; tidak ada GET sesudahnya`);
  } else {
    const kid = existsSync(catatan) ? readFileSync(catatan, "utf8").trim() : "";
    const r = await api("GET", "/api/v1/kunci");
    const st = r.isi.keys.find((k) => k.kid === kid)?.status ?? "tidak ada";
    const db = psql(`SELECT status FROM kunci_tanda WHERE id = '${kid}'`);
    console.log(`${waktu}  sesudah restart: GET registri → diambilPada ${r.isi.diambilPada}, kunci X ${st}; basis data: ${db}` +
      `  → ${st === db ? "cocok" : "TIDAK COCOK"}`);
  }
})().catch((e) => { console.error(String(e.stack ?? e)); process.exit(1); });
