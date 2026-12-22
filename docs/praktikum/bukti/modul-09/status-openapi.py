# Status yang didokumentasikan per operasi di docs/api/openapi.yaml, lalu dicocokkan dengan status yang diuji (DT9 §4).
# Daftar "diuji" disalin tangan dari nama uji di tests/integrasi/api.test.ts (api-test-verbose.txt); 500 pada
# GET /api/v1/kunci berasal dari curl-db-mati.txt (basis data tidak terjangkau).
import sys, yaml
spec = yaml.safe_load(open(sys.argv[1], encoding="utf-8"))
diuji = {
    ("post", "/api/v1/kegiatan"): ["201", "400", "401", "403", "413", "415", "422"],
    ("get", "/api/v1/kegiatan"): ["200", "401"],
    ("patch", "/api/v1/kegiatan/{id}"): ["200", "404", "422"],
    ("delete", "/api/v1/kegiatan/{id}"): ["204", "404", "409"],
    ("post", "/api/v1/kegiatan/{id}/sertifikat"): ["201", "403", "404"],
    ("post", "/api/v1/sertifikat/{id}/notifikasi"): ["200", "502"],
    ("patch", "/api/v1/sertifikat/{id}"): ["200"],
    ("post", "/api/v1/sertifikat/{id}/cabut"): ["200", "409"],
    ("get", "/api/v1/sertifikat/{id}"): ["200", "404"],
    ("get", "/api/v1/verifikasi/{kode}"): ["200", "400", "404"],
    ("post", "/api/v1/verifikasi"): ["200", "400"],
    ("get", "/api/v1/kunci"): ["200", "500"],
    ("post", "/api/v1/kunci/rotasi"): ["201", "401", "403"],
    ("post", "/api/v1/kunci/{kid}/cabut"): ["200", "404", "409", "422"],
    ("get", "/api/health"): ["200", "503"],
}
print("metode\tjalur\tstatus di openapi.yaml\tstatus yang diuji\ttidak terdokumentasi")
for (m, p), uji in diuji.items():
    doc = sorted(spec["paths"][p][m]["responses"].keys())
    kurang = [s for s in uji if s not in doc]
    print(f"{m.upper()}\t{p}\t{','.join(doc)}\t{','.join(uji)}\t{','.join(kurang) or '-'}")
