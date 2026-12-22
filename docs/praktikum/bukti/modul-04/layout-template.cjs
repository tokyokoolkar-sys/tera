// Layout vs template (DT4 §2): isi kedua kolom di /dasbor, navigasi klien ke /dasbor/kunci, bandingkan.
// node layout-template.cjs <folder-tera> <url-dasar> <folder-keluaran>
const path = require("node:path");
const [akar, dasar, keluar] = process.argv.slice(2);
const { chromium } = require(path.join(akar, "node_modules/playwright"));
(async () => {
  const peramban = await chromium.launch({ channel: "chrome" });
  const konteks = await peramban.newContext({ viewport: { width: 1280, height: 800 }, storageState: path.join(akar, "playwright/.auth/andi.json") });
  const halaman = await konteks.newPage();
  const dokumen = [];
  halaman.on("request", (r) => { if (r.resourceType() === "document") dokumen.push(r.url().replace(dasar, "")); });
  const keadaan = async () => {
    const baca = async (n) => ({
      waktu: await halaman.locator(`[data-penanda=${n}] [data-waktu]`).innerText(),
      isian: await halaman.getByLabel(`isian ${n}`).inputValue(),
    });
    return { url: halaman.url().replace(dasar, ""), layout: await baca("layout"), template: await baca("template") };
  };
  const tungguWaktu = (n) => halaman.waitForFunction((n) => document.querySelector(`[data-penanda=${n}] [data-waktu]`)?.textContent !== "…", n);
  await halaman.goto(dasar + "/dasbor", { waitUntil: "networkidle" });
  await tungguWaktu("layout"); await tungguWaktu("template");
  await halaman.getByLabel("isian layout").fill("diketik di layout");
  await halaman.getByLabel("isian template").fill("diketik di template");
  const sebelum = await keadaan();
  await halaman.screenshot({ path: path.join(keluar, "layout-template-sebelum.png") });
  await halaman.waitForTimeout(1000);
  await halaman.locator('a[href="/dasbor/kunci"]').first().click();
  await halaman.waitForURL(/\/dasbor\/kunci$/);
  await halaman.waitForFunction((t) => document.querySelector("[data-penanda=template] [data-waktu]")?.textContent !== t, sebelum.template.waktu);
  await halaman.waitForLoadState("networkidle");
  const sesudah = await keadaan();
  await halaman.screenshot({ path: path.join(keluar, "layout-template-sesudah.png") });
  console.log(`# ${new Date().toISOString()} build produksi, akun Andi (PENERBIT), navigasi dengan mengeklik <Link href="/dasbor/kunci">`);
  console.log(["keadaan", "url", "layout: dipasang", "layout: isian", "template: dipasang", "template: isian"].join("\t"));
  for (const [n, k] of [["sebelum klik", sebelum], ["sesudah klik", sesudah]])
    console.log([n, k.url, k.layout.waktu, JSON.stringify(k.layout.isian), k.template.waktu, JSON.stringify(k.template.isian)].join("\t"));
  console.log(`permintaan dokumen (muat halaman penuh): ${dokumen.length} -> ${JSON.stringify(dokumen)}`);
  await peramban.close();
})().catch((e) => { console.error(String(e).split("\n")[0]); process.exit(1); });
