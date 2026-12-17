import { LABEL_KATEGORI, LABEL_PERAN_SERTIFIKAT } from "@/lib/domain";
import type { HasilPeriksa } from "@/lib/sertifikat/periksa";
import type { HasilTampil } from "@/lib/sertifikat/tampil";
import { StatusCap } from "./status-cap";

const RINGKASAN: Record<HasilPeriksa["status"], string> = {
  SAH: "Sertifikat ini asli dan masih berlaku.",
  DICABUT: "Sertifikat ini asli, tetapi sudah dicabut oleh penerbitnya.",
  TIDAK_SAH: "Tanda tangan cocok secara matematis, tetapi sertifikat ini tidak dapat diterima.",
  PALSU: "Sertifikat ini tidak asli atau isinya telah diubah.",
  TIDAK_DITEMUKAN: "Kode ini tidak terdaftar di Tera.",
  MASUKAN_TIDAK_SAH: "Masukan tidak dapat diperiksa.",
};

function tanggal(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date(iso));
}

export function HasilVerifikasi({ hasil }: { hasil: HasilTampil }) {
  const payload = "payload" in hasil ? hasil.payload : null;
  const alasan = "alasan" in hasil ? hasil.alasan : null;
  const catatanKunci = hasil.status === "SAH" ? hasil.catatanKunci : null;

  return (
    <section aria-live="polite" aria-labelledby="judul-hasil" className="bg-paper p-6 shadow-[0_24px_60px_-34px_rgba(22,24,29,0.45)] md:p-10">
      <div className="flex flex-col gap-8 md:flex-row md:items-start">
        {hasil.status === "MASUKAN_TIDAK_SAH" ? null : <StatusCap status={hasil.status} />}
        <div className="min-w-0 flex-1">
          <h2 id="judul-hasil" className="font-serif text-2xl md:text-3xl">
            {RINGKASAN[hasil.status]}
          </h2>
          {alasan ? <p className="mt-2 text-muted">{alasan}</p> : null}
          {catatanKunci ? <p className="mt-2 text-amber">{catatanKunci}</p> : null}

          {payload ? (
            <dl className="mt-8 grid gap-x-8 gap-y-4 border-t border-line pt-6 sm:grid-cols-2">
              <Baris label="Penerima" nilai={payload.penerima.nama} besar />
              <Baris label="Peran" nilai={LABEL_PERAN_SERTIFIKAT[payload.peran]} />
              <Baris label="Kegiatan" nilai={payload.kegiatan.nama} />
              <Baris label="Kategori" nilai={LABEL_KATEGORI[payload.kegiatan.kategori]} />
              <Baris label="Tanggal kegiatan" nilai={tanggal(payload.kegiatan.tanggal)} />
              <Baris label="Penerbit" nilai={payload.penerbit.nama} />
              <Baris label="Kode" nilai={payload.kode} mono />
              <Baris label="Kunci penanda tangan" nilai={payload.kid} mono />
              <Baris label="Diterbitkan" nilai={tanggal(payload.diterbitkan)} />
              {hasil.status === "DICABUT" ? <Baris label="Dicabut" nilai={tanggal(hasil.dicabutPada)} /> : null}
              {hasil.sidikJariKunci ? (
                <div className="sm:col-span-2">
                  <Baris label="Sidik jari kunci publik (SHA-256)" nilai={hasil.sidikJariKunci} mono />
                  <p className="mt-1 text-xs text-muted">
                    Cocokkan dengan sidik jari yang diumumkan penerbit di kanal resminya, atau lihat registri{" "}
                    <a href="/api/v1/kunci" className="underline underline-offset-2">
                      /api/v1/kunci
                    </a>
                    .
                  </p>
                </div>
              ) : null}
            </dl>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function Baris({ label, nilai, mono, besar }: { label: string; nilai: string; mono?: boolean; besar?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="font-mono text-xs uppercase tracking-wider text-muted">{label}</dt>
      <dd className={`mt-1 break-words ${mono ? "font-mono text-sm" : ""} ${besar ? "font-serif text-xl" : ""}`}>{nilai}</dd>
    </div>
  );
}
