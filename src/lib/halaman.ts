import "server-only";
import { notFound } from "next/navigation";
import { GalatLayanan } from "./layanan/galat";

/** Untuk Server Components: objek yang tidak ada atau bukan milik aktor menjadi halaman 404. */
export async function atau404<T>(janji: Promise<T>): Promise<T> {
  try {
    return await janji;
  } catch (galat) {
    if (galat instanceof GalatLayanan && galat.jenis === "TIDAK_DITEMUKAN") notFound();
    throw galat;
  }
}
