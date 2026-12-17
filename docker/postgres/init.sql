-- Dijalankan sekali saat volume basis data pertama kali dibuat.
-- Basis data uji terpisah agar uji integrasi/E2E tidak menyentuh data pengembangan.
CREATE DATABASE tera_test OWNER tera;
