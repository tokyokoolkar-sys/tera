"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { wajibPenerbit } from "@/lib/dal";
import { batalkanRegistriKunci, pastikanKunciTerdaftar } from "@/lib/data/registri-kunci";
import { ambilField, type KeadaanForm } from "@/lib/form";
import { GalatLayanan } from "@/lib/layanan/galat";
import { buatKegiatan, hapusKegiatan, ubahKegiatan } from "@/lib/layanan/kegiatan";
import { cabutKunci, rotasiKunci } from "@/lib/layanan/kunci";
import {
  cabutSertifikat,
  hapusSertifikat,
  kirimUlangNotifikasi,
  koreksiSertifikat,
  terbitkanSertifikat,
} from "@/lib/layanan/sertifikat";
import { POLA_KID } from "@/lib/sertifikat/payload";
import { kunciCabutSchema } from "@/lib/validasi/kunci";
import { galatPerField } from "@/lib/validasi/galat";
import { kegiatanBuatSchema } from "@/lib/validasi/kegiatan";
import { sertifikatBuatSchema, sertifikatCabutSchema, sertifikatUbahSchema } from "@/lib/validasi/sertifikat";

// Server Actions dasbor penerbit. Setiap aksi:
//   1. memeriksa sesi dan peran di server (wajibPenerbit),
//   2. memvalidasi id dan isi formulir dengan Zod (masukan klien tidak dipercaya),
//   3. memanggil lapisan layanan yang memfilter berdasarkan pemilik,
//   4. mengembalikan galat per field, atau memperbarui cache lalu mengalihkan.

const FIELD_KEGIATAN = ["nama", "deskripsi", "kategori", "lokasi", "tanggalMulai", "tanggalSelesai"] as const;
const FIELD_SERTIFIKAT = ["namaPenerima", "emailPenerima", "peran"] as const;

const idSchema = z.uuid();

function idSah(id: unknown): string | null {
  const hasil = idSchema.safeParse(id);
  return hasil.success ? hasil.data : null;
}

const TIDAK_DITEMUKAN: KeadaanForm = { galat: { _form: "Data tidak ditemukan atau bukan milik Anda." } };

/** Mengubah GalatLayanan menjadi keadaan formulir; galat lain dilempar ke error boundary. */
function dariGalat(galat: unknown, nilai?: KeadaanForm["nilai"]): KeadaanForm {
  if (galat instanceof GalatLayanan) {
    return { galat: galat.field ?? { _form: galat.message }, nilai };
  }
  throw galat;
}

export async function buatKegiatanAksi(_sebelum: KeadaanForm, data: FormData): Promise<KeadaanForm> {
  const aktor = await wajibPenerbit();
  const nilai = ambilField(data, FIELD_KEGIATAN);
  const hasil = kegiatanBuatSchema.safeParse(nilai);
  if (!hasil.success) return { galat: galatPerField(hasil.error), nilai };

  let id: string;
  try {
    id = (await buatKegiatan(aktor.id, hasil.data)).id;
  } catch (galat) {
    return dariGalat(galat, nilai);
  }
  revalidatePath("/dasbor");
  redirect(`/dasbor/kegiatan/${id}`);
}

export async function ubahKegiatanAksi(
  idMentah: string,
  _sebelum: KeadaanForm,
  data: FormData,
): Promise<KeadaanForm> {
  const aktor = await wajibPenerbit();
  const id = idSah(idMentah);
  if (!id) return TIDAK_DITEMUKAN;
  const nilai = ambilField(data, FIELD_KEGIATAN);
  const hasil = kegiatanBuatSchema.safeParse(nilai);
  if (!hasil.success) return { galat: galatPerField(hasil.error), nilai };

  try {
    await ubahKegiatan(aktor.id, id, hasil.data, "penuh");
  } catch (galat) {
    return dariGalat(galat, nilai);
  }
  revalidatePath("/dasbor", "layout");
  redirect(`/dasbor/kegiatan/${id}?pesan=diubah`);
}

export async function hapusKegiatanAksi(idMentah: string): Promise<KeadaanForm> {
  const aktor = await wajibPenerbit();
  const id = idSah(idMentah);
  if (!id) return TIDAK_DITEMUKAN;
  try {
    await hapusKegiatan(aktor.id, id);
  } catch (galat) {
    return dariGalat(galat);
  }
  revalidatePath("/dasbor", "layout");
  redirect("/dasbor?pesan=kegiatan-dihapus");
}

export async function terbitkanAksi(
  kegiatanIdMentah: string,
  _sebelum: KeadaanForm,
  data: FormData,
): Promise<KeadaanForm> {
  const aktor = await wajibPenerbit();
  const kegiatanId = idSah(kegiatanIdMentah);
  if (!kegiatanId) return TIDAK_DITEMUKAN;
  const nilai = ambilField(data, FIELD_SERTIFIKAT);
  const hasil = sertifikatBuatSchema.safeParse(nilai);
  if (!hasil.success) return { galat: galatPerField(hasil.error), nilai };

  let baru: Awaited<ReturnType<typeof terbitkanSertifikat>>;
  try {
    baru = await terbitkanSertifikat(aktor, kegiatanId, hasil.data);
  } catch (galat) {
    return dariGalat(galat, nilai);
  }
  await pastikanKunciTerdaftar(baru.kunciId);
  revalidatePath("/dasbor", "layout");
  // Formulir dikosongkan untuk penerima berikutnya; kode yang baru terbit ditampilkan.
  const pesan = `Sertifikat ${baru.kode} untuk ${hasil.data.namaPenerima} telah terbit.`;
  if (baru.notifikasiStatus === "TERKIRIM") {
    return { galat: {}, pesan: `${pesan} Email pemberitahuan terkirim ke penerima.` };
  }
  return {
    galat: {},
    pesan,
    peringatan: `Email pemberitahuan belum terkirim: ${baru.notifikasiGalat ?? "layanan email tidak tersedia"}. Anda dapat mengirim ulang dari halaman sertifikat.`,
  };
}

export async function koreksiAksi(idMentah: string, _sebelum: KeadaanForm, data: FormData): Promise<KeadaanForm> {
  const aktor = await wajibPenerbit();
  const id = idSah(idMentah);
  if (!id) return TIDAK_DITEMUKAN;
  const nilai = ambilField(data, ["namaPenerima", "peran"] as const);
  const hasil = sertifikatUbahSchema.safeParse(nilai);
  if (!hasil.success) return { galat: galatPerField(hasil.error), nilai };

  let dikoreksi: Awaited<ReturnType<typeof koreksiSertifikat>>;
  try {
    dikoreksi = await koreksiSertifikat(aktor, id, hasil.data);
  } catch (galat) {
    return dariGalat(galat, nilai);
  }
  await pastikanKunciTerdaftar(dikoreksi.kunciId);
  revalidatePath("/dasbor", "layout");
  redirect(`/dasbor/sertifikat/${id}?pesan=dikoreksi`);
}

export async function cabutAksi(idMentah: string, _sebelum: KeadaanForm, data: FormData): Promise<KeadaanForm> {
  const aktor = await wajibPenerbit();
  const id = idSah(idMentah);
  if (!id) return TIDAK_DITEMUKAN;
  const nilai = ambilField(data, ["alasan"] as const);
  const hasil = sertifikatCabutSchema.safeParse(nilai);
  if (!hasil.success) return { galat: galatPerField(hasil.error), nilai };

  try {
    await cabutSertifikat(aktor, id, hasil.data.alasan);
  } catch (galat) {
    return dariGalat(galat, nilai);
  }
  revalidatePath("/dasbor", "layout");
  redirect(`/dasbor/sertifikat/${id}?pesan=dicabut`);
}

export async function hapusSertifikatAksi(idMentah: string): Promise<KeadaanForm> {
  const aktor = await wajibPenerbit();
  const id = idSah(idMentah);
  if (!id) return TIDAK_DITEMUKAN;
  let kegiatanId: string;
  try {
    kegiatanId = (await hapusSertifikat(aktor, id)).kegiatanId;
  } catch (galat) {
    return dariGalat(galat);
  }
  revalidatePath("/dasbor", "layout");
  redirect(`/dasbor/kegiatan/${kegiatanId}?pesan=sertifikat-dihapus`);
}

export async function kirimUlangNotifikasiAksi(idMentah: string): Promise<KeadaanForm> {
  const aktor = await wajibPenerbit();
  const id = idSah(idMentah);
  if (!id) return TIDAK_DITEMUKAN;
  let hasil: Awaited<ReturnType<typeof kirimUlangNotifikasi>>;
  try {
    hasil = await kirimUlangNotifikasi(aktor, id);
  } catch (galat) {
    return dariGalat(galat);
  }
  revalidatePath(`/dasbor/sertifikat/${id}`);
  return hasil.notifikasiStatus === "TERKIRIM"
    ? { galat: {}, pesan: "Email pemberitahuan terkirim." }
    : { galat: { _form: `Gagal mengirim: ${hasil.notifikasiGalat ?? "layanan email tidak tersedia"}` } };
}

export async function rotasiKunciAksi(): Promise<KeadaanForm> {
  const aktor = await wajibPenerbit();
  try {
    await rotasiKunci(aktor.id);
  } catch (galat) {
    // Rotasi bersamaan dari tab lain ditolak indeks unik parsial (P2002) dan dipetakan ke KONFLIK di layanan.
    return dariGalat(galat);
  }
  batalkanRegistriKunci();
  revalidatePath("/dasbor", "layout");
  redirect("/dasbor/kunci?pesan=kunci-dirotasi");
}

export async function cabutKunciAksi(kidMentah: string, _sebelum: KeadaanForm, data: FormData): Promise<KeadaanForm> {
  const aktor = await wajibPenerbit();
  if (!POLA_KID.test(kidMentah)) return TIDAK_DITEMUKAN;
  const nilai = ambilField(data, ["alasan", "sejak"] as const);
  const hasil = kunciCabutSchema.safeParse(nilai);
  if (!hasil.success) return { galat: galatPerField(hasil.error), nilai };
  try {
    await cabutKunci(aktor.id, kidMentah, hasil.data);
  } catch (galat) {
    return dariGalat(galat, nilai);
  }
  batalkanRegistriKunci();
  revalidatePath("/dasbor", "layout");
  redirect("/dasbor/kunci?pesan=kunci-dicabut");
}
