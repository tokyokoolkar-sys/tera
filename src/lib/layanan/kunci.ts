import "server-only";
import type { KeyObject } from "node:crypto";
import { Prisma, type KunciTanda } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { buatKid } from "@/lib/kripto/acak";
import { aadKunci, bukaKunciPrivat, bungkusKunciPrivat, buatPasanganKunci } from "@/lib/kripto/tanda";
import type { KunciCabut } from "@/lib/validasi/kunci";
import { catat } from "@/lib/log";
import { GalatLayanan, tidakDitemukan } from "./galat";
import { hilangJadiTidakDitemukan, kodeGalatPrisma } from "./galat-prisma";
import { kek } from "./rahasia";

// Siklus hidup kunci tanda tangan (NIST SP 800-57 Part 1: aktif → nonaktif/dicabut):
// - dibangkitkan dengan CSPRNG saat penerbit pertama kali butuh menandatangani;
// - kunci privat hanya tersimpan terbungkus AES-256-GCM (KEK turunan HKDF dari TERA_MASTER_KEY);
// - rotasi: kunci aktif menjadi NONAKTIF (tetap dipakai memverifikasi sertifikat lama);
// - pencabutan: kunci DICABUT dengan waktu dugaan bocor; sertifikat sejak waktu itu tidak sah.

function bukaUntukTanda(kunci: KunciTanda): KeyObject {
  return bukaKunciPrivat(kek(), kunci.kunciPrivatTerbungkus, aadKunci(kunci.id, kunci.pemilikId));
}

async function buatKunciBaru(tx: Prisma.TransactionClient, pemilikId: string): Promise<KunciTanda> {
  const kid = buatKid();
  const { kunciPublik, kunciPrivat } = buatPasanganKunci();
  return tx.kunciTanda.create({
    data: {
      id: kid,
      pemilikId,
      kunciPublik,
      kunciPrivatTerbungkus: bungkusKunciPrivat(kek(), kunciPrivat, aadKunci(kid, pemilikId)),
    },
  });
}

function pelanggaranUnik(galat: unknown): boolean {
  return kodeGalatPrisma(galat) === "P2002";
}

/** Kunci aktif penerbit beserta kunci privat yang sudah dibuka; dibuat bila belum ada. */
export async function kunciAktifUntukTanda(pemilikId: string): Promise<{ id: string; kunciPrivat: KeyObject }> {
  let kunci = await db.kunciTanda.findFirst({ where: { pemilikId, status: "AKTIF" } });
  if (!kunci) {
    try {
      kunci = await buatKunciBaru(db, pemilikId);
    } catch (galat) {
      // Dua penerbitan bersamaan sama-sama membuat kunci; indeks unik parsial menolak yang kedua.
      if (!pelanggaranUnik(galat)) throw galat;
      kunci = await db.kunciTanda.findFirstOrThrow({ where: { pemilikId, status: "AKTIF" } });
    }
  }
  return { id: kunci.id, kunciPrivat: bukaUntukTanda(kunci) };
}

/**
 * Dua langkah dalam satu transaksi: menonaktifkan kunci aktif lalu membuat kunci baru. Bila langkah kedua gagal,
 * langkah pertama dibatalkan dan kunci lama tetap AKTIF; tanpa transaksi penerbit tertinggal tanpa kunci aktif.
 * Dua rotasi bersamaan dapat sama-sama membuat kunci; indeks unik parsial menolak yang kedua (P2002) dan seluruh
 * transaksinya dibatalkan, jadi tetap tepat satu kunci AKTIF.
 */
export async function rotasiKunci(pemilikId: string): Promise<KunciTanda> {
  let baru: KunciTanda;
  try {
    baru = await db.$transaction(async (tx) => {
      await tx.kunciTanda.updateMany({
        where: { pemilikId, status: "AKTIF" },
        data: { status: "NONAKTIF", dinonaktifkanPada: new Date() },
      });
      return buatKunciBaru(tx, pemilikId);
    });
  } catch (galat) {
    if (!pelanggaranUnik(galat)) throw galat;
    throw new GalatLayanan(
      "KONFLIK",
      "Kunci sedang dirotasi oleh permintaan lain. Muat ulang halaman untuk melihat kunci aktif.",
    );
  }
  catat("kunci_dirotasi", { pengguna: pemilikId, kidBaru: baru.id });
  return baru;
}

export async function cabutKunci(pemilikId: string, kid: string, masukan: KunciCabut): Promise<KunciTanda> {
  const kunci = await db.kunciTanda.findFirst({ where: { id: kid, pemilikId } });
  if (!kunci) throw tidakDitemukan("Kunci");
  if (kunci.status === "DICABUT") {
    throw new GalatLayanan("KONFLIK", "Kunci ini sudah dicabut");
  }
  const sekarang = new Date();
  const sejak = masukan.sejak ? new Date(masukan.sejak) : sekarang;
  if (sejak > sekarang) {
    throw new GalatLayanan("VALIDASI", "Waktu dugaan bocor tidak boleh di masa depan", {
      sejak: "Waktu dugaan bocor tidak boleh di masa depan",
    });
  }
  const dicabut = await db.kunciTanda
    .update({
      where: { id: kunci.id },
      data: { status: "DICABUT", dicabutPada: sekarang, dicabutSejak: sejak, alasanCabut: masukan.alasan },
    })
    .catch(hilangJadiTidakDitemukan("Kunci"));
  catat("kunci_dicabut", { pengguna: pemilikId, kid: kunci.id, sejak: sejak.toISOString() });
  return dicabut;
}

export async function daftarKunciPemilik(pemilikId: string) {
  return db.kunciTanda.findMany({
    where: { pemilikId },
    orderBy: { dibuatPada: "desc" },
    select: {
      id: true,
      kunciPublik: true,
      status: true,
      dibuatPada: true,
      dinonaktifkanPada: true,
      dicabutPada: true,
      dicabutSejak: true,
      alasanCabut: true,
      _count: { select: { sertifikat: true } },
    },
  });
}

/** Seluruh kunci publik (tanpa kunci privat) untuk diterbitkan sebagai JWKS. */
export async function daftarKunciPublik() {
  return db.kunciTanda.findMany({
    orderBy: { dibuatPada: "desc" },
    select: {
      id: true,
      kunciPublik: true,
      status: true,
      dibuatPada: true,
      dicabutSejak: true,
      pemilik: { select: { id: true, name: true } },
    },
  });
}
