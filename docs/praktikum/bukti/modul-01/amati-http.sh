#!/usr/bin/env bash
# Pengamatan lalu lintas HTTP Modul 1 terhadap server Tera lokal. Hanya GET/HEAD tanpa sesi; tidak mengubah data.
# bash amati-http.sh <url-dasar> <label>
set -u
DASAR="$1"; LABEL="$2"
echo "# Pengamatan HTTP ($LABEL) terhadap $DASAR, $(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo
echo "## Ringkasan: metode, jalur, status, content-type, cache-control, ukuran body, waktu total"
printf "metode\tjalur\tstatus\tcontent-type\tcache-control\tlocation\tbyte\tms\n"
aset=$(curl -s "$DASAR/" | grep -o '/_next/static/[^"]*\.js' | head -1)
for jalur in / /verifikasi /verifikasi/TERA-AAAA-BBBB-CCCC-DDDD /dasbor /tidak-ada /api/health /api/v1/kegiatan "$aset"; do
  for metode in GET HEAD; do
    [ "$metode" = HEAD ] && [ "$jalur" != / ] && continue
    if [ "$metode" = HEAD ]; then opsi=(-I); else opsi=(-o /dev/null -D -); fi
    h=$(curl -s "${opsi[@]}" -w '\n__STATUS %{http_code} %{size_download} %{time_total}\n' "$DASAR$jalur")
    st=$(echo "$h" | awk '/^__STATUS/{print $2}'); sz=$(echo "$h" | awk '/^__STATUS/{print $3}'); t=$(echo "$h" | awk '/^__STATUS/{printf "%.1f", $4*1000}')
    ct=$(echo "$h" | grep -i '^content-type:' | head -1 | cut -d' ' -f2- | tr -d '\r')
    cc=$(echo "$h" | grep -i '^cache-control:' | head -1 | cut -d' ' -f2- | tr -d '\r')
    lo=$(echo "$h" | grep -i '^location:' | head -1 | cut -d' ' -f2- | tr -d '\r')
    printf "%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n" "$metode" "$jalur" "$st" "${ct:--}" "${cc:--}" "${lo:--}" "$sz" "$t"
  done
done
echo
echo "## curl -I $DASAR/"
curl -sS -I "$DASAR/"
echo "## curl -v -o /dev/null $DASAR/dasbor  (tanpa sesi)"
curl -sS -v -o /dev/null "$DASAR/dasbor" 2>&1 | grep -E '^[<>*]' | grep -v -E '^\* (Trying|Connected to|Host|IPv|  )'
echo
echo "## Permintaan bersyarat: ETag lalu If-None-Match"
for jalur in / "$aset"; do
  etag=$(curl -s -I "$DASAR$jalur" | grep -i '^etag:' | cut -d' ' -f2- | tr -d '\r')
  if [ -n "$etag" ]; then
    kedua=$(curl -s -o /dev/null -w '%{http_code} %{size_download}' -H "If-None-Match: $etag" "$DASAR$jalur")
    echo "$jalur  ETag=$etag  → ulang dengan If-None-Match: status $kedua byte"
  else
    echo "$jalur  tanpa ETag"
  fi
done
