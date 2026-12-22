// Tangkapan layar kondisi halaman (DT4 §2, DT9 §3): buka jalur, tunggu teks penanda, simpan PNG, cetak ringkasan.
// node tangkap-kondisi.cjs <folder-tera> <url-dasar> <jalur> <teks-penanda> <berkas.png>
const path = require("node:path");
const [akar, dasar, jalur, penanda, keluaran] = process.argv.slice(2);
const { chromium } = require(path.join(akar, "node_modules/playwright"));
(async () => {
  const peramban = await chromium.launch({ channel: "chrome" });
  const halaman = await (await peramban.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const konsol = [];
  halaman.on("console", (m) => { if (m.type() === "error") konsol.push(m.text().slice(0, 160)); });
  const mulai = Date.now();
  const respons = await halaman.goto(dasar + jalur, { waitUntil: "commit" });
  await halaman.getByText(penanda).first().waitFor({ state: "visible", timeout: 60_000 });
  const ms = Date.now() - mulai;
  await halaman.waitForTimeout(400);
  await halaman.screenshot({ path: keluaran });
  const h1 = await halaman.locator("h1").allInnerTexts();
  console.log(`# ${new Date().toISOString()} ${dasar.replace(/:\d+$/, ":<port>")}${jalur}`);
  console.log(`status dokumen: ${respons.status()}; penanda "${penanda}" tampil setelah ${ms} ms`);
  console.log(`h1: ${JSON.stringify(h1)}`);
  console.log(`galat konsol peramban: ${konsol.length ? konsol.join(" | ") : "(tidak ada)"}`);
  await peramban.close();
})().catch((e) => { console.error(String(e).split("\n")[0]); process.exit(1); });
