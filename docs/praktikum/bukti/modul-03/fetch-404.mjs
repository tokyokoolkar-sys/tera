// fetch() tidak reject untuk 404; reject hanya bila respons tidak didapat. node fetch-404.mjs <url-dasar>
const dasar = process.argv[2];
console.log(`# fetch() dan status 404 terhadap ${dasar}, Node ${process.version}, ${new Date().toISOString()}`);
for (const [judul, url] of [["Halaman yang tidak ada", `${dasar}/tidak-ada`], ["API tanpa sesi", `${dasar}/api/v1/kegiatan`], ["Port yang tidak didengar", "http://127.0.0.1:5999/"]]) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    console.log(`${judul}: promise RESOLVE, res.status=${res.status}, res.ok=${res.ok}, content-type=${res.headers.get("content-type")}`);
  } catch (galat) {
    console.log(`${judul}: promise REJECT, ${galat.name}: ${galat.message}${galat.cause ? ` (cause: ${galat.cause.code ?? galat.cause.name})` : ""}`);
  }
}
