// Tampil selama hasil verifikasi dihitung di server (tanda tangan Ed25519, status sertifikat dan kunci).
// loading.tsx membungkus halaman dalam <Suspense>, sehingga status HTTP terkunci 200 begitu kerangka ini terkirim.
// - Redirect dan notFound(): tidak terdampak, karena halaman ini tidak memakai keduanya. Setiap kode, termasuk yang
//   formatnya salah atau tidak terdaftar, dijawab 200 dengan hasilnya.
// - Galat server (basis data mati): terdampak. Tanpa berkas ini jawabannya 500; dengan berkas ini 200, lalu React
//   mengganti kerangka dengan error.tsx di peramban. Diterima karena pemantauan memakai /api/health (503) dan
//   /api/v1/verifikasi (500), bukan status halaman ini. Bukti: docs/praktikum/bukti/modul-04/.
// Jangan menaruh loading.tsx di /dasbor: halaman di sana mengalihkan (307) dan 404 setelah memeriksa sesi.
export default function MemuatHasil() {
  return (
    <div className="mx-auto max-w-4xl px-5 py-12">
      <p className="font-mono text-xs uppercase tracking-widest text-muted">Hasil verifikasi</p>
      <div className="mt-4 border border-line p-6" aria-busy="true">
        <p role="status" className="font-serif text-2xl">
          Memeriksa tanda tangan dan status sertifikat…
        </p>
        <div aria-hidden className="mt-6 space-y-3">
          <div className="h-4 w-2/3 animate-pulse bg-line motion-reduce:animate-none" />
          <div className="h-4 w-1/2 animate-pulse bg-line motion-reduce:animate-none" />
          <div className="h-4 w-3/5 animate-pulse bg-line motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  );
}
