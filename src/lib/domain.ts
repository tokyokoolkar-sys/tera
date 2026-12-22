// Kosakata domain Tera. Nilainya sama dengan enum pada prisma/schema.prisma.

export const PERAN_SERTIFIKAT = ["PESERTA", "PEMBICARA", "PANITIA", "PEMENANG"] as const;
export type PeranSertifikat = (typeof PERAN_SERTIFIKAT)[number];

export const KATEGORI_KEGIATAN = ["SEMINAR", "LOMBA", "PELATIHAN", "KEPANITIAAN", "LAINNYA"] as const;
export type KategoriKegiatan = (typeof KATEGORI_KEGIATAN)[number];

export const LABEL_PERAN_SERTIFIKAT: Record<PeranSertifikat, string> = {
  PESERTA: "Peserta",
  PEMBICARA: "Pembicara",
  PANITIA: "Panitia",
  PEMENANG: "Pemenang",
};

export const LABEL_KATEGORI: Record<KategoriKegiatan, string> = {
  SEMINAR: "Seminar",
  LOMBA: "Lomba",
  PELATIHAN: "Pelatihan",
  KEPANITIAAN: "Kepanitiaan",
  LAINNYA: "Lainnya",
};

export type StatusSertifikat = "TERBIT" | "DICABUT";
export type StatusKunci = "AKTIF" | "NONAKTIF" | "DICABUT";

// SENGAJA SALAH (lab CI Modul 13, branch lab/ci-merah): "RAPAT" bukan anggota KategoriKegiatan,
// sehingga langkah "Pemeriksaan tipe" harus gagal dan langkah sesudahnya tidak dijalankan.
export const KATEGORI_BAWAAN: KategoriKegiatan = "RAPAT";
