import "server-only";
import { buatKid, buatKodeSertifikat } from "@/lib/kripto/acak";
import { buatPasanganKunci, tandatangani } from "@/lib/kripto/tanda";
import type { KategoriKegiatan, PeranSertifikat, StatusSertifikat } from "@/lib/domain";
import { susunPayload } from "@/lib/sertifikat/payload";
import type { SumberVerifikasi } from "@/lib/sertifikat/periksa";
import type { DataKunci, DataSertifikat } from "@/lib/sertifikat/verifikasi";

// Data tiruan Milestone 1 (v0.1). Kunci Ed25519 dibangkitkan ulang setiap server dijalankan,
// jadi kode di bawah hanya sah selama proses ini hidup. Diganti PostgreSQL pada v0.2.

export interface KegiatanContoh {
  id: string;
  nama: string;
  kategori: KategoriKegiatan;
  lokasi: string;
  tanggalMulai: string;
  jumlahSertifikat: number;
}

const penerbit = { id: "penerbit-andi", nama: "Andi Pratama" };
const pasangan = buatPasanganKunci();
const kunci: DataKunci = { id: buatKid(), kunciPublik: pasangan.kunciPublik, status: "AKTIF", dicabutSejak: null };

export const kegiatanContoh: KegiatanContoh[] = [
  {
    id: "0193f5a2-7c4e-7a10-9b1d-2f6a5b1c9d10",
    nama: "Seminar Keamanan Siber 2026",
    kategori: "SEMINAR",
    lokasi: "Aula Utama Universitas Pertamina",
    tanggalMulai: "2026-11-20",
    jumlahSertifikat: 3,
  },
  {
    id: "0193f5a2-7c4e-7a10-9b1d-2f6a5b1c9d11",
    nama: "Lomba CTF Kampus",
    kategori: "LOMBA",
    lokasi: "Laboratorium Komputer 3",
    tanggalMulai: "2026-12-05",
    jumlahSertifikat: 2,
  },
];

function terbitkan(nama: string, peran: PeranSertifikat, kegiatan: KegiatanContoh, status: StatusSertifikat): DataSertifikat {
  const kode = buatKodeSertifikat();
  const diterbitkanPada = new Date(`${kegiatan.tanggalMulai}T09:00:00.000Z`);
  const payload = susunPayload({
    kode,
    kid: kunci.id,
    diterbitkan: diterbitkanPada.toISOString(),
    peran,
    penerima: { nama },
    kegiatan: { id: kegiatan.id, nama: kegiatan.nama, kategori: kegiatan.kategori, tanggal: kegiatan.tanggalMulai },
    penerbit,
  });
  return {
    kode,
    payload,
    tandaTangan: tandatangani(pasangan.kunciPrivat, payload),
    status,
    alasanCabut: status === "DICABUT" ? "Penerima tidak hadir sampai akhir kegiatan" : null,
    dicabutPada: status === "DICABUT" ? new Date("2026-12-06T08:00:00.000Z") : null,
    namaPenerima: nama,
    peran,
    kegiatanId: kegiatan.id,
    kunciId: kunci.id,
    diterbitkanPada,
  };
}

export const sertifikatContoh: DataSertifikat[] = [
  terbitkan("Citra Dewi", "PESERTA", kegiatanContoh[0], "TERBIT"),
  terbitkan("Dedi Kurniawan", "PEMBICARA", kegiatanContoh[0], "TERBIT"),
  terbitkan("Eka Saputra", "PANITIA", kegiatanContoh[0], "TERBIT"),
  terbitkan("Citra Dewi", "PEMENANG", kegiatanContoh[1], "TERBIT"),
  terbitkan("Fajar Nugroho", "PESERTA", kegiatanContoh[1], "DICABUT"),
];

export const sumberContoh: SumberVerifikasi = {
  async cariKunci(kid) {
    return kid === kunci.id ? kunci : null;
  },
  async cariSertifikat(kode) {
    return sertifikatContoh.find((s) => s.kode === kode) ?? null;
  },
};
