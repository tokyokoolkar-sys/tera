// Seed data sintetis (TP Modul 12 §5). Jalankan: npm run db:seed
//
// - Semua nama dan email fiktif, domain tera.test (RFC 6761: .test tidak pernah dipakai publik).
// - Kata sandi dibaca dari SEED_PASSWORD; tidak pernah ditulis di repositori.
// - Kunci Ed25519 dibangkitkan saat seed berjalan dan disimpan terbungkus (lihat layanan/kunci).
// - Aman dijalankan berulang: akun di-upsert, kegiatan dicari berdasarkan nama, dan sertifikat
//   hanya diterbitkan bila kegiatannya masih kosong.
//
// Seed memakai fungsi layanan yang sama dengan aplikasi sehingga data seed melewati jalur
// enkripsi dan tanda tangan yang sama dengan data sungguhan.

import "dotenv/config";
import { hashPassword } from "better-auth/crypto";
import type { Aktor } from "@/lib/dal";
import { db } from "@/lib/db";
import type { KategoriKegiatan, PeranSertifikat } from "@/lib/domain";
import { buatKegiatan } from "@/lib/layanan/kegiatan";
import { rotasiKunci } from "@/lib/layanan/kunci";
import { cabutSertifikat, terbitkanSertifikat } from "@/lib/layanan/sertifikat";

interface AkunSeed {
  nama: string;
  email: string;
  peran: "PENERBIT" | "PENERIMA";
}

const AKUN = {
  andi: { nama: "Andi Pratama", email: "andi.penerbit@tera.test", peran: "PENERBIT" },
  bunga: { nama: "Bunga Lestari", email: "bunga.penerbit@tera.test", peran: "PENERBIT" },
  citra: { nama: "Citra Dewi", email: "citra@tera.test", peran: "PENERIMA" },
  dedi: { nama: "Dedi Kurniawan", email: "dedi@tera.test", peran: "PENERIMA" },
} satisfies Record<string, AkunSeed>;

function kataSandiSeed(): string {
  const nilai = process.env.SEED_PASSWORD;
  if (!nilai || nilai.length < 10) {
    throw new Error("SEED_PASSWORD belum diatur atau kurang dari 10 karakter (lihat .env.example)");
  }
  return nilai;
}

async function upsertAkun(akun: AkunSeed, hashSandi: string): Promise<Aktor> {
  const user = await db.user.upsert({
    where: { email: akun.email },
    update: { name: akun.nama, role: akun.peran, emailVerified: true },
    create: { id: crypto.randomUUID(), name: akun.nama, email: akun.email, role: akun.peran, emailVerified: true },
  });
  // Format akun kredensial Better Auth: providerId "credential", accountId = id pengguna.
  const akunKredensial = await db.account.findFirst({ where: { userId: user.id, providerId: "credential" } });
  if (akunKredensial) {
    await db.account.update({ where: { id: akunKredensial.id }, data: { password: hashSandi } });
  } else {
    await db.account.create({
      data: { id: crypto.randomUUID(), userId: user.id, accountId: user.id, providerId: "credential", password: hashSandi },
    });
  }
  return { id: user.id, nama: user.name, email: user.email, emailTerverifikasi: true, peran: akun.peran };
}

interface KegiatanSeed {
  nama: string;
  kategori: KategoriKegiatan;
  lokasi: string;
  tanggalMulai: string;
  tanggalSelesai?: string;
  deskripsi?: string;
}

async function pastikanKegiatan(penerbit: Aktor, data: KegiatanSeed) {
  const ada = await db.kegiatan.findFirst({
    where: { penerbitId: penerbit.id, nama: data.nama },
    include: { _count: { select: { sertifikat: true } } },
  });
  if (ada) return { id: ada.id, kosong: ada._count.sertifikat === 0 };
  const baru = await buatKegiatan(penerbit.id, data);
  return { id: baru.id, kosong: true };
}

type Penerima = { nama: string; email: string; peran: PeranSertifikat };

async function terbitkanSemua(penerbit: Aktor, kegiatanId: string, daftar: Penerima[]) {
  const hasil = [];
  for (const p of daftar) {
    // Seed tidak mengirim email (kuota layanan sandbox terbatas); status notifikasi tetap BELUM.
    hasil.push(
      await terbitkanSertifikat(
        penerbit,
        kegiatanId,
        { namaPenerima: p.nama, emailPenerima: p.email, peran: p.peran },
        { beritahu: false },
      ),
    );
  }
  return hasil;
}

async function main() {
  const hashSandi = await hashPassword(kataSandiSeed());
  const andi = await upsertAkun(AKUN.andi, hashSandi);
  const bunga = await upsertAkun(AKUN.bunga, hashSandi);
  await upsertAkun(AKUN.citra, hashSandi);
  await upsertAkun(AKUN.dedi, hashSandi);

  // Andi, kegiatan 1: diterbitkan dengan kunci pertama, yang kemudian dirotasi menjadi NONAKTIF.
  const seminar = await pastikanKegiatan(andi, {
    nama: "Seminar Keamanan Siber 2026",
    kategori: "SEMINAR",
    lokasi: "Auditorium Kampus",
    tanggalMulai: "2026-10-14",
    deskripsi: "Seminar sehari tentang praktik keamanan aplikasi web untuk mahasiswa.",
  });
  if (seminar.kosong) {
    await terbitkanSemua(andi, seminar.id, [
      { nama: AKUN.citra.nama, email: AKUN.citra.email, peran: "PESERTA" },
      { nama: "Eko Saputra", email: "eko@tera.test", peran: "PEMBICARA" },
      { nama: "Fajar Nugroho", email: "fajar@tera.test", peran: "PANITIA" },
    ]);
  }
  const jumlahKunciAndi = await db.kunciTanda.count({ where: { pemilikId: andi.id } });
  if (jumlahKunciAndi === 1) await rotasiKunci(andi.id);

  // Andi, kegiatan 2: diterbitkan dengan kunci kedua; satu sertifikat dicabut.
  const lomba = await pastikanKegiatan(andi, {
    nama: "Lomba CTF Kampus",
    kategori: "LOMBA",
    lokasi: "Laboratorium Komputer 3",
    tanggalMulai: "2026-11-21",
    tanggalSelesai: "2026-11-22",
  });
  if (lomba.kosong) {
    await terbitkanSemua(andi, lomba.id, [{ nama: AKUN.citra.nama, email: AKUN.citra.email, peran: "PEMENANG" }]);
    const [dedi] = await terbitkanSemua(andi, lomba.id, [
      { nama: AKUN.dedi.nama, email: AKUN.dedi.email, peran: "PESERTA" },
    ]);
    await cabutSertifikat(andi, dedi.id, "Diterbitkan untuk tim yang didiskualifikasi");
  }

  // Bunga: satu kegiatan, satu kunci aktif.
  const pelatihan = await pastikanKegiatan(bunga, {
    nama: "Pelatihan Next.js Dasar",
    kategori: "PELATIHAN",
    lokasi: "Daring",
    tanggalMulai: "2026-12-05",
  });
  if (pelatihan.kosong) {
    await terbitkanSemua(bunga, pelatihan.id, [
      { nama: AKUN.dedi.nama, email: AKUN.dedi.email, peran: "PESERTA" },
      { nama: "Gita Maharani", email: "gita@tera.test", peran: "PESERTA" },
    ]);
  }

  const [pengguna, kegiatan, sertifikat, kunci] = await Promise.all([
    db.user.count(),
    db.kegiatan.count(),
    db.sertifikat.count(),
    db.kunciTanda.count(),
  ]);
  console.log(`Seed selesai: ${pengguna} pengguna, ${kegiatan} kegiatan, ${sertifikat} sertifikat, ${kunci} kunci.`);
}

main()
  .catch((galat) => {
    console.error(galat);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
