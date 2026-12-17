import type { PesanSurel } from "./jenis";

// Isi email. Semua nilai dinamis di-escape sebelum masuk HTML (nama penerima berasal dari
// masukan penerbit). Email tidak memuat data selain yang memang perlu diketahui penerima.

function escape(teks: string): string {
  return teks
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function bingkai(judul: string, isi: string): string {
  return `<!doctype html><html lang="id"><body style="margin:0;background:#f4efe6;font-family:system-ui,sans-serif;color:#16181d">
<div style="max-width:560px;margin:0 auto;padding:32px 24px">
<p style="font-family:Georgia,serif;font-size:20px;margin:0 0 24px;color:#b3431b">Tera</p>
<h1 style="font-family:Georgia,serif;font-weight:normal;font-size:24px;margin:0 0 16px">${escape(judul)}</h1>
${isi}
<p style="margin-top:32px;font-size:12px;color:#5c5a55">Email ini dikirim otomatis oleh Tera. Abaikan bila Anda tidak merasa terkait.</p>
</div></body></html>`;
}

function tombol(href: string, label: string): string {
  return `<p style="margin:24px 0"><a href="${escape(href)}" style="background:#b3431b;color:#fff;padding:12px 18px;text-decoration:none;display:inline-block">${escape(label)}</a></p>`;
}

export function surelVerifikasi(masukan: { email: string; nama: string; url: string }): PesanSurel {
  return {
    ke: { email: masukan.email, nama: masukan.nama },
    subjek: "Verifikasi email akun Tera Anda",
    kategori: "verifikasi-email",
    teks: [
      `Halo ${masukan.nama},`,
      "",
      "Buka tautan berikut untuk memverifikasi email Anda. Setelah terverifikasi, sertifikat yang",
      "diterbitkan untuk email ini akan muncul di dasbor Anda.",
      "",
      masukan.url,
      "",
      "Tautan berlaku 1 jam.",
    ].join("\n"),
    html: bingkai(
      "Verifikasi email Anda",
      `<p>Halo ${escape(masukan.nama)},</p>
<p>Setelah email terverifikasi, sertifikat yang diterbitkan untuk alamat ini akan muncul di dasbor Anda.</p>
${tombol(masukan.url, "Verifikasi email")}
<p style="font-size:13px;color:#5c5a55">Tautan berlaku 1 jam.</p>`,
    ),
  };
}

export function surelSertifikatTerbit(masukan: {
  email: string;
  namaPenerima: string;
  namaKegiatan: string;
  namaPenerbit: string;
  kode: string;
  urlVerifikasi: string;
  urlDaftar: string;
}): PesanSurel {
  return {
    ke: { email: masukan.email, nama: masukan.namaPenerima },
    subjek: `Sertifikat Anda untuk ${masukan.namaKegiatan}`,
    kategori: "sertifikat-terbit",
    teks: [
      `Halo ${masukan.namaPenerima},`,
      "",
      `${masukan.namaPenerbit} telah menerbitkan sertifikat untuk Anda pada kegiatan "${masukan.namaKegiatan}".`,
      "",
      `Kode sertifikat: ${masukan.kode}`,
      `Periksa keaslian: ${masukan.urlVerifikasi}`,
      "",
      `Simpan dan unduh sertifikat Anda dengan membuat akun Tera memakai email ini: ${masukan.urlDaftar}`,
    ].join("\n"),
    html: bingkai(
      "Sertifikat Anda telah terbit",
      `<p>Halo ${escape(masukan.namaPenerima)},</p>
<p>${escape(masukan.namaPenerbit)} telah menerbitkan sertifikat untuk Anda pada kegiatan <strong>${escape(masukan.namaKegiatan)}</strong>.</p>
<p style="font-family:ui-monospace,monospace;font-size:16px;letter-spacing:1px">${escape(masukan.kode)}</p>
${tombol(masukan.urlVerifikasi, "Periksa keaslian")}
<p style="font-size:14px">Buat akun Tera dengan email ini untuk menyimpan dan mengunduh berkas sertifikat yang ditandatangani: <a href="${escape(masukan.urlDaftar)}">${escape(masukan.urlDaftar)}</a></p>`,
    ),
  };
}
