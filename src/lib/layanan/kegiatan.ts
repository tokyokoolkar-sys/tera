import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type { StatusSertifikat } from "@/lib/domain";
import type { KegiatanBuat, KegiatanUbah } from "@/lib/validasi/kegiatan";
import { GalatLayanan, pastikanId, tidakDitemukan } from "./galat";
import { hilangJadiTidakDitemukan, kodeGalatPrisma } from "./galat-prisma";
import { argumenHalaman, type Halaman, kursorTidakDikenal, potongHalaman } from "./halaman";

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

// id sebagai pemecah seri: kursor butuh urutan total, sedangkan banyak kegiatan dapat bertanggal mulai sama.
const URUTAN_HALAMAN: Prisma.KegiatanOrderByWithRelationInput[] = [{ tanggalMulai: "desc" }, { id: "desc" }];

/** Satu halaman daftar kegiatan untuk API (GET /api/v1/kegiatan). */
export async function halamanKegiatan(penerbitId: string, halaman: Halaman) {
  const where = { penerbitId };
  if (halaman.setelah && (await db.kegiatan.count({ where: { ...where, id: halaman.setelah } })) === 0) {
    throw kursorTidakDikenal();
  }
  const baris = await db.kegiatan.findMany({
    where,
    orderBy: URUTAN_HALAMAN,
    select: ringkas,
    ...argumenHalaman(halaman),
  });
  return potongHalaman(baris, halaman.batas);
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
  return db.kegiatan
    .update({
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
    })
    .catch(hilangJadiTidakDitemukan("Kegiatan"));
}

export async function hapusKegiatan(penerbitId: string, id: string): Promise<void> {
  const kegiatan = await ambilKegiatan(penerbitId, id);
  if (kegiatan._count.sertifikat > 0) {
    throw new GalatLayanan(
      "KONFLIK",
      `Kegiatan masih memiliki ${kegiatan._count.sertifikat} sertifikat. Hapus atau pindahkan sertifikatnya terlebih dahulu.`,
    );
  }
  try {
    await db.kegiatan.delete({ where: { id: kegiatan.id } });
  } catch (galat) {
    // Pemeriksaan jumlah di atas memberi pesan yang jelas, tetapi tidak menutup celah: sertifikat dapat terbit di
    // antara pemeriksaan itu dan DELETE. Penjaga sebenarnya ON DELETE RESTRICT pada sertifikat.kegiatanId (P2003).
    const kode = kodeGalatPrisma(galat);
    if (kode === "P2003") {
      throw new GalatLayanan(
        "KONFLIK",
        "Kegiatan masih memiliki sertifikat. Hapus atau pindahkan sertifikatnya terlebih dahulu.",
      );
    }
    if (kode === "P2025") throw tidakDitemukan("Kegiatan");
    throw galat;
  }
}

/** Angka ringkasan dasbor. Jumlah per status dihitung dalam satu groupBy, bukan satu count per status (Modul 14). */
export async function ringkasanPenerbit(penerbitId: string) {
  const [kegiatan, perStatus, kunciAktif] = await Promise.all([
    db.kegiatan.count({ where: { penerbitId } }),
    db.sertifikat.groupBy({ by: ["status"], where: { kegiatan: { penerbitId } }, _count: { _all: true } }),
    db.kunciTanda.findFirst({ where: { pemilikId: penerbitId, status: "AKTIF" }, select: { id: true } }),
  ]);
  const jumlah = (status: StatusSertifikat) => perStatus.find((b) => b.status === status)?._count._all ?? 0;
  return { kegiatan, terbit: jumlah("TERBIT"), dicabut: jumlah("DICABUT"), kunciAktif: kunciAktif?.id ?? null };
}
