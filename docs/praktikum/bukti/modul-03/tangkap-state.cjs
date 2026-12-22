// State lokal FormVerifikasiKode: ketik kode bergaya salah lalu kirim; galat muncul tanpa permintaan ke server.
// node tangkap-state.cjs <folder-tera> <url-dasar> <folder-keluaran>
const path = require("node:path");
const [akar, dasar, keluar] = process.argv.slice(2);
const { chromium } = require(path.join(akar, "node_modules/playwright"));
(async () => {
  const peramban = await chromium.launch({ channel: "chrome" });
  const halaman = await (await peramban.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await halaman.goto(dasar + "/", { waitUntil: "networkidle" });
  const kolom = halaman.getByLabel("Kode sertifikat");
  const permintaan = [];
  halaman.on("request", (r) => { if (!r.url().includes("/api/vitals")) permintaan.push(`${r.method()} ${r.url().replace(dasar, "")}`); });
  await kolom.fill("TERA-12");
  await halaman.getByRole("button", { name: "Periksa keaslian" }).click();
  await halaman.waitForTimeout(300);
  const galat = await halaman.locator("#" + (await kolom.getAttribute("aria-describedby")).split(" ").pop()).innerText().catch(() => null);
  console.log(`# State FormVerifikasiKode di ${dasar}/, ${new Date().toISOString()}`);
  console.log(`isi kolom: ${await kolom.inputValue()}`);
  console.log(`aria-invalid: ${await kolom.getAttribute("aria-invalid")}; aria-describedby: ${await kolom.getAttribute("aria-describedby")}`);
  console.log(`teks galat: ${galat}`);
  console.log(`URL sesudah kirim: ${halaman.url().replace(dasar, "")}`);
  console.log(`permintaan jaringan sesudah kirim: ${permintaan.length ? permintaan.join(", ") : "tidak ada"}`);
  await halaman.locator("form").filter({ has: kolom }).screenshot({ path: path.join(keluar, "state-galat-kode.png") });
  await peramban.close();
})();
