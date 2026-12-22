// Muat pertama vs muat ulang di Chrome dengan konteks baru (cache kosong), lewat Resource Timing dan event respons.
// node muat-ulang.cjs <folder-tera> <url> <berkas-png>
const path = require("node:path");
const [akar, url, png] = process.argv.slice(2);
const { chromium } = require(path.join(akar, "node_modules/playwright"));

(async () => {
  const peramban = await chromium.launch({ channel: "chrome" });
  const konteks = await peramban.newContext();
  const halaman = await konteks.newPage();
  const respons = [];
  halaman.on("response", (r) => respons.push({ url: r.url().replace(new URL(url).origin, ""), status: r.status(), dariCache: r.fromServiceWorker() }));
  const catat = () => halaman.evaluate(() => {
    const ringkas = (e) => ({ nama: e.name.replace(location.origin, ""), status: e.responseStatus, transfer: e.transferSize, body: e.encodedBodySize, terurai: e.decodedBodySize });
    const nav = performance.getEntriesByType("navigation")[0];
    return [ringkas(nav), ...performance.getEntriesByType("resource").map(ringkas)];
  });
  const cetak = (judul, baris, kode) => {
    console.log(`\n## ${judul}`);
    console.log("sumber\tstatus jaringan\tbyte ditransfer\tbyte body (terkompresi)\tbyte terurai");
    for (const b of baris) {
      const k = kode.filter((r) => r.url === b.nama).map((r) => r.status).join(",") || "(tidak lewat jaringan)";
      console.log(`${b.nama}\t${k}\t${b.transfer}\t${b.body}\t${b.terurai}`);
    }
    const t = baris.reduce((a, b) => a + b.transfer, 0), d = baris.reduce((a, b) => a + b.terurai, 0);
    console.log(`TOTAL ${baris.length} sumber: ${t} byte ditransfer, ${d} byte terurai`);
  };
  console.log(`# Muat pertama vs muat ulang: ${url}, Chrome (Playwright, konteks baru), ${new Date().toISOString()}`);
  await halaman.goto(url, { waitUntil: "networkidle" });
  cetak("Muat pertama (cache kosong)", await catat(), respons.splice(0));
  await halaman.screenshot({ path: png });
  await halaman.reload({ waitUntil: "networkidle" });
  cetak("Muat ulang (F5)", await catat(), respons.splice(0));
  await peramban.close();
})();
