# syntax=docker/dockerfile:1
# Image produksi Tera. Empat tahap: deps → migrasi → build → runner. Image aplikasi (runner) hanya berisi keluaran
# `output: "standalone"` Next.js (server.js + node_modules yang benar-benar dipakai), tanpa kode sumber,
# devDependencies, atau berkas .env. Semua konfigurasi rahasia diberikan saat container dijalankan.

ARG NODE_VERSION=26

# 1. Dependensi: npm ci dari lockfile. postinstall menjalankan `prisma generate`, jadi skema ikut disalin.
FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund

# 2. Migrasi: punya Prisma CLI dan folder migrasi; dipakai layanan compose `migrate` (prisma migrate deploy).
FROM deps AS migrasi
CMD ["npx", "prisma", "migrate", "deploy"]

# 3. Build: kode sumber + `next build`. next build mengimpor modul route untuk mengumpulkan konfigurasinya,
#    dan src/lib/db.ts menolak berjalan tanpa DATABASE_URL. Nilai di bawah hanya tiruan untuk perintah ini
#    (tidak pernah dihubungi, tidak tersimpan di image akhir); tidak ada rahasia yang dibutuhkan saat build.
FROM deps AS build
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 \
    TERA_STANDALONE=1
RUN DATABASE_URL="postgresql://build-tanpa-koneksi@127.0.0.1:1/build" npm run build

# 4. Runner: Node + keluaran standalone, dijalankan sebagai pengguna `node` (bukan root).
FROM node:${NODE_VERSION}-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health > /dev/null || exit 1
CMD ["node", "server.js"]
