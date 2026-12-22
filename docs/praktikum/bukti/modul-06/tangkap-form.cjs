// Tangkapan layar pesan formulir Modul 6 pada build produksi lokal (basis data tera_test, akun sintetis Andi).
// node tangkap-form.cjs <folder-tera> <url-dasar> <folder-keluaran>
// Data yang dibuat skrip ini dihapus lagi lewat API di akhir. Cookie sesi dibaca dari playwright/.auth, tidak dicetak.
const path = require("node:path");
const fs = require("node:fs");
const { createRequire } = require("node:module");
const [akar, dasar, keluar] = process.argv.slice(2);
const { chromium } = createRequire(path.join(akar, "package.json"))("@playwright/test");
const sesiAndi = path.join(akar, "playwright/.auth/andi.json");
const log = [];
const catat = (s) => { log.push(s); console.log(s); };

(async () => {
  const peramban = await chromium.launch({ channel: "chrome" });
  const konteks = await peramban.newContext({ storageState: sesiAndi, baseURL: dasar, viewport: { width: 1100, height: 900 } });
  const api = konteks.request;
  const json = async (r) => ({ status: r.status(), isi: await r.json().catch(() => null) });

  // 1. Baris hilang saat formulir ubah dikirim (dihapus dari tab lain).
  let r = await json(await api.post("/api/v1/kegiatan", { data: { nama: "Uji Modul 6 — ubah", kategori: "SEMINAR", lokasi: "Ruang 1", tanggalMulai: "2026-12-30" } }));
  const k1 = r.isi.id;
  catat(`1. POST /api/v1/kegiatan → ${r.status}`);
  const hal = await konteks.newPage();
  await hal.goto(`/dasbor/kegiatan/${k1}/ubah`);
  r = await json(await api.delete(`/api/v1/kegiatan/${k1}`));
  catat(`1. DELETE /api/v1/kegiatan/<id> dari "tab lain" → ${r.status}`);
  await hal.getByLabel("Lokasi").fill("Ruang 2.01");
  await hal.getByRole("button", { name: "Simpan perubahan" }).click();
  const pesan1 = hal.getByText("Kegiatan tidak ditemukan");
  await pesan1.waitFor();
  catat(`1. Pesan di formulir: "${(await pesan1.textContent()).trim()}"`);
  await hal.screenshot({ path: path.join(keluar, "form-baris-hilang.png"), fullPage: true });

  // 2. Hapus kegiatan yang mendapat sertifikat setelah halamannya dibuka.
  r = await json(await api.post("/api/v1/kegiatan", { data: { nama: "Uji Modul 6 — hapus", kategori: "SEMINAR", lokasi: "Ruang 1", tanggalMulai: "2026-12-30" } }));
  const k2 = r.isi.id;
  await hal.goto(`/dasbor/kegiatan/${k2}`);
  await hal.getByRole("button", { name: "Hapus kegiatan" }).click();
  r = await json(await api.post(`/api/v1/kegiatan/${k2}/sertifikat`, { data: { namaPenerima: "Gita Maharani", emailPenerima: "gita@tera.test", peran: "PESERTA" } }));
  const s2 = r.isi.id;
  catat(`2. POST /api/v1/kegiatan/<id>/sertifikat dari "tab lain" → ${r.status}`);
  await hal.getByRole("button", { name: "Ya, hapus permanen" }).click();
  const pesan2 = hal.getByText("Kegiatan masih memiliki");
  await pesan2.waitFor();
  catat(`2. Pesan di formulir: "${(await pesan2.textContent()).trim()}"`);
  await hal.screenshot({ path: path.join(keluar, "form-hapus-kegiatan-bersertifikat.png"), fullPage: true });
  catat(`2. Pembersihan: DELETE sertifikat → ${(await api.delete(`/api/v1/sertifikat/${s2}`)).status()}, DELETE kegiatan → ${(await api.delete(`/api/v1/kegiatan/${k2}`)).status()}`);

  // 3. Rotasi kunci dari dua tab sekaligus; indeks unik parsial menolak salah satunya.
  const [a, b] = [await konteks.newPage(), await konteks.newPage()];
  let tertangkap = false;
  for (let i = 1; i <= 15 && !tertangkap; i++) {
    await Promise.all([a.goto("/dasbor/kunci"), b.goto("/dasbor/kunci")]);
    for (const p of [a, b]) await p.getByRole("button", { name: "Rotasi kunci" }).click();
    await Promise.all([a, b].map((p) => p.getByRole("button", { name: "Ya, buat kunci baru" }).click()));
    await Promise.all([a, b].map((p) => p.waitForLoadState("networkidle")));
    for (const p of [a, b]) {
      const konflik = p.getByText("Kunci sedang dirotasi oleh permintaan lain");
      if (await konflik.count()) {
        catat(`3. Percobaan ${i}: satu tab mendapat "${(await konflik.textContent()).trim()}"; tab lain: ${p === a ? b.url().replace(dasar, "") : a.url().replace(dasar, "")}`);
        await p.screenshot({ path: path.join(keluar, "form-rotasi-bersamaan.png"), fullPage: true });
        tertangkap = true;
        break;
      }
    }
    if (!tertangkap) catat(`3. Percobaan ${i}: kedua rotasi berhasil berurutan (tidak bertabrakan)`);
  }
  const kunci = await json(await api.get("/api/v1/kunci"));
  const aktif = (kunci.isi.data ?? kunci.isi).filter((k) => k.status === "AKTIF").length;
  catat(`3. Kunci AKTIF milik Andi sesudahnya: ${aktif}`);
  fs.writeFileSync(path.join(keluar, "tangkap-form.txt"), `# Tangkapan pesan formulir Modul 6, build produksi lokal (next start), basis data tera_test, ${new Date().toISOString()}\n${log.join("\n")}\n`);
  await peramban.close();
})().catch((g) => { console.error(g); process.exit(1); });
