// Penerbitan lewat dasbor (Server Action) sesudah kunci dicabut: apakah kunci yang dibuat diam-diam langsung masuk
// registri publik GET /api/v1/kunci? node uji-lapisan-cache.cjs <folder-tera> <url-dasar>. Basis data tera_test.
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const [akar, dasar] = process.argv.slice(2);
const { chromium } = require(path.join(akar, "node_modules/playwright"));
const sesi = path.join(akar, "playwright/.auth/andi.json");
const cookie = JSON.parse(readFileSync(sesi, "utf8")).cookies.map((c) => `${c.name}=${c.value}`).join("; ");
const samaran = new Map();
const samar = (kid) => (kid ? (samaran.has(kid) || samaran.set(kid, `K${samaran.size + 1}`), samaran.get(kid)) : "-");
const api = async (metode, jalur, body) => {
  const r = await fetch(dasar + jalur, { method: metode,
    headers: { cookie, Origin: dasar, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, isi: await r.json().catch(() => null) };
};
const psql = (sql) => execFileSync("docker", ["exec", "tera-db-1", "sh", "-c", `psql -U "$POSTGRES_USER" -d tera_test -Atc "${sql}"`]).toString().trim();
let andiId;
const baris = [];
let lalu;
const catat = async (langkah, aksi) => {
  const hasil = aksi ? await aksi() : "-";
  const r = await api("GET", "/api/v1/kunci");
  const aktifRegistri = r.isi.keys.find((k) => k.penerbit?.id === andiId && k.status === "AKTIF")?.kid;
  const aktifDb = psql(`SELECT id FROM kunci_tanda WHERE \\"pemilikId\\" = '${andiId}' AND status = 'AKTIF'`);
  const sama = lalu ? (r.isi.diambilPada === lalu ? "sama" : "BARU") : "-";
  lalu = r.isi.diambilPada;
  baris.push([langkah, hasil, r.isi.diambilPada, sama, samar(aktifDb), samar(aktifRegistri),
    aktifDb === (aktifRegistri ?? "") ? "cocok" : "TIDAK COCOK"].join("\t"));
};
(async () => {
  andiId = (await api("GET", "/api/auth/get-session")).isi.user.id;
  const kegiatanId = (await api("GET", "/api/v1/kegiatan")).isi.data[0].id;
  await catat("1. GET registri");
  await catat("2. Cabut kunci aktif lewat API", async () => {
    const kid = psql(`SELECT id FROM kunci_tanda WHERE \\"pemilikId\\" = '${andiId}' AND status = 'AKTIF'`);
    const r = await api("POST", `/api/v1/kunci/${kid}/cabut`, { alasan: "Uji lapisan cache Modul 9" });
    return `POST cabut ${samar(kid)} → ${r.status}`;
  });
  await catat("3. Terbitkan lewat formulir dasbor (Server Action terbitkanAksi)", async () => {
    const peramban = await chromium.launch({ channel: "chrome" });
    const halaman = await (await peramban.newContext({ storageState: sesi })).newPage();
    await halaman.goto(`${dasar}/dasbor/kegiatan/${kegiatanId}`);
    await halaman.getByLabel("Nama penerima").fill("Uji Lapisan Cache");
    await halaman.getByLabel("Email penerima").fill("uji-lapisan@tera.test");
    await halaman.getByLabel("Peran").selectOption("PESERTA");
    await halaman.getByRole("button", { name: "Terbitkan sertifikat" }).click();
    await halaman.getByText("untuk Uji Lapisan Cache telah terbit.").waitFor();
    await peramban.close();
    return "sertifikat terbit, kunci baru dibuat diam-diam";
  });
  await catat("4. GET registri lagi 2 detik kemudian", () => new Promise((r) => setTimeout(() => r("-"), 2000)));
  console.log(`# ${new Date().toISOString()} ${dasar.replace(/:\d+$/, ":<port>")}, basis data tera_test. kid disamarkan K1, K2, ...`);
  console.log(["langkah", "aksi", "diambilPada registri", "dibanding langkah sebelumnya", "kunci AKTIF Andi di basis data",
    "kunci AKTIF Andi di registri", "registri vs basis data"].join("\t"));
  for (const b of baris) console.log(b);
})().catch((e) => { console.error(String(e.stack ?? e)); process.exit(1); });
