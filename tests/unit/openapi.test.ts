// Keterlacakan dokumentasi API: setiap Route Handler di src/app/api terdokumentasi di
// docs/api/openapi.yaml, dan setiap operasi yang didokumentasikan benar-benar ada di kode.
// Pembacaan YAML sengaja sederhana (berbasis indentasi) agar tidak menambah dependensi;
// keabsahan skema OpenAPI 3.1 diperiksa terpisah dengan openapi-spec-validator (lihat README).

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const AKAR_API = path.resolve("src/app/api");
const METODE = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

function berkasRute(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return berkasRute(p);
    return e.name === "route.ts" ? [p] : [];
  });
}

/** Operasi dari kode: "GET /api/v1/kegiatan/{id}". Autentikasi Better Auth dikecualikan. */
function operasiKode(): string[] {
  return berkasRute(AKAR_API)
    .filter((f) => !f.includes(`${path.sep}auth${path.sep}`))
    .flatMap((f) => {
      const jalur =
        "/api/" +
        path
          .relative(AKAR_API, path.dirname(f))
          .split(path.sep)
          .map((s) => s.replace(/^\[(.+)\]$/, "{$1}"))
          .join("/");
      const isi = readFileSync(f, "utf8");
      return METODE.filter((m) => new RegExp(`export (const|async function|function) ${m}\\b`).test(isi)).map(
        (m) => `${m} ${jalur}`,
      );
    })
    .sort();
}

/** Operasi dari OpenAPI: kunci jalur di indentasi 2, kunci metode di indentasi 4. */
function operasiDokumen(): string[] {
  const hasil: string[] = [];
  let jalur: string | null = null;
  for (const baris of readFileSync("docs/api/openapi.yaml", "utf8").split(/\r?\n/)) {
    if (/^\S/.test(baris)) jalur = null;
    const j = baris.match(/^ {2}(\/api\/\S+):\s*$/);
    if (j) {
      jalur = j[1];
      continue;
    }
    const m = baris.match(/^ {4}(get|post|put|patch|delete):\s*$/);
    if (jalur && m) hasil.push(`${m[1].toUpperCase()} ${jalur}`);
  }
  return hasil.sort();
}

describe("keterlacakan OpenAPI ↔ Route Handler", () => {
  it("membaca kedua sumber (bukan daftar kosong)", () => {
    expect(operasiKode().length).toBeGreaterThanOrEqual(20);
    expect(operasiDokumen().length).toBeGreaterThanOrEqual(20);
  });

  it("setiap operasi di kode terdokumentasi di docs/api/openapi.yaml", () => {
    const dokumen = new Set(operasiDokumen());
    expect(operasiKode().filter((o) => !dokumen.has(o))).toEqual([]);
  });

  it("setiap operasi di docs/api/openapi.yaml ada di kode", () => {
    const kode = new Set(operasiKode());
    expect(operasiDokumen().filter((o) => !kode.has(o))).toEqual([]);
  });

  it("setiap jenis masalah yang dipakai kode punya bagian di docs/api/masalah.md", () => {
    const kode = readFileSync("src/lib/api/masalah.ts", "utf8");
    const jenis = [...kode.matchAll(/^\s+"?([a-z-]+)"?: \{ status: \d{3}/gm)].map((m) => m[1]);
    const dokumen = readFileSync("docs/api/masalah.md", "utf8");
    expect(jenis.length).toBe(12);
    expect(jenis.filter((j) => !dokumen.includes(`\n## ${j}\n`))).toEqual([]);
  });
});
