// Format tanggal untuk tampilan. Semua waktu disimpan UTC; tampilan memakai WIB.

const tanggal = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" });
const tanggalWaktu = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});
// Kolom @db.Date disimpan sebagai tengah malam UTC, jadi dibaca dalam UTC agar tidak bergeser hari.
const tanggalKalender = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "UTC" });

export function formatTanggal(nilai: Date | string): string {
  return tanggal.format(new Date(nilai));
}

export function formatWaktu(nilai: Date | string): string {
  return `${tanggalWaktu.format(new Date(nilai))} WIB`;
}

export function formatTanggalKegiatan(mulai: Date, selesai: Date | null): string {
  const awal = tanggalKalender.format(mulai);
  if (!selesai || selesai.getTime() === mulai.getTime()) return awal;
  return `${awal} – ${tanggalKalender.format(selesai)}`;
}
