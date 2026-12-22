// Data sintetis untuk pengukuran performa (Modul 14). Dijalankan SETELAH `prisma db seed` pada basis data
// yang namanya berakhiran _perf, tidak pernah pada basis data pengembangan atau uji:
//
//   DATABASE_URL=<url .../tera_perf> npx tsx --conditions=react-server scripts/seed-performa.ts
//
// Sertifikat diterbitkan lewat layanan yang sama dengan aplikasi (tanda tangan Ed25519, email terenkripsi),
// jadi ukuran baris dan indeks sama dengan data sungguhan. Jumlahnya tetap agar pengukuran dapat diulang.
import "dotenv/config";
import type { Aktor } from "@/lib/dal";
import { db } from "@/lib/db";
import type { KategoriKegiatan, PeranSertifikat } from "@/lib/domain";
import { buatKegiatan } from "@/lib/layanan/kegiatan";
import { terbitkanSertifikat } from "@/lib/layanan/sertifikat";

const KEGIATAN_ANDI = 40;
const PENERBIT_LAIN = 8;
const KEGIATAN_PER_PENERBIT_LAIN = 20;
const SERTIFIKAT_PER_KEGIATAN = 50;
/** Setiap kegiatan Andi menerbitkan satu sertifikat untuk Citra, agar dasbor penerima juga berisi. */
const EMAIL_CITRA = "citra@tera.test";

const KATEGORI: KategoriKegiatan[] = ["SEMINAR", "LOMBA", "PELATIHAN", "KEPANITIAAN", "LAINNYA"];
const PERAN: PeranSertifikat[] = ["PESERTA", "PESERTA", "PESERTA", "PANITIA", "PEMBICARA"];

function pastikanBasisDataPerforma(): void {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diatur");
  const nama = new URL(url).pathname.replace(/^\//, "");
  if (!nama.endsWith("_perf")) {
    throw new Error(`seed-performa menolak berjalan: basis data "${nama}" tidak berakhiran _perf`);
  }
}

async function aktor(email: string): Promise<Aktor> {
  const u = await db.user.findUniqueOrThrow({ where: { email } });
  return { id: u.id, nama: u.name, email: u.email, emailTerverifikasi: true, peran: "PENERBIT" };
}

async function penerbitSintetis(i: number): Promise<Aktor> {
  const email = `penerbit-${String(i).padStart(2, "0")}@tera.test`;
  const u = await db.user.upsert({
    where: { email },
    update: {},
    create: { id: crypto.randomUUID(), name: `Penerbit Uji ${i}`, email, role: "PENERBIT", emailVerified: true },
  });
  return { id: u.id, nama: u.name, email: u.email, emailTerverifikasi: true, peran: "PENERBIT" };
}

async function isiPenerbit(penerbit: Aktor, jumlahKegiatan: number, label: string, untukCitra: boolean) {
  const sudah = await db.kegiatan.count({ where: { penerbitId: penerbit.id, nama: { startsWith: "Kegiatan Uji " } } });
  for (let k = sudah; k < jumlahKegiatan; k++) {
    const bulan = String((k % 12) + 1).padStart(2, "0");
    const hari = String((k % 27) + 1).padStart(2, "0");
    const kegiatan = await buatKegiatan(penerbit.id, {
      nama: `Kegiatan Uji ${label}-${k + 1}`,
      kategori: KATEGORI[k % KATEGORI.length],
      lokasi: `Ruang ${100 + (k % 30)}`,
      tanggalMulai: `2026-${bulan}-${hari}`,
    });
    for (let s = 0; s < SERTIFIKAT_PER_KEGIATAN; s++) {
      const keCitra = untukCitra && s === 0;
      const nomor = `${label}-${k + 1}-${s + 1}`;
      await terbitkanSertifikat(
        penerbit,
        kegiatan.id,
        {
          namaPenerima: keCitra ? "Citra Dewi" : `Peserta Uji ${nomor}`,
          emailPenerima: keCitra ? EMAIL_CITRA : `peserta-${nomor.toLowerCase()}@tera.test`,
          peran: PERAN[s % PERAN.length],
        },
        { beritahu: false },
      );
    }
    console.log(`${label}: kegiatan ${k + 1}/${jumlahKegiatan}`);
  }
}

async function main() {
  pastikanBasisDataPerforma();
  await isiPenerbit(await aktor("andi.penerbit@tera.test"), KEGIATAN_ANDI, "A", true);
  for (let i = 1; i <= PENERBIT_LAIN; i++) {
    await isiPenerbit(await penerbitSintetis(i), KEGIATAN_PER_PENERBIT_LAIN, `P${i}`, false);
  }
  const [pengguna, kegiatan, sertifikat, kunci] = await Promise.all([
    db.user.count(),
    db.kegiatan.count(),
    db.sertifikat.count(),
    db.kunciTanda.count(),
  ]);
  console.log(`Data performa: ${pengguna} pengguna, ${kegiatan} kegiatan, ${sertifikat} sertifikat, ${kunci} kunci.`);
}

main()
  .catch((galat) => {
    console.error(galat);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
