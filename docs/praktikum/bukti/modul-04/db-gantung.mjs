// Basis data tiruan untuk bukti loading.tsx: menerima koneksi TCP di 127.0.0.1:5998 lalu tidak pernah menjawab,
// sehingga kueri Prisma menunggu dan kerangka loading.tsx tetap tampil. Tidak membaca atau menyimpan data apa pun.
import net from "node:net";
const server = net.createServer((soket) => { soket.on("error", () => {}); });
server.listen(5998, "127.0.0.1", () => console.log("db-gantung siap di 127.0.0.1:5998"));
