// Cache registri kunci pada build produksi (DT9 §2): waktu "diambilPada" sebelum dan sesudah setiap jalur perubahan.
// node uji-cache-produksi.cjs <folder-tera> <url-dasar>. Basis data tera_test; cookie dari playwright/.auth, tidak dicetak.
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const [akar, dasar] = process.argv.slice(2);
const { chromium } = require(path.join(akar, "node_modules/playwright"));
const sesi = path.join(akar, "playwright/.auth/andi.json");
const cookie = JSON.parse(readFileSync(sesi, "utf8")).cookies.map((c) => `${c.name}=${c.value}`).join("; ");
const jeda = (ms) => new Promise((r) => setTimeout(r, ms));
const samaran = new Map();
const samar = (kid) => { if (!samaran.has(kid)) samaran.set(kid, `K${samaran.size + 1}`); return samaran.get(kid); };
const api = async (metode, jalur, body) => {
  const r = await fetch(dasar + jalur, {
    method: metode,
    headers: { cookie, Origin: dasar, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, isi: await r.json().catch(() => null) };
};
let andiId;
const registri = async () => {
  const r = await api("GET", "/api/v1/kunci");
  const milikAndi = r.isi.keys.filter((k) => k.penerbit?.id === andiId);
  return { status: r.status, diambilPada: r.isi.diambilPada, jumlah: r.isi.keys.length,
    andi: milikAndi.map((k) => `${samar(k.kid)}:${k.status}`).join(" "), keys: r.isi.keys };
};
const baris = [];
let sebelumnya;
const catat = async (langkah, aksi) => {
  const hasilAksi = aksi ? await aksi() : "-";
  const r = await registri();
  const sama = sebelumnya ? (r.diambilPada === sebelumnya.diambilPada ? "sama" : "BARU") : "-";
  baris.push([langkah, hasilAksi, r.status, r.diambilPada, sama, r.jumlah, r.andi || "-"].join("\t"));
  sebelumnya = r;
  return r;
};
const psql = (sql) => execFileSync("docker", ["exec", "tera-db-1", "sh", "-c", `psql -U "$POSTGRES_USER" -d tera_test -Atc "${sql}"`]).toString().trim();

(async () => {
  andiId = (await api("GET", "/api/auth/get-session")).isi.user.id;
  const kegiatanId = (await api("GET", "/api/v1/kegiatan")).isi.data[0].id;
  const terbit = async (nama) => {
    const r = await api("POST", `/api/v1/kegiatan/${kegiatanId}/sertifikat`, { namaPenerima: nama, emailPenerima: "uji-cache@tera.test", peran: "PESERTA" });
    return `POST sertifikat → ${r.status}, ditandatangani ${samar(r.isi.kid)}`;
  };
  const r0 = await catat("1. GET pertama");
  await jeda(1500);
  await catat("2. GET lagi 1,5 detik kemudian");
  const nonaktif = r0.keys.find((k) => k.penerbit?.id === andiId && k.status === "NONAKTIF");
  await catat("3. Kontrol negatif: UPDATE langsung di psql (di luar aplikasi)", async () => {
    psql(`UPDATE kunci_tanda SET \\"dibuatPada\\" = \\"dibuatPada\\" - interval '1 day' WHERE id = '${nonaktif.kid}'`);
    const db = psql(`SELECT to_char(\\"dibuatPada\\" AT TIME ZONE 'UTC', 'YYYY-MM-DD') FROM kunci_tanda WHERE id = '${nonaktif.kid}'`);
    const diCache = (await registri()).keys.find((k) => k.kid === nonaktif.kid).dibuatPada.slice(0, 10);
    return `dibuatPada ${samar(nonaktif.kid)}: basis data ${db}, registri ${diCache}`;
  });
  await catat("4. Rotasi lewat API", async () => {
    const r = await api("POST", "/api/v1/kunci/rotasi");
    const diRegistri = (await registri()).keys.find((k) => k.kid === nonaktif.kid).dibuatPada.slice(0, 10);
    return `POST rotasi → ${r.status}, kunci baru ${samar(r.isi.kid)}; dibuatPada ${samar(nonaktif.kid)} kini ${diRegistri}`;
  });
  const aktif = sebelumnya.keys.find((k) => k.penerbit?.id === andiId && k.status === "AKTIF");
  await catat("5. Cabut kunci aktif lewat API", async () => {
    const r = await api("POST", `/api/v1/kunci/${aktif.kid}/cabut`, { alasan: "Uji cache Modul 9" });
    return `POST cabut ${samar(aktif.kid)} → ${r.status} ${r.isi.status}`;
  });
  await catat("6. Terbit tanpa kunci aktif (kunci dibuat diam-diam)", () => terbit("Uji Cache Satu"));
  await catat("7. Terbit lagi dengan kunci yang sudah terdaftar", () => terbit("Uji Cache Dua"));
  await catat("8. Rotasi lewat Server Action (klik di /dasbor/kunci)", async () => {
    const peramban = await chromium.launch({ channel: "chrome" });
    const halaman = await (await peramban.newContext({ storageState: sesi })).newPage();
    await halaman.goto(dasar + "/dasbor/kunci");
    await halaman.getByRole("button", { name: "Rotasi kunci" }).click();
    await halaman.getByRole("button", { name: "Ya, buat kunci baru" }).click();
    await halaman.waitForURL(/pesan=kunci-dirotasi/);
    const url = halaman.url().replace(dasar, "");
    await peramban.close();
    return `klik Rotasi kunci → ${url}`;
  });
  console.log(`# Cache registri kunci, build produksi, basis data tera_test, ${new Date().toISOString()}. kid disamarkan K1, K2, ...`);
  console.log(["langkah", "aksi", "GET /api/v1/kunci", "diambilPada", "dibanding langkah sebelumnya", "jumlah kunci", "kunci Andi"].join("\t"));
  for (const b of baris) console.log(b);
})().catch((e) => { console.error(String(e.stack ?? e)); process.exit(1); });
