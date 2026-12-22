// Pemeriksaan kata sandi bocor lewat alur daftar sungguhan (DT9 §1). node uji-pwned.cjs <url-dasar> <kasus...>
// Kasus "bocor": kata sandi contoh publik yang terkenal bocor ("password123"); "acak": 24 karakter acak, tidak dicetak.
// Akun sintetis @tera.test di basis data tera_test.
const { randomBytes } = require("node:crypto");
const [dasar, ...kasus] = process.argv.slice(2);
(async () => {
  for (const k of kasus) {
    const email = `uji-pwned-${k}-${Date.now()}@tera.test`;
    const password = k === "bocor" ? "password123" : randomBytes(18).toString("base64url");
    const mulai = Date.now();
    const r = await fetch(`${dasar}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: dasar },
      body: JSON.stringify({ name: "Uji Pwned", email, password }),
    });
    const isi = await r.json().catch(() => null);
    const ringkas = r.ok ? `akun dibuat (user.id <id>)` : `${isi?.code ?? ""} ${JSON.stringify(isi?.message ?? isi)}`;
    console.log(`${new Date().toISOString()}  POST /api/auth/sign-up/email, kata sandi ${k === "bocor" ? "\"password123\"" : "acak 24 karakter"}` +
      ` → ${r.status} ${ringkas} (${Date.now() - mulai} ms)`);
  }
})().catch((e) => { console.error(String(e.stack ?? e)); process.exit(1); });
