// Memeriksa header keamanan HTTP sebuah halaman (OWASP A02 Security Misconfiguration).
// Pemakaian: node scripts/cek-header.mjs <url> [url lain ...]
// Keluar dengan kode 1 bila ada header wajib yang hilang atau header yang membocorkan teknologi.
// Tanpa dependensi; HSTS hanya diwajibkan untuk URL https (peramban mengabaikannya di HTTP).

const urls = process.argv.slice(2);
if (urls.length === 0) {
  console.error("Pemakaian: node scripts/cek-header.mjs <url> [url lain ...]");
  process.exit(2);
}

/** Setiap aturan mengembalikan [status, keterangan]; status: "ok", "kurang", atau "bocor". */
const ATURAN = [
  ["Content-Security-Policy", (h) => {
    const csp = h.get("content-security-policy");
    if (!csp) return ["kurang", "tidak ada"];
    const wajib = ["default-src", "frame-ancestors", "object-src", "base-uri"];
    const hilang = wajib.filter((d) => !new RegExp(`(^|;)\\s*${d}\\s`).test(csp));
    return hilang.length ? ["kurang", `tanpa ${hilang.join(", ")}`] : ["ok", `${csp.split(";").length} direktif`];
  }],
  ["X-Content-Type-Options", (h) => (h.get("x-content-type-options") === "nosniff" ? ["ok", "nosniff"] : ["kurang", h.get("x-content-type-options") ?? "tidak ada"])],
  ["X-Frame-Options", (h) => {
    const v = h.get("x-frame-options");
    if (v && /^(deny|sameorigin)$/i.test(v)) return ["ok", v];
    return /frame-ancestors/.test(h.get("content-security-policy") ?? "") ? ["ok", "diganti CSP frame-ancestors"] : ["kurang", "tidak ada"];
  }],
  ["Referrer-Policy", (h) => (h.get("referrer-policy") ? ["ok", h.get("referrer-policy")] : ["kurang", "tidak ada"])],
  ["Permissions-Policy", (h) => (h.get("permissions-policy") ? ["ok", "ada"] : ["kurang", "tidak ada"])],
  ["Cross-Origin-Opener-Policy", (h) => (h.get("cross-origin-opener-policy") ? ["ok", h.get("cross-origin-opener-policy")] : ["kurang", "tidak ada"])],
  ["Strict-Transport-Security", (h, url) => {
    const v = h.get("strict-transport-security");
    if (url.startsWith("http://")) return ["ok", v ? "ada (diabaikan di HTTP)" : "tidak diwajibkan di HTTP"];
    return v && /max-age=\d{7,}/.test(v) ? ["ok", v] : ["kurang", v ?? "tidak ada"];
  }],
  ["X-Powered-By (harus tidak ada)", (h) => (h.get("x-powered-by") ? ["bocor", h.get("x-powered-by")] : ["ok", "tidak ada"])],
];

let gagal = 0;
for (const url of urls) {
  const res = await fetch(url, { redirect: "manual" });
  console.log(`\n${url} → HTTP ${res.status}`);
  for (const [nama, periksa] of ATURAN) {
    const [status, keterangan] = periksa(res.headers, url);
    if (status !== "ok") gagal++;
    console.log(`  ${status === "ok" ? "OK    " : status === "bocor" ? "BOCOR " : "KURANG"} ${nama.padEnd(32)} ${keterangan}`);
  }
}
console.log(`\n${gagal === 0 ? "Semua header lulus." : `${gagal} pemeriksaan gagal.`}`);
process.exit(gagal === 0 ? 0 : 1);
