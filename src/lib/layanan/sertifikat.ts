import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type { Aktor } from "@/lib/dal";
import type { KategoriKegiatan } from "@/lib/domain";
import { buatKodeSertifikat } from "@/lib/kripto/acak";
import { sha256Hex } from "@/lib/kripto/hash";
import { tandatangani } from "@/lib/kripto/tanda";
import { susunBerkas, susunPayload } from "@/lib/sertifikat/payload";
import { catat } from "@/lib/log";
import { pengirimSurel } from "@/lib/surel";
import { surelSertifikatTerbit } from "@/lib/surel/templat";
import type { SertifikatBuat } from "@/lib/validasi/sertifikat";
import { GalatLayanan, pastikanId, tidakDitemukan } from "./galat";
import { hilangJadiTidakDitemukan, kodeGalatPrisma } from "./galat-prisma";
import { argumenHalaman, type Halaman, kursorTidakDikenal, potongHalaman } from "./halaman";
import { keIsoTanggal } from "./kegiatan";
import { kunciAktifUntukTanda } from "./kunci";
import { dekripsiEmail, enkripsiEmail, indeksEmail } from "./rahasia";

const ringkas = {
  id: true,
  kode: true,
  namaPenerima: true,
  peran: true,
  status: true,
  alasanCabut: true,
  dicabutPada: true,
  diterbitkanPada: true,
  sidikJari: true,
  kunciId: true,
  notifikasiStatus: true,
  notifikasiPada: true,
  notifikasiGalat: true,
  kegiatan: {
    select: { id: true, nama: true, kategori: true, tanggalMulai: true, penerbit: { select: { name: true } } },
  },
} as const;

/**
 * Siapa boleh melihat sertifikat: penerbit kegiatannya, atau penerima dengan email terverifikasi.
 * Untuk penerbit, kolom salinan penerbitId (dipakai indeks daftar terbaru) DAN kegiatan.penerbitId sama-sama
 * disyaratkan: bila salinan itu suatu saat keliru, baris tersembunyi, bukan bocor ke penerbit lain.
 */
function filterAkses(aktor: Aktor): Prisma.SertifikatWhereInput {
  if (aktor.peran === "PENERBIT") return { penerbitId: aktor.id, kegiatan: { penerbitId: aktor.id } };
  if (!aktor.emailTerverifikasi) return { id: { in: [] } };
  return { emailIndeks: indeksEmail(aktor.email) };
}

export function bolehAkses(
  aktor: Aktor,
  sertifikat: { penerbitId: string; emailIndeks: string },
): boolean {
  if (aktor.peran === "PENERBIT") return sertifikat.penerbitId === aktor.id;
  return aktor.emailTerverifikasi && sertifikat.emailIndeks === indeksEmail(aktor.email);
}

function filterDaftar(aktor: Aktor, kegiatanId?: string, cari?: string): Prisma.SertifikatWhereInput {
  return {
    AND: [
      filterAkses(aktor),
      kegiatanId ? { kegiatanId: pastikanId(kegiatanId, "Kegiatan") } : {},
      // Kata kunci dikirim Prisma sebagai parameter terikat, tidak pernah disambung ke teks SQL
      // (OWASP A05; bukti di tests/integrasi/sertifikat-cari.test.ts dan docs/praktikum/modul-11.md).
      cari ? { namaPenerima: { contains: cari, mode: "insensitive" } } : {},
    ],
  };
}

export async function daftarSertifikat(aktor: Aktor, kegiatanId?: string, cari?: string) {
  return db.sertifikat.findMany({
    where: filterDaftar(aktor, kegiatanId, cari),
    orderBy: { diterbitkanPada: "desc" },
    select: ringkas,
  });
}

// id sebagai pemecah seri: kursor butuh urutan total, sedangkan waktu terbit dapat sama sampai milidetik.
const URUTAN_HALAMAN: Prisma.SertifikatOrderByWithRelationInput[] = [{ diterbitkanPada: "desc" }, { id: "desc" }];

/** Satu halaman daftar sertifikat untuk API. Kursor harus berasal dari himpunan yang sama (akses, kegiatan, cari). */
export async function halamanSertifikat(
  aktor: Aktor,
  halaman: Halaman,
  saringan: { kegiatanId?: string; cari?: string } = {},
) {
  const where = filterDaftar(aktor, saringan.kegiatanId, saringan.cari);
  if (halaman.setelah && (await db.sertifikat.count({ where: { AND: [where, { id: halaman.setelah }] } })) === 0) {
    throw kursorTidakDikenal();
  }
  const baris = await db.sertifikat.findMany({
    where,
    orderBy: URUTAN_HALAMAN,
    select: ringkas,
    ...argumenHalaman(halaman),
  });
  return potongHalaman(baris, halaman.batas);
}

/**
 * Sertifikat terbaru untuk dasbor. LIMIT dikerjakan basis data: dasbor penerbit sebelumnya mengambil semua
 * sertifikat (2.005 baris pada data uji Modul 14) lalu memotongnya menjadi 10 di halaman.
 */
export async function sertifikatTerbaru(aktor: Aktor, jumlah: number) {
  return db.sertifikat.findMany({
    where: filterAkses(aktor),
    orderBy: { diterbitkanPada: "desc" },
    take: jumlah,
    select: ringkas,
  });
}

export async function ambilSertifikat(aktor: Aktor, id: string) {
  const sertifikat = await db.sertifikat.findFirst({
    where: { AND: [{ id: pastikanId(id, "Sertifikat") }, filterAkses(aktor)] },
    select: { ...ringkas, payload: true, tandaTangan: true, emailTerenkripsi: true },
  });
  if (!sertifikat) throw tidakDitemukan("Sertifikat");
  const { emailTerenkripsi, ...lain } = sertifikat;
  return { ...lain, emailPenerima: dekripsiEmail(sertifikat.id, emailTerenkripsi) };
}

async function sertifikatMilikPenerbit(penerbitId: string, id: string) {
  const sertifikat = await db.sertifikat.findFirst({
    where: { id: pastikanId(id, "Sertifikat"), kegiatan: { penerbitId } },
    include: { kegiatan: true },
  });
  if (!sertifikat) throw tidakDitemukan("Sertifikat");
  return sertifikat;
}

function tandatanganiIsi(masukan: {
  kode: string;
  kunci: { id: string; kunciPrivat: Parameters<typeof tandatangani>[0] };
  diterbitkanPada: Date;
  namaPenerima: string;
  peran: SertifikatBuat["peran"];
  kegiatan: { id: string; nama: string; kategori: KategoriKegiatan; tanggalMulai: Date };
  penerbit: { id: string; nama: string };
}) {
  const payload = susunPayload({
    kode: masukan.kode,
    kid: masukan.kunci.id,
    diterbitkan: masukan.diterbitkanPada.toISOString(),
    peran: masukan.peran,
    penerima: { nama: masukan.namaPenerima },
    kegiatan: {
      id: masukan.kegiatan.id,
      nama: masukan.kegiatan.nama,
      kategori: masukan.kegiatan.kategori,
      tanggal: keIsoTanggal(masukan.kegiatan.tanggalMulai),
    },
    penerbit: masukan.penerbit,
  });
  return {
    payload,
    tandaTangan: tandatangani(masukan.kunci.kunciPrivat, payload),
    sidikJari: sha256Hex(payload),
    kunciId: masukan.kunci.id,
  };
}

/** URL publik aplikasi untuk tautan di email. */
export function urlAplikasi(): string {
  return (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

/**
 * Mengirim email pemberitahuan ke penerima lewat layanan eksternal dan mencatat hasilnya.
 * Tidak pernah melempar karena kegagalan layanan: sertifikat sudah sah tanpa email.
 */
async function kirimNotifikasiInternal(masukan: {
  id: string;
  kode: string;
  email: string;
  namaPenerima: string;
  namaKegiatan: string;
  namaPenerbit: string;
}) {
  const basis = urlAplikasi();
  const hasil = await pengirimSurel().kirim(
    surelSertifikatTerbit({
      email: masukan.email,
      namaPenerima: masukan.namaPenerima,
      namaKegiatan: masukan.namaKegiatan,
      namaPenerbit: masukan.namaPenerbit,
      kode: masukan.kode,
      urlVerifikasi: `${basis}/verifikasi/${masukan.kode}`,
      urlDaftar: `${basis}/daftar`,
    }),
  );
  if (!hasil.ok) catat("surel_gagal", { jenis: "sertifikat-terbit", sertifikat: masukan.id, alasan: hasil.alasan });
  return db.sertifikat.update({
    where: { id: masukan.id },
    data: hasil.ok
      ? { notifikasiStatus: "TERKIRIM", notifikasiPada: new Date(), notifikasiGalat: null }
      : {
          notifikasiStatus: hasil.nonaktif ? "NONAKTIF" : "GAGAL",
          notifikasiPada: new Date(),
          notifikasiGalat: hasil.alasan.slice(0, 200),
        },
    select: ringkas,
  });
}

/** Kirim ulang email pemberitahuan (penerbit pemilik, sertifikat belum dicabut). */
export async function kirimUlangNotifikasi(penerbit: Aktor, id: string) {
  const s = await sertifikatMilikPenerbit(penerbit.id, id);
  if (s.status === "DICABUT") {
    throw new GalatLayanan("KONFLIK", "Sertifikat yang sudah dicabut tidak perlu diberitahukan lagi");
  }
  return kirimNotifikasiInternal({
    id: s.id,
    kode: s.kode,
    email: dekripsiEmail(s.id, s.emailTerenkripsi),
    namaPenerima: s.namaPenerima,
    namaKegiatan: s.kegiatan.nama,
    namaPenerbit: penerbit.nama,
  });
}

const PERCOBAAN_KODE = 3;

export async function terbitkanSertifikat(
  penerbit: Aktor,
  kegiatanId: string,
  data: SertifikatBuat,
  opsi: { beritahu?: boolean } = {},
) {
  const baru = await buatSertifikatBertanda(penerbit, kegiatanId, data);
  if (opsi.beritahu === false) return baru;
  return kirimNotifikasiInternal({
    id: baru.id,
    kode: baru.kode,
    email: data.emailPenerima,
    namaPenerima: baru.namaPenerima,
    namaKegiatan: baru.kegiatan.nama,
    namaPenerbit: penerbit.nama,
  });
}

async function buatSertifikatBertanda(penerbit: Aktor, kegiatanId: string, data: SertifikatBuat) {
  const kegiatan = await db.kegiatan.findFirst({
    where: { id: pastikanId(kegiatanId, "Kegiatan"), penerbitId: penerbit.id },
  });
  if (!kegiatan) throw tidakDitemukan("Kegiatan");
  const kunci = await kunciAktifUntukTanda(penerbit.id);

  for (let percobaan = 1; ; percobaan++) {
    const id = randomUUID();
    const kode = buatKodeSertifikat();
    // Presisi milidetik: sama dengan presisi kolom timestamp(3) sehingga nilai di payload
    // dan di basis data identik saat dicocokkan ulang ketika verifikasi.
    const diterbitkanPada = new Date();
    const tanda = tandatanganiIsi({
      kode,
      kunci,
      diterbitkanPada,
      namaPenerima: data.namaPenerima,
      peran: data.peran,
      kegiatan,
      penerbit: { id: penerbit.id, nama: penerbit.nama },
    });
    try {
      return await db.sertifikat.create({
        data: {
          id,
          kode,
          kegiatanId: kegiatan.id,
          penerbitId: kegiatan.penerbitId,
          namaPenerima: data.namaPenerima,
          peran: data.peran,
          emailTerenkripsi: enkripsiEmail(id, data.emailPenerima),
          emailIndeks: indeksEmail(data.emailPenerima),
          diterbitkanPada,
          ...tanda,
        },
        select: ringkas,
      });
    } catch (galat) {
      const kodeGalat = kodeGalatPrisma(galat);
      // Kegiatan dihapus (tab lain) setelah pemeriksaan di atas: foreign key kegiatanId menolak INSERT. Kunci dan
      // pengguna tidak pernah dihapus, jadi P2003 di sini berarti kegiatannya sudah tidak ada.
      if (kodeGalat === "P2003") throw tidakDitemukan("Kegiatan");
      // Tabrakan kode 80 bit praktis mustahil, tetapi bila terjadi cukup ulangi dengan kode baru.
      if (kodeGalat !== "P2002" || percobaan >= PERCOBAAN_KODE) throw galat;
    }
  }
}

/** Koreksi nama atau peran: payload disusun dan ditandatangani ulang dengan kunci aktif. */
export async function koreksiSertifikat(
  penerbit: Aktor,
  id: string,
  data: { namaPenerima?: string; peran?: SertifikatBuat["peran"] },
) {
  const lama = await sertifikatMilikPenerbit(penerbit.id, id);
  if (lama.status === "DICABUT") {
    throw new GalatLayanan("KONFLIK", "Sertifikat yang sudah dicabut tidak dapat dikoreksi");
  }
  const kunci = await kunciAktifUntukTanda(penerbit.id);
  const namaPenerima = data.namaPenerima ?? lama.namaPenerima;
  const peran = data.peran ?? lama.peran;
  const diterbitkanPada = new Date();
  const tanda = tandatanganiIsi({
    kode: lama.kode,
    kunci,
    diterbitkanPada,
    namaPenerima,
    peran,
    kegiatan: lama.kegiatan,
    penerbit: { id: penerbit.id, nama: penerbit.nama },
  });
  return db.sertifikat
    .update({ where: { id: lama.id }, data: { namaPenerima, peran, diterbitkanPada, ...tanda }, select: ringkas })
    .catch(hilangJadiTidakDitemukan("Sertifikat"));
}

export async function cabutSertifikat(penerbit: Aktor, id: string, alasan: string) {
  const lama = await sertifikatMilikPenerbit(penerbit.id, id);
  if (lama.status === "DICABUT") {
    throw new GalatLayanan("KONFLIK", "Sertifikat ini sudah dicabut");
  }
  const dicabut = await db.sertifikat
    .update({
      where: { id: lama.id },
      data: { status: "DICABUT", alasanCabut: alasan, dicabutPada: new Date() },
      select: ringkas,
    })
    .catch(hilangJadiTidakDitemukan("Sertifikat"));
  catat("sertifikat_dicabut", { pengguna: penerbit.id, sertifikat: lama.id });
  return dicabut;
}

/**
 * Menghapus permanen (mis. salah terbit). Setelah dihapus, kode sertifikat menjadi
 * TIDAK_DITEMUKAN dan berkasnya menjadi TIDAK_SAH. Untuk sertifikat yang pernah dibagikan,
 * pencabutan lebih tepat karena verifikator tetap mendapat alasannya.
 */
export async function hapusSertifikat(penerbit: Aktor, id: string): Promise<{ kegiatanId: string }> {
  const lama = await sertifikatMilikPenerbit(penerbit.id, id);
  await db.sertifikat.delete({ where: { id: lama.id } }).catch(hilangJadiTidakDitemukan("Sertifikat"));
  catat("sertifikat_dihapus", { pengguna: penerbit.id, sertifikat: lama.id, kode: lama.kode });
  return { kegiatanId: lama.kegiatanId };
}

/** Berkas .tera.json untuk diunduh; tidak memuat email penerima. */
export async function berkasSertifikat(aktor: Aktor, id: string) {
  const sertifikat = await ambilSertifikat(aktor, id);
  return { kode: sertifikat.kode, berkas: susunBerkas(sertifikat.payload, sertifikat.tandaTangan) };
}
