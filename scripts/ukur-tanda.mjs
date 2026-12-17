// Ukuran pembanding algoritma tanda tangan untuk KEPUTUSAN.md (K1).
// Menjalankan: node scripts/ukur-tanda.mjs
// Mengukur ukuran kunci publik, ukuran tanda tangan, dan laju tanda tangan/verifikasi
// dengan node:crypto (OpenSSL) atas payload sertifikat contoh berukuran ±400 byte.

import { generateKeyPairSync, sign, verify, constants } from "node:crypto";
import { performance } from "node:perf_hooks";

const payload = Buffer.from(
  JSON.stringify({
    diterbitkan: "2026-12-18T04:11:04.747Z",
    kegiatan: { id: "0193f1a2-7c4b-7d2e-9a10-3b5c6d7e8f90", kategori: "SEMINAR", nama: "Seminar Keamanan Siber 2026", tanggal: "2026-10-14" },
    kid: "kt_keng4wq0r2z1amms",
    kode: "TERA-7QF3-M2KD-9XWB-4HNP",
    penerbit: { id: "IGgdkl2V8JwZKarJh8sdj7kjaFVImG5U", nama: "Himpunan Mahasiswa Informatika" },
    penerima: { nama: "Citra Dewi" },
    peran: "PESERTA",
    v: "tera/1",
  }),
);

const kandidat = [
  {
    nama: "Ed25519",
    buat: () => generateKeyPairSync("ed25519"),
    tanda: (k) => sign(null, payload, k),
    periksa: (k, t) => verify(null, payload, k, t),
    n: 5000,
  },
  {
    nama: "ECDSA P-256 / SHA-256",
    buat: () => generateKeyPairSync("ec", { namedCurve: "P-256" }),
    tanda: (k) => sign("sha256", payload, { key: k, dsaEncoding: "ieee-p1363" }),
    periksa: (k, t) => verify("sha256", payload, { key: k, dsaEncoding: "ieee-p1363" }, t),
    n: 5000,
  },
  {
    nama: "RSA-PSS 3072 / SHA-256",
    buat: () => generateKeyPairSync("rsa", { modulusLength: 3072 }),
    tanda: (k) => sign("sha256", payload, { key: k, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 }),
    periksa: (k, t) => verify("sha256", payload, { key: k, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 }, t),
    n: 300,
    acak: "salt PSS acak",
  },
];

function laju(fn, n) {
  for (let i = 0; i < Math.min(50, n); i++) fn(); // pemanasan
  const mulai = performance.now();
  for (let i = 0; i < n; i++) fn();
  return Math.round((n / (performance.now() - mulai)) * 1000);
}

console.log(`Node ${process.version}, OpenSSL ${process.versions.openssl}, payload ${payload.length} byte\n`);
console.log("| Algoritma | Waktu buat kunci (ms) | Kunci publik (byte, SPKI DER) | Tanda tangan (byte) | Tanda tangan/detik | Verifikasi/detik | Deterministik |");
console.log("|---|---:|---:|---:|---:|---:|---|");
for (const a of kandidat) {
  const t0 = performance.now();
  const { publicKey, privateKey } = a.buat();
  const buatMs = (performance.now() - t0).toFixed(1);
  const t1 = a.tanda(privateKey);
  const t2 = a.tanda(privateKey);
  if (!a.periksa(publicKey, t1)) throw new Error(`${a.nama}: verifikasi gagal`);
  const spki = publicKey.export({ type: "spki", format: "der" }).length;
  const tps = laju(() => a.tanda(privateKey), a.n);
  const vps = laju(() => a.periksa(publicKey, t1), a.n);
  console.log(`| ${a.nama} | ${buatMs} | ${spki} | ${t1.length} | ${tps} | ${vps} | ${t1.equals(t2) ? "ya" : `tidak (${a.acak ?? "nonce acak"})`} |`);
}
