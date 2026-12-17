import "server-only";
import { sidikJariKunci } from "@/lib/kripto/tanda";
import type { HasilPeriksa } from "@/lib/sertifikat/periksa";
import type { HasilTampil } from "@/lib/sertifikat/tampil";
import { sumberVerifikasi } from "./sumber-verifikasi";

/** Melengkapi hasil dengan sidik jari kunci publik agar pemeriksa dapat mencocokkannya out-of-band. */
export async function denganSidikJari(hasil: HasilPeriksa): Promise<HasilTampil> {
  if (!("payload" in hasil)) return hasil;
  const kunci = await sumberVerifikasi.cariKunci(hasil.payload.kid);
  return { ...hasil, sidikJariKunci: kunci ? sidikJariKunci(kunci.kunciPublik) : null };
}
