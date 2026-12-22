import type { NextConfig } from "next";

const produksi = process.env.NODE_ENV === "production";

// Content-Security-Policy (OWASP A02). 'unsafe-inline' pada script masih diperlukan oleh skrip
// inline Next.js tanpa nonce; nonce akan memaksa seluruh halaman dirender dinamis. Risiko sisa
// ini dicatat di docs/keamanan.md. 'unsafe-eval' dan ws: hanya untuk pengembangan (HMR).
// script-src-attr 'none' menutup sebagian risiko itu: atribut penangan kejadian (onerror=, onclick=)
// tidak pernah dijalankan, padahal itu bentuk XSS tersisip yang paling umum. Next.js dan React tidak
// memakai atribut seperti itu (diuji di semua halaman, docs/praktikum/modul-11.md bagian 3).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${produksi ? "" : " 'unsafe-eval'"}`,
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${produksi ? "" : " ws:"}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const headerKeamanan = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // HSTS hanya berarti di HTTPS; peramban mengabaikannya pada HTTP lokal.
  ...(produksi ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

const nextConfig: NextConfig = {
  // Server mandiri (.next/standalone/server.js) dengan node_modules hasil penelusuran, hanya untuk image Docker
  // (Dockerfile mengatur TERA_STANDALONE=1). Di luar Docker tetap `next start`: Next menyatakan server.js
  // menggantikan `next start`, dan build standalone menyalin .env ke .next/standalone (lihat .dockerignore).
  ...(process.env.TERA_STANDALONE === "1" ? { output: "standalone" as const } : {}),
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: headerKeamanan }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
