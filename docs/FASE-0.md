# Arsipin IG - Laporan Fase 0

Tanggal uji: 2026-12-31
Status: selesai dengan keputusan bersyarat

## Ringkasan keputusan

- **APK Android: GO.** Satu request halaman profil publik tanpa login, email, password, cookie, atau token terbukti mengembalikan metadata profil yang cukup untuk MVP.
- **Web GitHub Pages cek langsung: NO-GO untuk saat ini.** Respons halaman profil tidak membawa header `Access-Control-Allow-Origin`, sehingga browser di `github.io` tidak bisa membaca hasil fetch lintas origin.
- **Web tetap dibuat** sebagai PWA/UI, riwayat lokal, impor/ekspor, dan pendamping. Fungsi cek penuh di web membutuhkan keputusan tambahan: helper lokal, endpoint perantara milik pengguna, atau menerima bahwa cek penuh hanya di APK.

## Cara uji

Uji dilakukan terbatas dan tanpa akun Dimas:

- Tanpa login, email, password, cookie, dan token.
- User-Agent jujur: `ArsipinIG/0.0-fase0 (public profile metadata check)`.
- Contoh akun publik organisasi: `nasa` dan `instagram`.
- Satu username karangan untuk melihat perilaku tidak ditemukan.
- Tidak menguji akun private milik pribadi dan tidak melakukan cek massal.
- Tidak memakai endpoint internal Instagram dan tidak membypass login/private/restricted.

## Hasil terbukti

Kedua akun publik organisasi membalas HTTP 200 dan metadata Open Graph:

- `og:title` memuat nama dan username.
- `og:description` memuat jumlah follower, following, dan post dalam format ringkas/terformat.
- `og:image` memuat URL foto profil.
- `og:url` memuat URL profil kanonis.

Contoh saat uji:

- NASA: `104M Followers, 96 Following, 5,075 Posts`.
- Instagram: `684M Followers, 192 Following, 8,695 Posts`.

Halaman yang sama juga memuat objek data profil tertanam untuk username yang diminta. Field yang ditemukan pada contoh NASA:

- `username`
- `full_name`
- `profile_pic_url`
- `is_private`
- `is_verified`
- `biography`
- `bio_links` termasuk judul dan URL tautan
- `follower_count`
- `following_count`

Ukuran respons contoh NASA sekitar 850 KB sesudah dibuka, atau sekitar 123 KB terkompresi gzip. Ini cukup ringan untuk satu cek yang diminta pengguna, tetapi tetap perlu cache dan tidak boleh diulang-ulang tanpa jeda.

## Batas dan ketidakpastian

- **Kategori/jenis akun belum terbukti.** Field kategori, business, creator, dan account type tidak ditemukan pada contoh uji.
- **Tautan eksternal** lebih tepat diperlakukan sebagai `bio_links`, bukan satu `external_url` yang selalu ada.
- **Jumlah post** terbukti dari Open Graph. Field `all_media_count` pada objek tertanam bernilai `null` pada contoh uji.
- **Angka antar permukaan bisa berbeda.** Pada contoh NASA, Open Graph menyebut following 96, sedangkan objek tertanam menyebut 92. Aplikasi harus memilih satu sumber utama, menampilkan waktu cek, dan tidak mengklaim angka sebagai kepastian mutlak.
- **Username tidak ditemukan** membalas HTTP 200 tanpa Open Graph profil. Karena itu status aman adalah "tidak ditemukan atau tidak tersedia", bukan memastikan akun benar-benar tidak ada.
- **Akun private belum diuji live.** Field `is_private` terbukti ada pada akun publik, tetapi klasifikasi private masih perlu satu uji terkontrol memakai username private yang memang diketahui Dimas dan hanya memeriksa statusnya, tanpa menampilkan detail.
- **Rate limit belum dipicu** dan memang tidak boleh dipicu sengaja. Aplikasi harus menangani HTTP 429, menghormati `Retry-After`, berhenti, dan memberi jeda.
- **Umur/tanggal pembuatan akun tidak tersedia** dari hasil uji.
- Struktur halaman dan objek tertanam bisa berubah sewaktu-waktu. Parser harus memvalidasi username hasil sama dengan username yang diminta dan gagal dengan status jelas bila struktur berubah.
- Ketentuan platform dapat membatasi akses otomatis. Arsipin IG harus tetap satu cek per tindakan pengguna, tanpa cek massal, proxy rotation, cookie, atau bypass, dan diberi keterangan tidak berafiliasi dengan Instagram/Meta.

## Rancangan adapter data MVP

1. Normalisasi input menjadi username.
2. Satu request ke halaman profil publik tanpa cookie/token.
3. Bila HTTP 429: status rate limit, hormati `Retry-After`, jangan retry otomatis beruntun.
4. Bila HTTP 401/403 atau halaman login/dibatasi: status dibatasi.
5. Cari objek profil tertanam dan validasi `username` cocok.
6. Bila `is_private=true`: buang detail profil dan tampilkan hanya status private/tidak bisa dicek.
7. Bila objek tidak ada dan Open Graph profil tidak ada: status tidak ditemukan atau tidak tersedia.
8. Ambil nama, foto, bio, verified, bio links, follower, dan following dari objek tertanam bila tersedia.
9. Ambil jumlah post dari Open Graph bila tersedia.
10. Simpan snapshot lokal beserta waktu cek dan sumber field yang tersedia/tidak tersedia.
11. Cache hasil per username selama 15-30 menit untuk mencegah request berulang yang tidak perlu; tombol cek ulang tetap menghormati cooldown bila rate limit.

## Keputusan yang dibutuhkan berikutnya

Pilih peran versi web:

1. **APK cek penuh, web pendamping.** Paling sederhana dan murni tanpa server. Web untuk UI, riwayat, impor/ekspor, dan membuka profil; cek langsung dari APK.
2. **Web + helper lokal.** Helper kecil berjalan di STB/desktop/Termux dan web memanggilnya. Lebih fleksibel, tetapi pemasangan dan izin jaringan lokal lebih rumit.
3. **Web + endpoint perantara.** Misalnya worker/server kecil milik Dimas. Web bisa cek langsung, tetapi ada layanan publik yang harus dibatasi dari penyalahgunaan dan tidak lagi murni lokal.
