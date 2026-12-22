import "server-only";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import type { KegiatanBuat, KegiatanUbah } from "@/lib/validasi/kegiatan";
import { GalatLayanan, pastikanId, tidakDitemukan } from "./galat";

// Setiap kueri menyertakan penerbitId milik aktor. Kegiatan milik penerbit lain tidak dapat
// dibedakan dari kegiatan yang tidak ada (keduanya TIDAK_DITEMUKAN → 404).

function keTanggal(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

export function keIsoTanggal(tanggal: Date): string {
  return tanggal.toISOString().slice(0, 10);
}

const ringkas = {
  id: true,
  nama: true,
  deskripsi: true,
  kategori: true,
  lokasi: true,
  tanggalMulai: true,
  tanggalSelesai: true,
  dibuatPada: true,
  diperbaruiPada: true,
  _count: { select: { sertifikat: true } },
} as const;

export async function daftarKegiatan(penerbitId: string) {
  return db.kegiatan.findMany({ where: { penerbitId }, orderBy: { tanggalMulai: "desc" }, select: ringkas });
}

export async function ambilKegiatan(penerbitId: string, id: string) {
  const kegiatan = await db.kegiatan.findFirst({
    where: { id: pastikanId(id, "Kegiatan"), penerbitId },
    select: ringkas,
  });
  if (!kegiatan) throw tidakDitemukan("Kegiatan");
  return kegiatan;
}

export async function buatKegiatan(penerbitId: string, data: KegiatanBuat) {
  return db.kegiatan.create({
    data: {
      penerbitId,
      nama: data.nama,
      deskripsi: data.deskripsi ?? null,
      kategori: data.kategori,
      lokasi: data.lokasi,
      tanggalMulai: keTanggal(data.tanggalMulai),
      tanggalSelesai: data.tanggalSelesai ? keTanggal(data.tanggalSelesai) : null,
    },
    select: ringkas,
  });
}

/**
 * Mengubah kegiatan. Mode "sebagian" (PATCH): field yang tidak dikirim tetap.
 * Mode "penuh" (formulir edit): field opsional yang kosong berarti dihapus.
 */
export async function ubahKegiatan(
  penerbitId: string,
  id: string,
  data: KegiatanUbah,
  mode: "sebagian" | "penuh" = "sebagian",
) {
  const lama = await ambilKegiatan(penerbitId, id);
  const kosongkan = mode === "penuh" ? null : undefined;
  const mulai = data.tanggalMulai ?? keIsoTanggal(lama.tanggalMulai);
  const selesai =
    mode === "penuh"
      ? data.tanggalSelesai
      : (data.tanggalSelesai ?? (lama.tanggalSelesai ? keIsoTanggal(lama.tanggalSelesai) : undefined));
  if (selesai && selesai < mulai) {
    throw new GalatLayanan("VALIDASI", "Tanggal selesai tidak boleh sebelum tanggal mulai", {
      tanggalSelesai: "Tanggal selesai tidak boleh sebelum tanggal mulai",
    });
  }
  // Sertifikat yang sudah terbit menyimpan nama dan tanggal kegiatan di dalam payload bertanda
  // tangan; perubahan di sini hanya berlaku untuk sertifikat yang terbit setelahnya.
  return db.kegiatan.update({
    where: { id: lama.id },
    data: {
      nama: data.nama,
      deskripsi: data.deskripsi ?? kosongkan,
      kategori: data.kategori,
      lokasi: data.lokasi,
      tanggalMulai: data.tanggalMulai ? keTanggal(data.tanggalMulai) : undefined,
      tanggalSelesai: data.tanggalSelesai ? keTanggal(data.tanggalSelesai) : kosongkan,
    },
    select: ringkas,
  });
}

function masihPunyaSertifikat(jumlah: number): GalatLayanan {
  return new GalatLayanan(
    "KONFLIK",
    `Kegiatan masih memiliki ${jumlah} sertifikat. Hapus atau pindahkan sertifikatnya terlebih dahulu.`,
  );
}

/**
 * Kegiatan bersertifikat ditolak, tidak dihapus berantai. Hitungan di awal memberi pesan yang jelas pada
 * kasus biasa, tetapi bukan penjaga: sertifikat dapat terbit dari permintaan lain setelah hitungan dan
 * sebelum DELETE. Penjaganya adalah batasan FK `onDelete: Restrict` di basis data; pelanggarannya (P2003)
 * diterjemahkan ke KONFLIK yang sama. Galat basis data lain tetap dilempar.
 */
export async function hapusKegiatan(penerbitId: string, id: string): Promise<void> {
  const kegiatan = await ambilKegiatan(penerbitId, id);
  if (kegiatan._count.sertifikat > 0) throw masihPunyaSertifikat(kegiatan._count.sertifikat);
  try {
    await db.kegiatan.delete({ where: { id: kegiatan.id } });
  } catch (galat) {
    if (galat instanceof Prisma.PrismaClientKnownRequestError && galat.code === "P2003") {
      throw masihPunyaSertifikat(await db.sertifikat.count({ where: { kegiatanId: kegiatan.id } }));
    }
    throw galat;
  }
}

export async function ringkasanPenerbit(penerbitId: string) {
  const [kegiatan, terbit, dicabut, kunciAktif] = await Promise.all([
    db.kegiatan.count({ where: { penerbitId } }),
    db.sertifikat.count({ where: { status: "TERBIT", kegiatan: { penerbitId } } }),
    db.sertifikat.count({ where: { status: "DICABUT", kegiatan: { penerbitId } } }),
    db.kunciTanda.findFirst({ where: { pemilikId: penerbitId, status: "AKTIF" }, select: { id: true } }),
  ]);
  return { kegiatan, terbit, dicabut, kunciAktif: kunciAktif?.id ?? null };
}
