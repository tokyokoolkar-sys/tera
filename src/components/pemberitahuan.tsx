// Pesan setelah pengalihan (?pesan=…). Hanya kunci yang dikenal yang ditampilkan, sehingga
// parameter URL tidak dapat dipakai untuk menyisipkan teks sembarang ke halaman.

const PESAN: Record<string, string> = {
  diubah: "Perubahan kegiatan tersimpan. Sertifikat yang sudah terbit tidak berubah.",
  "kegiatan-dihapus": "Kegiatan telah dihapus.",
  dikoreksi: "Sertifikat telah dikoreksi dan ditandatangani ulang. Berkas versi lama kini tidak sah.",
  dicabut: "Sertifikat telah dicabut. Pemeriksa akan melihat status DICABUT beserta alasannya.",
  "sertifikat-dihapus": "Sertifikat telah dihapus permanen.",
  peran: "Halaman itu hanya untuk akun penerbit.",
};

export function Pemberitahuan({ kunci }: { kunci: string | string[] | undefined }) {
  const pesan = typeof kunci === "string" ? PESAN[kunci] : undefined;
  if (!pesan) return null;
  return (
    <p role="status" className="mb-8 border-l-4 border-sage bg-paper px-4 py-3 text-sm">
      {pesan}
    </p>
  );
}
