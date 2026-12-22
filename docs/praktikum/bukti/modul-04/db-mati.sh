# Pemakaian: bash db-mati.sh <url-dasar> <label>
B="$1"; L="$2"
cek() { # jalur, cookie opsional
  local j="$1" c="$2" t; t=$(mktemp)
  local kode; kode=$(curl -s -o "$t" -w "%{http_code}" --max-time 20 ${c:+-H "cookie: $c"} "$B$j")
  local bocor; bocor=$( { grep -o -i "tidak-dipakai\|5999\|ECONNREFUSED\|PrismaClient\|prisma\.\|at async\|node_modules\|DATABASE_URL" "$t"; grep -o -E "[A-Z]:(\\\\{1,2}|/)[A-Za-z]" "$t"; } | sort -u | tr '\n' ',' )
  local galat=$(grep -c "Halaman ini gagal dimuat" "$t"); local digest=$(grep -o "Kode rujukan: <!-- -->[0-9a-zA-Z]*\|Kode rujukan: [0-9a-zA-Z]*" "$t" | head -1 | sed 's/[0-9]\{4,\}/<digest>/')
  local muat=$(grep -c "Memeriksa tanda tangan" "$t"); local rsc_err=$(grep -o '"digest":"[^"]*"' "$t" | head -1 | sed 's/:"[^"]*"/:"<digest>"/')
  printf "%s\t%s\t%s\tgalat.tsx=%s\tloading=%s\t%s\t%s\tbocor=[%s]\n" "$L" "$j" "$kode" "$galat" "$muat" "${digest:--}" "${rsc_err:--}" "$bocor"
  rm -f "$t"
}
cek "/"; cek "/verifikasi"; cek "/verifikasi/TERA-ABCD-EFGH-JKMN-PQRS"; cek "/verifikasi/bukan-kode"; cek "/dasbor"
cek "/dasbor" "better-auth.session_token=palsu.tandatanganpalsu"; cek "/dasbor/kunci" "better-auth.session_token=palsu.tandatanganpalsu"
cek "/api/health"; cek "/api/v1/verifikasi/TERA-ABCD-EFGH-JKMN-PQRS"; cek "/tidak-ada"
