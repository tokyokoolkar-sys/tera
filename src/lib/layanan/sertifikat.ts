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
import type { SertifikatBuat } from "@/lib/validasi/sertifikat";
import { GalatLayanan, pastikanId, tidakDitemukan } from "./galat";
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
  kegiatan: {
    select: { id: true, nama: true, kategori: true, tanggalMulai: true, penerbit: { select: { name: true } } },
  },
} as const;

/** Siapa boleh melihat sertifikat: penerbit kegiatannya, atau penerima dengan email terverifikasi. */
function filterAkses(aktor: Aktor): Prisma.SertifikatWhereInput {
  if (aktor.peran === "PENERBIT") return { kegiatan: { penerbitId: aktor.id } };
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

export async function daftarSertifikat(aktor: Aktor, kegiatanId?: string) {
  return db.sertifikat.findMany({
    where: { AND: [filterAkses(aktor), kegiatanId ? { kegiatanId: pastikanId(kegiatanId, "Kegiatan") } : {}] },
    orderBy: { diterbitkanPada: "desc" },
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

const PERCOBAAN_KODE = 3;

export async function terbitkanSertifikat(penerbit: Aktor, kegiatanId: string, data: SertifikatBuat) {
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
      // Tabrakan kode 80 bit praktis mustahil, tetapi bila terjadi cukup ulangi dengan kode baru.
      const tabrakan = galat instanceof Prisma.PrismaClientKnownRequestError && galat.code === "P2002";
      if (!tabrakan || percobaan >= PERCOBAAN_KODE) throw galat;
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
  return db.sertifikat.update({
    where: { id: lama.id },
    data: { namaPenerima, peran, diterbitkanPada, ...tanda },
    select: ringkas,
  });
}

export async function cabutSertifikat(penerbit: Aktor, id: string, alasan: string) {
  const lama = await sertifikatMilikPenerbit(penerbit.id, id);
  if (lama.status === "DICABUT") {
    throw new GalatLayanan("KONFLIK", "Sertifikat ini sudah dicabut");
  }
  return db.sertifikat.update({
    where: { id: lama.id },
    data: { status: "DICABUT", alasanCabut: alasan, dicabutPada: new Date() },
    select: ringkas,
  });
}

/**
 * Menghapus permanen (mis. salah terbit). Setelah dihapus, kode sertifikat menjadi
 * TIDAK_DITEMUKAN dan berkasnya menjadi TIDAK_SAH. Untuk sertifikat yang pernah dibagikan,
 * pencabutan lebih tepat karena verifikator tetap mendapat alasannya.
 */
export async function hapusSertifikat(penerbit: Aktor, id: string): Promise<{ kegiatanId: string }> {
  const lama = await sertifikatMilikPenerbit(penerbit.id, id);
  await db.sertifikat.delete({ where: { id: lama.id } });
  return { kegiatanId: lama.kegiatanId };
}

/** Berkas .tera.json untuk diunduh; tidak memuat email penerima. */
export async function berkasSertifikat(aktor: Aktor, id: string) {
  const sertifikat = await ambilSertifikat(aktor, id);
  return { kode: sertifikat.kode, berkas: susunBerkas(sertifikat.payload, sertifikat.tandaTangan) };
}
