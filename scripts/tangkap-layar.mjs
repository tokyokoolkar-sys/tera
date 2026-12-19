// Tangkapan layar bukti Milestone 1 dan 2 (docs/evaluasi/milestone-1.md, docs/evaluasi/milestone-2.md).
// Memakai Chrome yang terpasang lewat Chrome DevTools Protocol dan WebSocket bawaan Node, tanpa
// dependensi tambahan. Profil Chrome dibuat sementara lalu dihapus, jadi profil pengguna tidak tersentuh.
//
// Menjalankan (server versi lama sudah berjalan; langkahnya ada di dokumen milestone):
//   node scripts/tangkap-layar.mjs milestone-1 http://localhost:3101 docs/evaluasi/milestone-1
//   node scripts/tangkap-layar.mjs milestone-2 http://localhost:3102 docs/evaluasi/milestone-2
// Milestone 2 masuk sebagai akun seed andi.penerbit@tera.test; kata sandinya dibaca dari SEED_PASSWORD
// di .env dan tidak pernah dicetak. CHROME_PATH mengganti lokasi Chrome bawaan.

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as jeda } from "node:timers/promises";

const [skenario, dasar, folder] = process.argv.slice(2);
if (!["milestone-1", "milestone-2"].includes(skenario) || !dasar || !folder) {
  console.error("Pemakaian: node scripts/tangkap-layar.mjs <milestone-1|milestone-2> <url-dasar> <folder-keluaran>");
  process.exit(1);
}

const CHROME = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";

const UKURAN = {
  ponsel: { width: 390, height: 844, mobile: true },
  tablet: { width: 820, height: 1180, mobile: true },
  desktop: { width: 1440, height: 900, mobile: false },
};

async function bukaChrome() {
  const profil = mkdtempSync(path.join(tmpdir(), "tera-chrome-"));
  const proses = spawn(CHROME, [
    "--headless=new",
    "--remote-debugging-port=0",
    `--user-data-dir=${profil}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--hide-scrollbars",
    "about:blank",
  ]);
  const selesai = new Promise((resolve) => proses.once("exit", resolve));
  const wsUrl = await new Promise((resolve, reject) => {
    let log = "";
    const batas = setTimeout(() => reject(new Error("Chrome tidak siap dalam 15 detik")), 15_000);
    proses.stderr.on("data", (potongan) => {
      log += potongan;
      const cocok = log.match(/DevTools listening on (ws:\/\/\S+)/);
      if (cocok) {
        clearTimeout(batas);
        resolve(cocok[1]);
      }
    });
    proses.once("exit", (kode) => reject(new Error(`Chrome berhenti sebelum siap (kode ${kode})`)));
  });
  return {
    wsUrl,
    async tutup() {
      proses.kill();
      await selesai;
      rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
}

function sambung(url) {
  const ws = new WebSocket(url);
  let nomor = 0;
  const menunggu = new Map();
  const pendengar = new Set();
  ws.addEventListener("message", (e) => {
    const pesan = JSON.parse(e.data);
    if (pesan.id !== undefined) {
      const janji = menunggu.get(pesan.id);
      menunggu.delete(pesan.id);
      if (pesan.error) janji.reject(new Error(`${janji.metode}: ${pesan.error.message}`));
      else janji.resolve(pesan.result);
    } else {
      for (const f of pendengar) f(pesan);
    }
  });
  return {
    siap: new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", () => reject(new Error("WebSocket DevTools gagal tersambung")), { once: true });
    }),
    kirim(metode, params = {}, sessionId) {
      const id = ++nomor;
      ws.send(JSON.stringify({ id, method: metode, params, sessionId }));
      return new Promise((resolve, reject) => menunggu.set(id, { resolve, reject, metode }));
    },
    tungguPeristiwa(metode, sessionId, ms = 30_000) {
      return new Promise((resolve, reject) => {
        const f = (p) => {
          if (p.method !== metode || p.sessionId !== sessionId) return;
          clearTimeout(batas);
          pendengar.delete(f);
          resolve(p.params);
        };
        const batas = setTimeout(() => {
          pendengar.delete(f);
          reject(new Error(`menunggu ${metode} melewati ${ms} ms`));
        }, ms);
        pendengar.add(f);
      });
    },
    tutup: () => ws.close(),
  };
}

async function bukaTab(cdp) {
  const { targetId } = await cdp.kirim("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.kirim("Target.attachToTarget", { targetId, flatten: true });
  const k = (metode, params) => cdp.kirim(metode, params, sessionId);
  await k("Page.enable");

  async function evaluasi(ekspresi) {
    const { result, exceptionDetails } = await k("Runtime.evaluate", {
      expression: ekspresi,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }

  async function tunggu(ekspresi, keterangan, ms = 15_000) {
    const akhir = Date.now() + ms;
    while (Date.now() < akhir) {
      if (await evaluasi(ekspresi).catch(() => false)) return;
      await jeda(150);
    }
    throw new Error(`tidak terpenuhi dalam ${ms} ms: ${keterangan}`);
  }

  // Tombol didahulukan atas tautan bernama sama (mis. tautan "Masuk" di navigasi). Elemen dianggap siap
  // diklik setelah React menghidrasinya (punya properti __reactProps$…).
  const cariTombol = (teks) => {
    const t = JSON.stringify(teks);
    return `([...document.querySelectorAll("button")].find((e) => e.textContent.trim() === ${t}) ?? [...document.querySelectorAll("a")].find((e) => e.textContent.trim() === ${t}))`;
  };

  return {
    evaluasi,
    tunggu,
    async ukuran(nama) {
      const { width, height, mobile } = UKURAN[nama];
      await k("Emulation.setDeviceMetricsOverride", { width, height, mobile, deviceScaleFactor: 1 });
    },
    async buka(url) {
      const dimuat = cdp.tungguPeristiwa("Page.loadEventFired", sessionId);
      await k("Page.navigate", { url });
      await dimuat;
      await evaluasi("document.fonts.ready.then(() => true)");
      await jeda(300);
    },
    /** Seluruh halaman, atau hanya elemen `selektor` (dengan tepi 16 px) bila diberikan. */
    async jepret(berkas, selektor) {
      await evaluasi("document.fonts.ready.then(() => true)");
      await jeda(300);
      let clip;
      if (selektor) {
        clip = await evaluasi(`(() => {
          const el = document.querySelector(${JSON.stringify(selektor)});
          if (!el) throw new Error("elemen tidak ada: " + ${JSON.stringify(selektor)});
          const r = el.getBoundingClientRect();
          return { x: Math.max(0, r.left - 16), y: Math.max(0, r.top + scrollY - 16), width: r.width + 32, height: r.height + 32, scale: 1 };
        })()`);
      } else {
        const { cssLayoutViewport, cssContentSize } = await k("Page.getLayoutMetrics");
        const tinggi = Math.min(Math.ceil(cssContentSize.height), 6000);
        clip = { x: 0, y: 0, width: cssLayoutViewport.clientWidth, height: tinggi, scale: 1 };
      }
      const { data } = await k("Page.captureScreenshot", { format: "webp", quality: 82, captureBeyondViewport: true, clip });
      writeFileSync(path.join(folder, berkas), Buffer.from(data, "base64"));
      console.log(`  ${berkas}`);
    },
    async isi(selektor, nilai) {
      await evaluasi(`(() => {
        const el = document.querySelector(${JSON.stringify(selektor)});
        if (!el) throw new Error("kolom tidak ada: " + ${JSON.stringify(selektor)});
        el.value = ${JSON.stringify(nilai)};
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      })()`);
    },
    async klik(teks) {
      await tunggu(
        `(() => { const el = ${cariTombol(teks)}; return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps$")); })()`,
        `tombol "${teks}" terhidrasi`,
      );
      await evaluasi(`${cariTombol(teks)}.click(), true`);
    },
    ada: (teks) => `document.body.innerText.includes(${JSON.stringify(teks)})`,
  };
}

async function milestone1(t) {
  await t.ukuran("desktop");
  await t.buka(`${dasar}/dasbor`);
  // Kode sertifikat contoh v0.1 dibangkitkan ulang setiap server dijalankan; ambil dari dasbor.
  const kode = await t.evaluasi(`(document.body.innerText.match(/TERA(-[0-9A-Z]{4}){4}/) ?? [null])[0]`);
  if (!kode) throw new Error("kode sertifikat contoh tidak ditemukan di /dasbor");
  const halaman = [
    ["beranda", "/"],
    ["verifikasi", "/verifikasi"],
    ["hasil-verifikasi", `/verifikasi/${kode}`],
    ["dasbor", "/dasbor"],
    ["masuk", "/masuk"],
  ];
  for (const ukuran of Object.keys(UKURAN)) {
    await t.ukuran(ukuran);
    for (const [nama, rute] of halaman) {
      await t.buka(dasar + rute);
      await t.jepret(`${nama}-${ukuran}.webp`);
    }
  }

  // Validasi sisi klien (Zod di peramban): formulir penerbitan di /dasbor dan formulir masuk.
  await t.ukuran("desktop");
  await t.buka(`${dasar}/dasbor`);
  const formTerbit = '[aria-labelledby="terbitkan"]';
  await t.klik("Terbitkan sertifikat");
  await t.tunggu(`!!document.querySelector("#namaPenerima-galat")`, "galat nama penerima tampil");
  await t.jepret("validasi-klien-kosong.webp", formTerbit);
  await t.isi("#namaPenerima", "Eka Saputra");
  await t.isi("#emailPenerima", "eka-bukan-email");
  await t.isi("#peran", "PESERTA");
  await t.klik("Terbitkan sertifikat");
  await t.tunggu(
    `!!document.querySelector("#emailPenerima-galat") && !document.querySelector("#namaPenerima-galat")`,
    "hanya galat email yang tersisa",
  );
  await t.jepret("validasi-klien-email.webp", formTerbit);

  await t.buka(`${dasar}/masuk`);
  await t.isi("#email", "andi@");
  await t.klik("Masuk");
  await t.tunggu(`!!document.querySelector("#email-galat") && !!document.querySelector("#password-galat")`, "galat masuk tampil");
  await t.jepret("validasi-klien-masuk.webp", "form");
}

async function milestone2(t) {
  process.loadEnvFile();
  const sandi = process.env.SEED_PASSWORD;
  if (!sandi) throw new Error("SEED_PASSWORD belum diatur di .env");
  const NAMA = "Lokakarya Uji Bukti v0.2";

  await t.ukuran("desktop");
  await t.buka(`${dasar}/masuk`);
  await t.isi("#email", "andi.penerbit@tera.test");
  await t.isi("#password", sandi);
  await t.klik("Masuk");
  await t.tunggu(`location.pathname === "/dasbor"`, "masuk lalu dialihkan ke /dasbor");
  await t.tunggu(t.ada("Kegiatan"), "dasbor termuat");
  await t.jepret("01-dasbor-daftar.webp");

  // Create kegiatan, didahului dua penolakan validasi server.
  await t.buka(`${dasar}/dasbor/kegiatan/baru`);
  await t.klik("Simpan kegiatan");
  await t.tunggu(`!!document.querySelector("#nama-galat")`, "galat server untuk kolom wajib");
  await t.jepret("v1-kegiatan-kosong.webp", "form");

  const isiKegiatan = async (selesai) => {
    await t.isi("#nama", NAMA);
    await t.isi("#kategori", "PELATIHAN");
    await t.isi("#lokasi", "Ruang 2.3, Gedung Utama");
    await t.isi("#tanggalMulai", "2026-12-20");
    await t.isi("#tanggalSelesai", selesai);
    await t.isi("#deskripsi", "Data sintetis untuk bukti Milestone 2.");
  };
  await isiKegiatan("2026-12-19");
  await t.klik("Simpan kegiatan");
  await t.tunggu(
    `!!document.querySelector("#tanggalSelesai-galat") && !document.querySelector("#nama-galat")`,
    "galat server tanggal selesai",
  );
  await t.jepret("v2-kegiatan-tanggal.webp", "form");

  await isiKegiatan("2026-12-21");
  await t.klik("Simpan kegiatan");
  await t.tunggu(`/^\\/dasbor\\/kegiatan\\/[0-9a-f-]{36}$/.test(location.pathname)`, "dialihkan ke rincian kegiatan");
  await t.tunggu(t.ada(NAMA), "nama kegiatan tampil");
  await t.jepret("02-kegiatan-dibuat.webp");
  const urlKegiatan = await t.evaluasi("location.origin + location.pathname");

  // Update kegiatan.
  await t.klik("Ubah kegiatan");
  await t.tunggu(`location.pathname.endsWith("/ubah")`, "halaman ubah");
  await t.tunggu(`document.querySelector("#nama")?.value === ${JSON.stringify(NAMA)}`, "nilai lama terisi");
  await t.isi("#nama", `${NAMA} (revisi)`);
  await t.klik("Simpan perubahan");
  await t.tunggu(`location.search.includes("pesan=diubah")`, "dialihkan dengan pesan diubah");
  await t.tunggu(t.ada(`${NAMA} (revisi)`), "nama baru tampil");
  await t.jepret("03-kegiatan-diubah.webp");

  // Create sertifikat, didahului penolakan validasi server untuk email.
  const formTerbit = '[aria-labelledby="terbitkan"]';
  const isiSertifikat = async (email) => {
    await t.isi("#namaPenerima", "Eka Saputra");
    await t.isi("#emailPenerima", email);
    await t.isi("#peran", "PESERTA");
  };
  await isiSertifikat("eka-bukan-email");
  await t.klik("Terbitkan sertifikat");
  await t.tunggu(`!!document.querySelector("#emailPenerima-galat")`, "galat server email penerima");
  await t.jepret("v3-sertifikat-email.webp", formTerbit);

  await isiSertifikat("eka@tera.test");
  await t.klik("Terbitkan sertifikat");
  await t.tunggu(t.ada("telah terbit"), "pesan sertifikat terbit");
  await t.jepret("04-sertifikat-terbit.webp");

  // Relasi: kegiatan yang memiliki sertifikat tidak dapat dihapus.
  await t.buka(urlKegiatan);
  await t.tunggu(t.ada("tidak dapat dihapus"), "pemberitahuan hapus diblokir");
  await t.jepret("05-relasi-hapus-diblokir.webp");

  // Read dan update sertifikat.
  const urlSertifikat = await t.evaluasi(`document.querySelector('a[href^="/dasbor/sertifikat/"]')?.href ?? null`);
  if (!urlSertifikat) throw new Error("tautan sertifikat tidak ditemukan di rincian kegiatan");
  await t.buka(urlSertifikat);
  await t.tunggu(t.ada("Eka Saputra"), "rincian sertifikat");
  await t.jepret("06-sertifikat-rincian.webp");

  await t.isi("#namaPenerima", "Eka Saputra Putri");
  await t.klik("Simpan koreksi");
  await t.tunggu(`location.search.includes("pesan=dikoreksi")`, "dialihkan dengan pesan dikoreksi");
  await t.tunggu(t.ada("Eka Saputra Putri"), "nama terkoreksi tampil");
  await t.jepret("07-sertifikat-dikoreksi.webp");

  // Delete sertifikat, lalu kegiatan yang kini tanpa sertifikat.
  await t.klik("Hapus sertifikat");
  await t.klik("Ya, hapus permanen");
  await t.tunggu(`location.search.includes("pesan=sertifikat-dihapus")`, "dialihkan setelah sertifikat dihapus");
  await t.tunggu(`!document.body.innerText.includes("tidak dapat dihapus")`, "hapus kegiatan tidak lagi diblokir");
  await t.jepret("08-sertifikat-dihapus.webp");

  await t.klik("Hapus kegiatan");
  await t.klik("Ya, hapus permanen");
  await t.tunggu(`location.search.includes("pesan=kegiatan-dihapus")`, "dialihkan setelah kegiatan dihapus");
  await t.tunggu(`!document.body.innerText.includes(${JSON.stringify(NAMA)})`, "kegiatan hilang dari daftar");
  await t.jepret("09-kegiatan-dihapus.webp");
}

mkdirSync(folder, { recursive: true });
const chrome = await bukaChrome();
const cdp = sambung(chrome.wsUrl);
try {
  await cdp.siap;
  const tab = await bukaTab(cdp);
  console.log(`${skenario} → ${folder}`);
  await (skenario === "milestone-1" ? milestone1(tab) : milestone2(tab));
} finally {
  cdp.tutup();
  await chrome.tutup();
}
