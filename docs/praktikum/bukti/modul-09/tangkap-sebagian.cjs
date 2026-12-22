// Kondisi sebagian (DT9 §3): halaman sertifikat dirender lengkap, bagian email menampilkan kegagalan layanan.
// node tangkap-sebagian.cjs <folder-tera> <url-dasar> <id-sertifikat> <berkas.png>
const path = require("node:path");
const [akar, dasar, id, keluaran] = process.argv.slice(2);
const { chromium } = require(path.join(akar, "node_modules/playwright"));
(async () => {
  const peramban = await chromium.launch({ channel: "chrome" });
  const konteks = await peramban.newContext({ viewport: { width: 1280, height: 900 }, storageState: path.join(akar, "playwright/.auth/andi.json") });
  const halaman = await konteks.newPage();
  const r = await halaman.goto(`${dasar}/dasbor/sertifikat/${id}`, { waitUntil: "networkidle" });
  const label = halaman.getByText("Layanan email belum dikonfigurasi", { exact: true });
  await label.waitFor();
  await label.scrollIntoViewIfNeeded();
  await halaman.screenshot({ path: keluaran });
  console.log(`# ${new Date().toISOString()} ${dasar.replace(/:\d+$/, ":<port>")}/dasbor/sertifikat/<id> sebagai Andi (build produksi, tanpa MAILTRAP_API_TOKEN)`);
  console.log(`status dokumen: ${r.status()}`);
  console.log(`h1: ${JSON.stringify(await halaman.locator("h1").allInnerTexts())}`);
  console.log(`status email: ${await label.innerText()}; tombol kirim ulang: ${await halaman.getByRole("button", { name: /Kirim ulang/ }).count()}`);
  await peramban.close();
})().catch((e) => { console.error(String(e).split("\n")[0]); process.exit(1); });
