# Dokumen Teknis Modul 13 — Container, Deployment, dan CI/CD

Nama/NIM               : [perlu diisi]
Repositori             : https://github.com/tokyokoolkar-sys/tera
URL produksi (HTTPS)   : **belum ada**. Deployment belum dikerjakan (§5)
Tautan run CI terakhir : https://github.com/tokyokoolkar-sys/tera/actions/runs/51040010493 (commit `bcd0002`, kedua job hijau; run terakhir yang mengubah kode atau workflow)

Ditulis 22 Desember 2026. Sebelum modul ini Tera hanya punya layanan `db` di Docker Compose. `Dockerfile`,
`.dockerignore`, layanan `migrate` dan `app`, serta workflow CI dibuat di modul ini (commit `aab36ba` sampai
`bcd0002`). Bukti berupa keluaran perintah yang benar-benar dijalankan, di [`bukti/modul-13/`](bukti/modul-13/):

| Berkas | Isi |
|---|---|
| [`riwayat-run.txt`](bukti/modul-13/riwayat-run.txt) | Semua run workflow CI selama modul ini, dengan tautan dan hasilnya |
| [`ci-periksa.txt`](bukti/modul-13/ci-periksa.txt) | Job pemeriksaan run terakhir: hasil tiap langkah, lingkungan (tersamar), jumlah uji |
| [`ci-container.txt`](bukti/modul-13/ci-container.txt) | Job container run terakhir: ukuran image, isi image, compose, migrasi, uji asap, health 200 dan 503 |
| [`ci-merah-disengaja.txt`](bukti/modul-13/ci-merah-disengaja.txt) | Run merah yang disengaja dan keluaran langkah yang gagal |
| [`health-batas-waktu-merah.txt`](bukti/modul-13/health-batas-waktu-merah.txt), [`-hijau.txt`](bukti/modul-13/health-batas-waktu-hijau.txt) | Uji `/api/health` dengan basis data yang tidak menjawab, sebelum dan sesudah perbaikan (kendala 8) |
| [`lokal.txt`](bukti/modul-13/lokal.txt) | Keluaran lokal: berkas env yang dilacak git, status migrasi, build tanpa rahasia, isi `.next/standalone` |

Image dibangun dan compose dijalankan di runner GitHub Actions (job `container`), bukan di laptop: image dasar
`node:26-alpine` tidak diunduh ke laptop. Perintah di job itu sama dengan perintah lokal
(`docker compose --profile penuh up -d --build`), hanya `.env`-nya dibangkitkan acak per run.

## 1. Konfigurasi dan Secrets

Repositori hanya memuat contoh tanpa nilai (`.env.example`, `.env.test.example`). Nilai lokal ada di `.env` dan
`.env.test`, yang diabaikan git (`.gitignore` baris 25: `.env*`). CI **tidak memakai GitHub Secrets**: setiap
run membangkitkan nilai baru dengan `openssl rand`, mendaftarkannya lewat `::add-mask::` agar tersamar sebagai
`***` di log, dan nilai itu hilang bersama runner. Image tidak memuat rahasia; semuanya diberikan sebagai
environment variable saat container dijalankan.

| Nama | Kegunaan | Rahasia | Lokal | CI | Produksi (rencana) |
|---|---|---|---|---|---|
| `DATABASE_URL` | Koneksi PostgreSQL untuk Prisma (`src/lib/db.ts`, `prisma.config.ts`) | Ya, memuat kata sandi | `.env` → `127.0.0.1:5432/tera`; `.env.test` → `tera_test` | Job periksa: `postgresql://tera@localhost:5432/tera_test` (service container, auth `trust`, tanpa kata sandi). Job container: disusun compose dari `POSTGRES_PASSWORD` | Environment variable platform (connection string Neon) |
| `POSTGRES_PASSWORD` | Kata sandi pengguna `tera` di container PostgreSQL | Ya | `.env`, dibaca compose | Job container: `openssl rand -hex 24` per run | Tidak dipakai (basis data terkelola) |
| `BETTER_AUTH_SECRET` | Kunci HMAC cookie sesi Better Auth | Ya | `.env`, dari `npm run kunci:baru` | `openssl rand -base64 32` per run | Environment variable platform, nilai unik |
| `TERA_MASTER_KEY` | Kunci induk 32 byte; HKDF menurunkan kunci enkripsi email, indeks buta, dan KEK kunci tanda tangan | Ya | `.env` | `openssl rand -base64 32` per run | Environment variable platform, dengan cadangan di pengelola kata sandi |
| `SEED_PASSWORD` | Kata sandi akun seed sintetis | Ya | `.env` dan `.env.test` (nilai berbeda) | `openssl rand -base64 32` per run (seed E2E) | Tidak diisi; produksi tidak di-seed |
| `MAILTRAP_API_TOKEN` | Token API Mailtrap Email Sandbox | Ya | Opsional; tanpa ini email tidak dikirim | Tidak diisi | Environment variable platform |
| `MAILTRAP_SANDBOX_ID` | Id sandbox Mailtrap | Tidak | Opsional | Tidak diisi | Environment variable platform |
| `SUREL_PENGIRIM` | Alamat pengirim email | Tidak | Bawaan `tera@tera.test` | Tidak diisi | Environment variable platform |
| `BETTER_AUTH_URL` | Asal aplikasi: pemeriksaan `Origin` (`src/lib/api/rute.ts`) dan tautan verifikasi | Tidak | `http://localhost:3000` | E2E: `http://localhost:3100` (`tests/e2e/lingkungan.ts`); compose: `http://localhost:3000` | URL HTTPS produksi |
| `TERA_UJI`, `TERA_HIBP`, `TERA_LOG_UJI` | Sakelar uji: batas laju mati, Pwned Passwords mati, log saat uji | Tidak | Diisi konfigurasi Vitest dan Playwright, tidak di `.env` | Sama | Tidak pernah diisi |
| `TERA_STANDALONE` | Mengaktifkan `output: "standalone"` (§2) | Tidak | Tidak diisi | Diisi `Dockerfile` tahap build | Dari `Dockerfile` |
| `TERA_PORT_E2E` | Port server E2E bila 3100 terpakai | Tidak | Opsional | Tidak diisi (3100) | — |

```console
$ git ls-files | grep -i env
.env.example
.env.test.example

$ git check-ignore -v .env .env.test .next/standalone/.env
.gitignore:25:.env*	.env
.gitignore:25:.env*	.env.test
.gitignore:5:/.next/	.next/standalone/.env
```

**Perbedaan dari rencana Tugas Pendahuluan.** TP Modul 13 merencanakan GitHub Secrets untuk
`BETTER_AUTH_SECRET`, `TERA_MASTER_KEY`, dan kata sandi service container. Saat dibangun ternyata tidak perlu.
Nilai uji tidak harus sama antar run, jadi lebih aman dibangkitkan per run: tidak ada yang tersimpan di
pengaturan repositori, tidak ada yang perlu dirotasi, dan kebocoran log satu run tidak berguna untuk run lain.
Kata sandi service container diganti `POSTGRES_HOST_AUTH_METHOD: trust`. Kata sandi tetap di `ci.yml` tetaplah
kata sandi di repositori, walaupun sekali pakai. Container itu hanya hidup selama run dan hanya terjangkau dari
runner yang sama.

## 2. Container

### Tahap Dockerfile

[`Dockerfile`](../../Dockerfile) punya empat tahap. Layanan compose memilih tahapnya lewat `target`.

| Tahap | Dari | Isi | Alasan |
|---|---|---|---|
| `deps` | `node:26-alpine` | `package.json`, `package-lock.json`, `prisma.config.ts`, `prisma/`; `npm ci` | Lapisan dependensi hanya dibangun ulang bila lockfile atau skema berubah, bukan setiap kali kode berubah. Skema disalin karena `postinstall` menjalankan `prisma generate` |
| `migrasi` | `deps` | `CMD npx prisma migrate deploy` | Punya Prisma CLI dan folder migrasi. Dipakai layanan `migrate` (§3) |
| `build` | `deps` | Seluruh kode (`COPY . .`), `TERA_STANDALONE=1`, `npm run build` | Menghasilkan `.next/standalone` dan `.next/static`. Tahap ini tidak menjadi image yang dijalankan |
| `runner` | `node:26-alpine` | Hanya `.next/standalone` dan `.next/static`; `USER node`; `HEALTHCHECK` ke `/api/health`; `CMD node server.js` | Image aplikasi: tanpa kode sumber, tanpa devDependencies, tanpa `.env`, tidak berjalan sebagai root |

Beberapa keputusan di dalamnya:

- **Build tanpa rahasia.** `next build` mengimpor modul rute untuk mengumpulkan konfigurasinya, dan
  `src/lib/db.ts` melempar galat bila `DATABASE_URL` kosong. Tahap build memberi URL tiruan
  (`postgresql://build-tanpa-koneksi@127.0.0.1:1/build`) hanya untuk perintah `RUN` itu, bukan sebagai `ENV`,
  dan URL itu tidak pernah dihubungi. Better Auth mencetak 13 baris "You are using the default secret" selama
  build, tetapi build selesai dengan exit 0 dan 27 rute (`lokal.txt`). Rahasia baru dibaca saat server berjalan.
  Dua uji di job container membuktikannya (§5). Cookie dengan token utuh tetapi tanda tangan diubah ditolak, padahal
  token itu ada di basis data. Setelah `app` dibuat ulang dengan `BETTER_AUTH_SECRET` lain, cookie yang tadinya sah
  juga ditolak, walau baris sesinya masih ada. Bila rahasia tertanam saat build, cookie itu akan tetap diterima.
- **Non-root.** Tahap `runner` menyalin berkas dengan `--chown=node:node` lalu `USER node`. Job CI mencetak
  `uid=1000(node)` dari dalam image.
- **`public/` tidak disalin.** Tera tidak punya berkas statis di `public/`; folder kosong tidak ikut git.
  Dokumentasi Next.js menyebut `server.js` tidak menyalin `public` maupun `.next/static`. Bila kelak ada berkas
  di `public/`, tahap `runner` perlu `COPY --from=build /app/public ./public`.
- **Health check.** `HEALTHCHECK` memanggil `/api/health` dengan `wget` (bawaan Alpine). Rute itu menjalankan
  `SELECT 1` dengan batas tunggu 2 detik dan mengirim `Cache-Control: no-store`, sehingga jawaban sehat tidak
  pernah diambil dari cache. Container ditandai *unhealthy* bila basis data tidak terjangkau, bukan hanya bila
  proses Node mati. Keduanya teramati di CI: `healthy` saat basis data hidup, `unhealthy` setelah dihentikan.

### `.dockerignore`

```gitignore
.env
.env.*
!.env.example
*.pem
*.key
node_modules
.next
src/generated
.git
.github
.vscode
.claude
docs
tests
playwright
playwright-report
test-results
coverage
scripts
playwright.config.ts
vitest.config.mts
eslint.config.mjs
*.md
Dockerfile
docker-compose.yml
```

Pengecualian terpenting adalah `.env*`. Dokumentasi Next.js 16.5 (`output.md`, bagian standalone) menyebut
bahwa bila `next build` memuat `.env`, keluaran standalone ikut menyimpan salinannya di `.next/standalone`. Itu
terbukti di laptop: `TERA_STANDALONE=1 npx next build` dengan `.env` di folder proyek menghasilkan
`.next/standalone/.env` (`lokal.txt`). Tanpa `.dockerignore`, `.env` pengembangan akan ikut masuk image. Job CI
memeriksa hal itu di setiap run:

```console
$ docker run --rm --entrypoint sh tera-app:lokal -c 'id; ls -a /app; test ! -e /app/.env && test ! -d /app/src && echo ...'
uid=1000(node) gid=1000(node) groups=1000(node),1000(node)
.
..
.next
node_modules
package.json
server.js
tanpa .env dan tanpa src: OK
```

`node_modules`, `.next`, dan `src/generated` dikecualikan karena dibangun ulang di dalam image untuk Linux.
Salinan dari Windows akan berisi biner native yang salah. Konfigurasi Playwright, Vitest, dan ESLint dikecualikan
karena `next build` memeriksa tipe semua berkas `.ts`, sementara `playwright.config.ts` mengimpor dari `tests/`
yang tidak ikut disalin (kendala 1, §6).

### Ukuran image dan output standalone

```console
$ docker image ls --format "table {{.Repository}}:{{.Tag}}\t{{.Size}}" | grep -E "^(REPOSITORY|tera)"
REPOSITORY:TAG                                      SIZE
tera-app:lokal                                      315MB
tera-migrate:latest                                 1.93GB
```

Alasan memakai `output: "standalone"`: Next.js menelusuri `import`/`require` (`@vercel/nft`) dan hanya
menyalin berkas `node_modules` yang benar-benar dipakai server. Di laptop, `.next/standalone` berukuran 28 MB,
sedangkan `node_modules` proyek 861 MB, karena devDependencies seperti Playwright, Vitest, ESLint, dan
TypeScript tidak dibutuhkan saat berjalan. Image `tera-app` berukuran 315 MB di disk dan 77,6 MB ukuran konten
(yang diunduh dari registry). Menurut `docker history`, 189 MB di antaranya adalah image dasar (Node 180 MB dan
Alpine 9,1 MB), sedangkan Tera sendiri hanya 47 MB keluaran standalone ditambah 1,3 MB `.next/static`:

```console
$ docker history --format "table {{.Size}}\t{{.CreatedBy}}" tera-app:lokal
SIZE      CREATED BY
0B        CMD ["node" "server.js"]
0B        HEALTHCHECK {Test:[CMD-SHELL wget -qO- http:…
0B        EXPOSE 3000/tcp
0B        USER node
1.27MB    COPY --chown=node:node /app/.next/static ./.…
47MB      COPY --chown=node:node /app/.next/standalone…
0B        ENV NODE_ENV=production NEXT_TELEMETRY_DISAB…
8.19kB    WORKDIR /app
...       (lapisan image dasar node:26-alpine)
180MB     RUN /bin/sh -c addgroup -g 1000 node     && …
9.12MB    ADD alpine-minirootfs-3.25.1-x86_64.tar.gz /…
```

Standalone hanya aktif bila `TERA_STANDALONE=1`, yang diatur `Dockerfile`. Dokumentasi Next.js menyatakan
`server.js` dipakai *sebagai pengganti* `next start`, dan `next start` memang mencetak peringatan
`"next start" does not work with "output: standalone" configuration` saat dicoba. E2E dan build produksi lokal
tetap memakai `next start`, jadi di luar Docker konfigurasinya tetap biasa (kendala 3).

Image `tera-migrate` besar (1,93 GB) karena memakai tahap `deps` lengkap, termasuk devDependencies. Image itu
hanya dijalankan sekali saat deploy dan tidak melayani permintaan. Perbaikan yang mungkin adalah tahap khusus
berisi Prisma CLI saja. Belum dikerjakan, karena versi CLI-nya harus dijaga sama dengan lockfile.

### `docker compose ps -a` dan `/api/health`

[`docker-compose.yml`](../../docker-compose.yml) memakai profil supaya alur pengembangan tidak berubah:
`docker compose up -d` tetap hanya menyalakan `db`, sedangkan `--profile penuh` menambah `migrate` dan `app`.
Urutan dijaga `depends_on`: `migrate` menunggu `db` *healthy*, dan `app` menunggu `migrate`
`service_completed_successfully`. Aplikasi tidak pernah berjalan di atas skema lama. Bila migrasi gagal,
aplikasi tidak dinyalakan sama sekali.

Saat basis data hidup, setelah `HEALTHCHECK` image menandai `app` *healthy*:

```console
$ curl -s -w '%{http_code}' http://localhost:3000/api/health
HTTP 200
{"status":"ok","basisData":"ok"}
$ curl -s -D - -o /dev/null http://localhost:3000/api/health
HTTP/1.1 200 OK
cache-control: no-store
content-type: application/json

$ docker inspect --format '{{.State.Health.Status}}' <id app>
healthy

$ docker compose --profile penuh ps -a
NAME             IMAGE                COMMAND                  SERVICE   CREATED          STATUS                     PORTS
tera-app-1       tera-app:lokal       "docker-entrypoint.s…"   app       6 seconds ago    Up 6 seconds (healthy)     127.0.0.1:3000->3000/tcp
tera-db-1        postgres:18-alpine   "docker-entrypoint.s…"   db        18 seconds ago   Up 16 seconds (healthy)    127.0.0.1:5432->5432/tcp
tera-migrate-1   tera-migrate         "docker-entrypoint.s…"   migrate   16 seconds ago   Exited (0) 9 seconds ago
```

`app` baru dibuat 6 detik sebelumnya karena uji rotasi rahasia (§5) membuatnya ulang. `migrate` berstatus
`Exited (0)`: layanan sekali jalan yang selesai dengan sukses, bukan galat.

Setelah `docker compose stop db`:

```console
HTTP 503
{"status":"galat","basisData":"tidak-terjangkau"}

$ docker inspect --format '{{.State.Health.Status}}' <id app>
unhealthy
$ docker inspect --format '{{range .State.Health.Log}}{{.ExitCode}} {{.Start}}{{println}}{{end}}' <id app> | tail -4
1 2026-12-22 11:01:30.274034968 +0000 UTC
1 2026-12-22 11:01:40.408712984 +0000 UTC
1 2026-12-22 11:01:50.546226812 +0000 UTC

$ docker compose --profile penuh ps -a
NAME             IMAGE                COMMAND                  SERVICE   CREATED          STATUS                      PORTS
tera-app-1       tera-app:lokal       "docker-entrypoint.s…"   app       37 seconds ago   Up 37 seconds (unhealthy)   127.0.0.1:3000->3000/tcp
tera-db-1        postgres:18-alpine   "docker-entrypoint.s…"   db        49 seconds ago   Exited (0) 30 seconds ago
tera-migrate-1   tera-migrate         "docker-entrypoint.s…"   migrate   47 seconds ago   Exited (0) 40 seconds ago
```

Tiga probe gagal beruntun dengan kode keluar 1, berjarak 10 detik sesuai `--interval`: `wget` mendapat 503 dengan
cepat. Pada run sebelum perbaikan batas tunggu, probe yang sama mencatat kode `-1` berjarak 13 detik, yaitu habis
waktu 3 detik karena `/api/health` menggantung (kendala 8).

## 3. Migrasi Basis Data

Di compose, layanan `migrate` (log di `ci-container.txt`):

```console
migrate-1  | Datasource "db": PostgreSQL database "tera", schema "public" at "db:5432"
migrate-1  | 2 migrations found in prisma/migrations
migrate-1  | Applying migration `20261217203527_awal`
migrate-1  | Applying migration `20261217205733_notifikasi_email`
migrate-1  | The following migration(s) have been applied:
...
migrate-1  | All migrations have been successfully applied.
```

Di job pemeriksaan CI, ke basis data uji kosong, perintahnya sama (`npx prisma migrate deploy`) dan keluarannya
sama (`ci-periksa.txt`). Di basis data pengembangan yang sudah termigrasi, perintah yang sama tidak melakukan apa
pun (`lokal.txt`):

```console
$ npx prisma migrate status
2 migrations found in prisma/migrations
Database schema is up to date!

$ npx prisma migrate deploy
2 migrations found in prisma/migrations
No pending migrations to apply.
```

**Produksi: belum ada** (§5). Rencananya `prisma migrate deploy` dijalankan sebagai *pre-deploy command*
platform, atau sebagai job sekali jalan dengan image `migrasi`, sebelum versi baru menerima lalu lintas.

**Mengapa tidak `migrate dev` atau `db push` di produksi:**

- `prisma migrate dev` adalah alat pengembangan. Ia membandingkan skema dengan riwayat migrasi memakai
  *shadow database*, dapat membuat berkas migrasi baru dari perbedaan yang ditemukan, dan dapat menawarkan reset
  basis data bila riwayat tidak cocok. Reset berarti seluruh data hilang. Produksi juga tidak seharusnya
  memberi izin membuat basis data (untuk shadow database).
- `prisma db push` menyamakan skema basis data dengan `schema.prisma` tanpa berkas migrasi dan tanpa catatan di
  `_prisma_migrations`. Perubahan yang membuang kolom dapat menghapus data tanpa SQL yang pernah ditinjau, dan
  tidak ada riwayat untuk menelusuri kapan skema berubah.
- `prisma migrate deploy` hanya menerapkan berkas SQL yang sudah di-commit dan ditinjau, berurutan, dan mencatat
  setiap migrasi. Ia tidak membuat migrasi dan tidak pernah me-reset; bila ada yang tidak cocok, ia gagal. Itu
  sebabnya CI juga memakainya: perintah yang diuji di setiap run sama dengan perintah produksi.

## 4. Continuous Integration

### Isi `ci.yml`

Berkas lengkap [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) pada commit `bcd0002`:

```yaml
# CI Tera: setiap push dan pull request. Tidak memakai secret repositori: rahasia uji dibangkitkan acak
# per run dan disamarkan dari log. Basis data uji adalah container layanan yang hilang setelah run.
name: CI

on:
  # Push ke main dan branch kerja; branch lain (mis. Dependabot) diuji lewat pull request agar tidak dua kali.
  push:
    branches: [main, "praktikum/**", "lab/**"]
  pull_request:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  periksa:
    name: Lint, tipe, uji, build, E2E
    runs-on: ubuntu-latest
    timeout-minutes: 20
    services:
      postgres:
        image: postgres:18-alpine
        env:
          POSTGRES_USER: tera
          POSTGRES_DB: tera_test
          # Tanpa kata sandi di repositori: container hanya hidup selama run dan hanya terjangkau dari runner ini.
          POSTGRES_HOST_AUTH_METHOD: trust
        ports:
          - 5432:5432
        options: >-
          --health-cmd "pg_isready -U tera -d tera_test"
          --health-interval 5s
          --health-timeout 3s
          --health-retries 10
    env:
      # Nama basis data berakhiran _test: uji integrasi dan E2E menolak basis data lain.
      DATABASE_URL: postgresql://tera@localhost:5432/tera_test?schema=public
      NEXT_TELEMETRY_DISABLED: "1"
    steps:
      - uses: actions/checkout@v7

      - uses: actions/setup-node@v7
        with:
          node-version: 26
          cache: npm

      - name: Rahasia uji sekali pakai
        run: |
          for kunci in BETTER_AUTH_SECRET TERA_MASTER_KEY SEED_PASSWORD; do
            nilai="$(openssl rand -base64 32)"
            echo "::add-mask::$nilai"
            echo "$kunci=$nilai" >> "$GITHUB_ENV"
          done

      - name: Pasang dependensi (npm ci, termasuk prisma generate)
        run: npm ci --no-audit --no-fund

      - name: Lint
        run: npm run lint

      - name: Pemeriksaan tipe
        run: npm run typecheck

      - name: Uji unit
        run: npm run test:unit

      - name: Migrasi basis data uji (prisma migrate deploy)
        run: npx prisma migrate deploy

      - name: Uji integrasi
        run: npm run test:integrasi

      - name: Build produksi
        run: npm run build

      - name: Uji E2E (Playwright, Google Chrome bawaan runner)
        run: npm run e2e

      - name: Simpan laporan E2E bila gagal
        if: failure()
        uses: actions/upload-artifact@v7
        with:
          name: laporan-playwright
          path: playwright-report/
          retention-days: 7

  container:
    name: Image Docker dan compose
    needs: periksa
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7

      - name: Berkas .env sekali pakai untuk compose
        run: |
          # Kata sandi basis data heksadesimal karena dipakai di dalam URL; TERA_MASTER_KEY harus 32 byte base64.
          sandi="$(openssl rand -hex 24)"; rahasia="$(openssl rand -base64 32)"; induk="$(openssl rand -base64 32)"
          for nilai in "$sandi" "$rahasia" "$induk"; do echo "::add-mask::$nilai"; done
          printf "POSTGRES_PASSWORD=%s\nBETTER_AUTH_SECRET=%s\nTERA_MASTER_KEY=%s\n" "$sandi" "$rahasia" "$induk" > .env

      - name: Build image (tahap runner dan migrasi)
        run: docker compose --profile penuh build

      - name: Ukuran image
        run: |
          docker image ls --format "table {{.Repository}}:{{.Tag}}\t{{.Size}}" | grep -E "^(REPOSITORY|tera)"
          echo "== tera-app: ukuran di disk dan ukuran konten (yang diunduh dari registry)"
          docker image ls tera-app
          echo "== Lapisan tera-app (docker history)"
          docker history --format "table {{.Size}}\t{{.CreatedBy}}" tera-app:lokal | cut -c1-150

      - name: Image tidak memuat .env atau kode sumber
        run: |
          docker run --rm --entrypoint sh tera-app:lokal -c 'id; ls -a /app; test ! -e /app/.env && test ! -d /app/src && echo "tanpa .env dan tanpa src: OK"'

      - name: Jalankan basis data, migrasi, dan aplikasi
        run: docker compose --profile penuh up -d

      - name: /api/health saat basis data hidup (harus 200)
        run: |
          for i in $(seq 1 30); do
            kode="$(curl -s -o /tmp/sehat.json -w '%{http_code}' http://localhost:3000/api/health || true)"
            [ "$kode" = "200" ] && break
            sleep 2
          done
          echo "HTTP $kode"; cat /tmp/sehat.json; echo
          test "$kode" = "200"
          curl -s -D - -o /dev/null http://localhost:3000/api/health | grep -i -E "^(HTTP|cache-control|content-type)"

      - name: Uji asap container (header, endpoint terlindungi, pengalihan dasbor)
        run: |
          echo "== Header keamanan GET /"
          curl -s -D - -o /dev/null http://localhost:3000/ | grep -i -E "^(HTTP|content-security-policy|x-content-type-options|x-frame-options|referrer-policy|strict-transport-security|x-powered-by)"
          echo "== GET /api/v1/sertifikat tanpa sesi (harus 401)"
          kode="$(curl -s -o /tmp/tanpa-sesi.json -w '%{http_code}' http://localhost:3000/api/v1/sertifikat)"
          echo "HTTP $kode"; cat /tmp/tanpa-sesi.json; echo
          test "$kode" = "401"
          echo "== GET /dasbor tanpa sesi (harus dialihkan ke /masuk)"
          tujuan="$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' http://localhost:3000/dasbor)"
          echo "HTTP $tujuan"
          case "$tujuan" in 307\ */masuk\?kembali=%2Fdasbor) ;; *) exit 1 ;; esac

      - name: Uji asap autentikasi (daftar, sesi, tanda tangan cookie)
        run: |
          asal=http://localhost:3000
          sandi="$(openssl rand -hex 16)"; echo "::add-mask::$sandi"
          echo "== Daftar akun sintetis (autoSignIn: cookie sesi langsung diterbitkan)"
          kode="$(curl -s -o /tmp/daftar.json -w '%{http_code}' -c /tmp/kuki.txt -H 'content-type: application/json' -H "origin: $asal" \
            -d "{\"name\":\"Uji Asap\",\"email\":\"asap-$(date +%s)@tera.test\",\"password\":\"$sandi\"}" "$asal/api/auth/sign-up/email")"
          echo "HTTP $kode"; test "$kode" = "200"
          echo "== Atribut cookie sesi (cookie jar curl: #HttpOnly_ = HttpOnly, kolom 4 = Secure)"
          awk -F'\t' '/session_token/ { print "nama=" $6, "HttpOnly=" ($1 ~ /^#HttpOnly_/ ? "ya" : "tidak"), "Secure=" ($4 == "TRUE" ? "ya" : "tidak") }' /tmp/kuki.txt
          echo "== GET /api/auth/get-session dengan cookie"
          kode="$(curl -s -o /tmp/sesi.json -w '%{http_code}' -b /tmp/kuki.txt "$asal/api/auth/get-session")"
          echo "HTTP $kode"; grep -o -E '"(name|role|emailVerified)":("[^"]*"|true|false)' /tmp/sesi.json | tr '\n' ' '; echo
          grep -q '"name":"Uji Asap"' /tmp/sesi.json
          echo "== Token tetap, tanda tangan diubah satu karakter (harus ditolak: token ini ada di basis data)"
          awk -F'\t' -v OFS='\t' '/session_token/ { i = index($7, "."); s = substr($7, i + 1, 1); $7 = substr($7, 1, i) (s == "A" ? "B" : "A") substr($7, i + 2) } { print }' /tmp/kuki.txt > /tmp/kuki-rusak.txt
          hasil="$(curl -s -b /tmp/kuki-rusak.txt "$asal/api/auth/get-session")"
          echo "$hasil"; test "$hasil" = "null"

      - name: BETTER_AUTH_SECRET diganti saat runtime, cookie lama harus ditolak
        run: |
          echo "== Baris sesi di basis data sebelum app dijalankan ulang"
          docker compose exec -T db psql -U tera -d tera -tAc 'select count(*) from session'
          baru="$(openssl rand -base64 32)"; echo "::add-mask::$baru"
          # Variabel shell menang atas .env saat compose menyusun environment; hanya app yang dibuat ulang.
          BETTER_AUTH_SECRET="$baru" docker compose --profile penuh up -d --no-deps app
          for i in $(seq 1 30); do
            [ "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/api/health || true)" = "200" ] && break
            sleep 2
          done
          echo "== GET /api/auth/get-session dengan cookie yang sama, app kini memakai rahasia lain"
          hasil="$(curl -s -b /tmp/kuki.txt http://localhost:3000/api/auth/get-session)"
          echo "$hasil"
          echo "== Baris sesi di basis data sesudahnya (masih ada)"
          docker compose exec -T db psql -U tera -d tera -tAc 'select count(*) from session'
          test "$hasil" = "null"

      - name: HEALTHCHECK image menandai app healthy
        run: |
          id="$(docker compose --profile penuh ps -q app)"
          for i in $(seq 1 30); do
            status="$(docker inspect --format '{{.State.Health.Status}}' "$id")"
            [ "$status" = "healthy" ] && break
            sleep 2
          done
          echo "State.Health.Status: $status"; test "$status" = "healthy"

      - name: docker compose ps -a dan log migrasi
        run: |
          docker compose --profile penuh ps -a
          docker compose --profile penuh logs migrate

      - name: /api/health saat basis data dihentikan (harus 503)
        run: |
          docker compose stop db
          kode="$(curl -s -o /tmp/sakit.json -w '%{http_code}' http://localhost:3000/api/health || true)"
          echo "HTTP $kode"; cat /tmp/sakit.json; echo
          test "$kode" = "503"

      - name: HEALTHCHECK image menandai app unhealthy setelah basis data mati
        run: |
          id="$(docker compose --profile penuh ps -q app)"
          for i in $(seq 1 45); do
            status="$(docker inspect --format '{{.State.Health.Status}}' "$id")"
            [ "$status" = "unhealthy" ] && break
            sleep 2
          done
          echo "State.Health.Status: $status"
          echo "== Empat pemeriksaan terakhir (kode keluar, waktu mulai)"
          docker inspect --format '{{range .State.Health.Log}}{{.ExitCode}} {{.Start}}{{println}}{{end}}' "$id" | tail -4
          docker compose --profile penuh ps -a
          test "$status" = "unhealthy"

      - name: Bersihkan
        if: always()
        run: docker compose --profile penuh down -v
```

### Urutan langkah

Job `periksa` berjalan lebih dulu; job `container` hanya berjalan bila `periksa` lulus (`needs: periksa`).
Membangun image dari kode yang gagal uji membuang waktu runner.

| No | Langkah | Alasan posisinya |
|---:|---|---|
| 1 | Rahasia uji sekali pakai | Langkah lain membutuhkannya, dan nilainya harus didaftarkan ke `::add-mask::` sebelum ada perintah yang bisa mencetaknya |
| 2 | `npm ci` | Memasang versi persis dari lockfile, dan gagal bila lockfile tidak cocok dengan `package.json`. `postinstall` menjalankan `prisma generate` |
| 3 | Lint | Paling murah (detik), tanpa basis data |
| 4 | Pemeriksaan tipe | Masih tanpa basis data, lebih lambat dari lint. `next typegen` menyiapkan tipe rute |
| 5 | Uji unit | Logika murni (kriptografi, validasi): 119 uji tanpa basis data |
| 6 | `prisma migrate deploy` | Membuktikan semua migrasi berlaku dari basis data kosong dengan perintah produksi. Uji integrasi membutuhkan skemanya |
| 7 | Uji integrasi | 77 uji terhadap PostgreSQL sungguhan (`tera_test`) |
| 8 | Build produksi | Mahal, jadi setelah kode terbukti benar. Juga menangkap galat yang lolos uji, misalnya prerender |
| 9 | E2E | 16 uji Playwright terhadap hasil build langkah 8 (`next start`), memakai Google Chrome bawaan runner (tidak ada unduhan peramban). Paling lambat dan membutuhkan semua langkah sebelumnya |
| 10 | Laporan E2E (`if: failure()`) | Laporan Playwright diunggah sebagai artefak hanya bila ada langkah yang gagal |
| — | Job `container` | Build image, ukuran dan lapisannya, isi image, compose naik, health 200, uji asap (header, 401, pengalihan, autentikasi), rotasi rahasia, tunggu *healthy*, `ps -a`, matikan `db`, health 503, tunggu *unhealthy*, bersihkan (`if: always()`) |

Pengaturan lain di workflow: `permissions: contents: read` (token CI hanya bisa membaca),
`concurrency` dengan `cancel-in-progress` (push baru ke ref yang sama membatalkan run lama, sehingga di
`riwayat-run.txt` ada tiga run `cancelled`), dan pemicu `push` hanya untuk `main`, `praktikum/**`, dan `lab/**`.
Branch lain, termasuk branch Dependabot, hanya diuji lewat pull request, sehingga tidak dijalankan dua kali. Branch
`praktikum/**` yang punya pull request terbuka tetap diuji dua kali (sekali per pemicu), karena kedua run berada di
grup `concurrency` yang berbeda.

### Run hijau, run merah, dan perbaikannya

| Run | Branch, commit | Hasil | Keterangan |
|---|---|---|---|
| [51030982409](https://github.com/tokyokoolkar-sys/tera/actions/runs/51030982409) | `main`, `aab36ba` | Merah (tidak disengaja) | Job periksa hijau; build image gagal `TS2307` (kendala 1) |
| [51031857180](https://github.com/tokyokoolkar-sys/tera/actions/runs/51031857180) | `main`, `f957e1e` | Hijau | Perbaikan `.dockerignore` |
| [51031084080](https://github.com/tokyokoolkar-sys/tera/actions/runs/51031084080) | `lab/ci-merah`, `fb4f848` | **Merah (disengaja)** | Galat tipe sengaja: `export const KATEGORI_BAWAAN: KategoriKegiatan = "RAPAT"` |
| [51031426340](https://github.com/tokyokoolkar-sys/tera/actions/runs/51031426340) | `lab/ci-merah`, `9f1a748` | Periksa hijau, container merah | Galat tipe di-revert; branch belum punya perbaikan `.dockerignore` dari `main` |
| [51032919632](https://github.com/tokyokoolkar-sys/tera/actions/runs/51032919632) | `lab/ci-merah`, `3c2d711` | **Hijau** | `main` di-merge ke branch lab |
| [51038292411](https://github.com/tokyokoolkar-sys/tera/actions/runs/51038292411) | `main`, `8252ab8` | Hijau | Menampilkan probe HEALTHCHECK habis waktu (`-1`) setelah basis data mati (kendala 8) |
| [51040010493](https://github.com/tokyokoolkar-sys/tera/actions/runs/51040010493) | `main`, `bcd0002` | **Hijau** | Run terakhir yang mengubah kode; sumber `ci-periksa.txt` dan `ci-container.txt` |

Run merah yang disengaja berhenti di langkah yang tepat. Lint lulus, pemeriksaan tipe gagal, dan semua langkah
sesudahnya `SKIPPED`, termasuk job `container` (`ci-merah-disengaja.txt`):

```console
src/lib/domain.ts(29,14): error TS2322: Type '"RAPAT"' is not assignable to type '"SEMINAR" | "LOMBA" | "PELATIHAN" | "KEPANITIAAN" | "LAINNYA"'.
Process completed with exit code 2.
```

Perbaikannya adalah `git revert` (commit `9f1a748`). Branch `lab/ci-merah` hanya untuk latihan ini dan tidak
di-merge ke `main`.

### Aturan status check wajib pada `main`

[perlu diisi: tangkapan layar ruleset] Belum diatur, karena mengubah pengaturan repositori dilakukan pemilik
akun. Langkahnya: *Settings → Rules → Rulesets → New branch ruleset*, target `main`, aktifkan *Require status
checks to pass*, lalu tambahkan dua check dengan nama job: `Lint, tipe, uji, build, E2E` dan
`Image Docker dan compose`. Setelah aturan aktif, perubahan ke `main` masuk lewat branch dan pull request,
seperti alur review di Modul 7.

## 5. Deployment dan Uji Asap

**Belum dikerjakan.** Membuat akun dan layanan hosting tidak termasuk pekerjaan yang dilakukan di sini; URL
produksi diisi setelah pemilik repositori melakukannya.

- **Platform yang direncanakan (dari TP Modul 13):** Render (web service dari `Dockerfile` ini, paket Free)
  dengan Neon (PostgreSQL, paket Free). Alasan utamanya, Tera menyimpan penghitung batas percobaan masuk di
  memori proses, sehingga lebih cocok dengan satu proses Node yang terus hidup daripada fungsi serverless. Image
  yang dideploy juga sama dengan yang diuji CI.
- **Kuota yang diawasi:** jam compute Neon (pemantau uptime yang terlalu sering memanggil `/api/health` membuat
  compute tidak pernah tidur), jam instans dan *spin-down* Render paket gratis, serta kuota email Mailtrap.
- **Uji asap produksi** (pengalihan HTTP ke HTTPS, header, `/api/health`, endpoint terlindungi, cookie `Secure`):
  [perlu diisi setelah deploy].

Yang sudah bisa diuji tanpa produksi diuji pada image di job `container` (`ci-container.txt`):

```console
== Header keamanan GET /
HTTP/1.1 200 OK
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; script-src-attr 'none'; ...
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Strict-Transport-Security: max-age=63072000; includeSubDomains
== GET /api/v1/sertifikat tanpa sesi (harus 401)
HTTP 401
{"type":"https://github.com/tokyokoolkar-sys/tera/blob/main/docs/api/masalah.md#tidak-terautentikasi","title":"Perlu masuk","status":401,...}
== GET /dasbor tanpa sesi (harus dialihkan ke /masuk)
HTTP 307 http://localhost:3000/masuk?kembali=%2Fdasbor
== Daftar akun sintetis (autoSignIn: cookie sesi langsung diterbitkan)
HTTP 200
== Atribut cookie sesi (cookie jar curl: #HttpOnly_ = HttpOnly, kolom 4 = Secure)
nama=better-auth.session_token HttpOnly=ya Secure=tidak
== GET /api/auth/get-session dengan cookie
HTTP 200
"name":"Uji Asap" "emailVerified":false "role":"PENERIMA"
== Token tetap, tanda tangan diubah satu karakter (harus ditolak: token ini ada di basis data)
null
== Baris sesi di basis data sebelum app dijalankan ulang
1
 Container tera-app-1 Recreated
== GET /api/auth/get-session dengan cookie yang sama, app kini memakai rahasia lain
null
== Baris sesi di basis data sesudahnya (masih ada)
1
```

Header `X-Powered-By` tidak muncul (`poweredByHeader: false`). HSTS ikut terkirim karena image berjalan dengan
`NODE_ENV=production`, tetapi peramban mengabaikannya di HTTP. Cookie sesi berstatus `Secure=tidak` karena
`BETTER_AUTH_URL` compose adalah `http://`. Better Auth memasang `Secure` bila URL dasarnya `https://`, dan itu
yang harus diperiksa pada uji asap produksi. Uji asap ini berjalan di image; alur aplikasi lengkap diuji oleh 16
uji E2E pada build `next start`, bukan pada image.

## 6. Kendala dan Penyelesaian

| No | Kendala | Penyelesaian |
|---:|---|---|
| 1 | Run CI pertama merah: build image gagal `playwright.config.ts(2,43): error TS2307: Cannot find module './tests/e2e/lingkungan'`. `next build` memeriksa tipe semua berkas `.ts` (`tsconfig` `include: **/*.ts`), sementara `tests/` dikecualikan dari konteks Docker | Konfigurasi Playwright, Vitest, dan ESLint ikut dikecualikan di `.dockerignore` (`f957e1e`); run berikutnya hijau |
| 2 | `next build` tanpa `DATABASE_URL` gagal: `src/lib/db.ts` melempar "DATABASE_URL belum diatur" saat Next mengumpulkan konfigurasi rute | URL tiruan hanya untuk perintah build (§2), bukan rahasia dan tidak tersimpan di image akhir |
| 3 | Dengan `output: "standalone"` selalu aktif, `next start` (dipakai E2E dan `npm run start`) mencetak peringatan bahwa ia tidak bekerja dengan konfigurasi itu | Standalone dibuat bersyarat `TERA_STANDALONE=1`, hanya di `Dockerfile` (`d9ba705`). E2E 16/16 lulus tanpa peringatan |
| 4 | Build standalone menyalin `.env` ke `.next/standalone` | `.dockerignore` mengecualikan `.env*`, dan job CI memastikan `/app/.env` tidak ada di setiap run |
| 5 | Port 3100 (E2E) sedang dipakai aplikasi lain di laptop, sehingga `npm run e2e` gagal `EADDRINUSE` | Variabel opsional `TERA_PORT_E2E` (bawaan tetap 3100). Proses lain itu tidak dihentikan |
| 6 | Versi pertama `ci.yml` memuat kata sandi tetap untuk service container PostgreSQL | Diganti `POSTGRES_HOST_AUTH_METHOD: trust` (`fe4fce6`); tidak ada lagi kata sandi di berkas repositori. Nilai lama masih ada di riwayat git (`aab36ba`), tetapi hanya berlaku untuk container yang sudah dibuang bersama runner-nya dan tidak dipakai di tempat lain |
| 7 | Job Dependabot untuk `github-actions` gagal sebelum modul ini: `/.github/workflows/<anything>.yml not found` | Terselesaikan dengan adanya `ci.yml`. Action dipakai pada tag mayor terbaru saat ditulis (`checkout@v7`, `setup-node@v7`, `upload-artifact@v7`), dan Dependabot akan mengusulkan pembaruannya |
| 8 | Setelah basis data dihentikan, probe HEALTHCHECK mencatat kode keluar `-1` (habis waktu 3 detik), bukan 1. `/api/health` menggantung saat host basis data hilang dari jaringan; curl pertama tetap mendapat 503 hanya karena dijalankan tepat setelah `stop` | Kueri diadu dengan batas tunggu 2 detik (`bcd0002`). Uji integrasi baru dengan kueri yang tidak pernah selesai: merah sebelum perbaikan (habis waktu 20 detik), hijau sesudahnya (`health-batas-waktu-*.txt`). Run berikutnya mencatat kode keluar 1 |
| 9 | Uji asap autentikasi versi pertama mengubah karakter pertama **token**. Jawaban `null` bisa saja berasal dari token yang tidak ditemukan, sehingga uji itu tidak membuktikan tanda tangan diperiksa maupun rahasia dibaca saat runtime (ditemukan saat peninjauan) | Diganti dua uji yang membedakan: token utuh dengan tanda tangan diubah, dan rotasi `BETTER_AUTH_SECRET` dengan cookie yang sama (`8252ab8`) |

## 7. Catatan Pemanfaatan AI

| Alat | Perintah utama | Bagian yang digunakan | Cara memverifikasi |
|---|---|---|---|
| Claude Code (Claude Opus 5.5) | Permintaan pengguna (asli, bahasa Inggris): "Write it for all modul please, and draft the tugas pendahuluan" | `Dockerfile`, `.dockerignore`, layanan `migrate` dan `app` di `docker-compose.yml`, `.github/workflows/ci.yml`, `output: "standalone"` bersyarat di `next.config.ts`, `TERA_PORT_E2E`, branch `lab/ci-merah`, dan teks dokumen ini | Semua klaim diperiksa pada keluaran nyata: run CI di GitHub Actions (tautan di §4), build lokal tanpa `.env`, isi `.next/standalone`, `prisma migrate status`/`deploy` lokal. Perintah uji asap dijalankan dulu terhadap build lokal sebelum dipindah ke CI. Peninjauan oleh model kedua menemukan uji cookie versi pertama tidak membedakan (kendala 9). Batas tunggu `/api/health` diuji merah lalu hijau. Perilaku standalone dicek di dokumentasi Next.js 16.5 di `node_modules/next/dist/docs`. Typecheck dan lint bersih, E2E 16/16 |
