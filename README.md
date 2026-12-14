# SaringASN (MVP v1.0)

Aplikasi web **cepat, ringan, dan gratis (tanpa login)** untuk mencari, menyaring, menyimpan, dan membandingkan formasi **CPNS & PPPK 2026** dengan data yang sudah dinormalisasi.

## Fitur Utama

- **Multi-Filter Pencarian:** Jenjang pendidikan (`S-1`, `D-IV`, `D-III`, `SMA`, `SMK`, `Profesi`, `S-2`), Jurusan dengan **autocomplete toleran typo** (*fuzzy search* + singkatan seperti `TI`, `SI`, `DKV`, `PWK`), Instansi, Kategori (`CPNS`/`PPPK`), dan Jenis Formasi (`Umum`, `Cumlaude`, `Disabilitas`, dll.).
- **Smart Filter Kota/Kabupaten (UPT Mapped):** Menyaring Provinsi & Kota/Kabupaten hasil ekstraksi nama unit kerja/UPT (contoh: memilih `Kota Semarang` otomatis memunculkan UPT pusat seperti `Kantor Imigrasi TPI Semarang`, `Kanwil Kemenkumham Jateng`, `BBWS Pemali Juana`, `RSUP Dr. Kariadi`). Dilengkapi *toggle* untuk menyertakan/mengecualikan formasi `"Penempatan Seluruh Indonesia"`.
- **Info Kuota & Rasio Persaingan:** Menampilkan kuota, jumlah pelamar (atau status `"Belum rilis"` jika belum tersedia), rasio persaingan (`1 : N`), dan indikator warna tingkat keketatan (Rendah / Sedang / Tinggi).
- **Filter & Sorting Gaji:** Slider & preset batas minimum gaji, serta pengurutan berdasarkan Relevansi, Gaji Tertinggi, Kuota Terbanyak, dan Rasio Persaingan Terendah.
- **Bandingkan Formasi (`/compare`):** Pilih 2–3 formasi melalui *floating bar* lalu bandingkan berdampingan dengan **highlight otomatis hijau** pada nilai terbaik (gaji tertinggi, kuota terbanyak, rasio terendah) dan tautan berbagi.
- **Bookmark Lokal (`localStorage`):** Simpan daftar incaran di Drawer **Tersimpan** tanpa perlu login, dengan tombol langsung masuk ke mode Bandingkan.
- **URL Search Params Sync:** Seluruh filter tersinkronisasi dengan URL sehingga tautan pencarian dapat langsung dibagikan.

## Menjalankan Lokal

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000). Aplikasi langsung memuat **30.695 formasi real resmi SSCASN BKN 2026** hasil ekstraksi dari `https://api-rekrutmen.bkn.go.id` yang tersimpan di `data/formations-sscasn-2026.json`.

## Memperbarui Data Real SSCASN 2026 (Python ETL)

```bash
python etl/scraper.py            # Scrape live dari api-rekrutmen.bkn.go.id -> data/formations-sscasn-2026.json
python etl/scraper.py --push     # Scrape live + bulk upsert langsung ke Supabase
```

## Integrasi Supabase (Opsional)

1. Jalankan skema & *indexing* pada [`supabase/schema.sql`](./supabase/schema.sql) di SQL Editor Supabase Anda.
2. Salin `.env.example` menjadi `.env.local` dan isi `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY`.
3. Jalankan `python etl/scraper.py --push`.
