# Rencana Arsipin IG

Status: 0.1.0-alpha.3; UI alpha.2 sudah live di GitHub Pages dan menurut Dimas sudah fix, Check hijau, alpha.3 fokus memperbaiki build APK, APK belum teruji live.
Tanggal: 2026-12-31

## Tujuan

Tools GUI untuk mengecek informasi dasar akun Instagram **publik** hanya dari username atau link akun, tanpa login, email, password, cookie, atau token pengguna. Akun private tidak diproses detailnya; tools hanya menampilkan status bahwa akun tersebut private/tidak bisa dicek.

Info target bila tersedia publik:

- Username, nama, foto profil, dan bio
- Jumlah post, follower, dan following
- Status private dan verified
- Kategori akun dan tautan eksternal
- Status hasil cek: ditemukan, private, tidak ditemukan, dibatasi, rate limit, atau gagal jaringan

Umur/tanggal pembuatan akun tidak dijanjikan. Field itu hanya ditampilkan bila sumber publik yang sah benar-benar menyediakannya; bila tidak, tampilkan "tidak tersedia" dan jangan menebak.

## Nama

Nama terpilih: **Arsipin IG** (`arsipin-ig`), dengan tagline "Cek profil publik, simpan sebagai kartu arsip." Ketersediaan nama repo bergantung username GitHub Dimas dan belum diperiksa.

## Fitur

### MVP

- Input fleksibel: `username`, `@username`, atau link akun seperti `https://www.instagram.com/username/`, termasuk link dengan parameter tambahan.
- Normalisasi dan validasi username sebelum request, supaya link post/reel/story tidak salah dianggap link akun.
- Kartu profil publik: foto profil, username, nama, bio, jumlah post/follower/following, verified, kategori/jenis akun, dan tautan eksternal bila tersedia.
- Status yang jelas untuk akun private, tidak ditemukan, dibatasi, rate limit, timeout, dan gagal jaringan.
- Waktu terakhir dicek.
- Tombol salin username, salin ringkasan, bagikan ringkasan teks, dan buka profil Instagram.
- Riwayat hasil cek lokal di perangkat, pencarian riwayat, hapus satu riwayat, dan hapus semua riwayat.
- Favorit/pin akun yang sering dicek.
- Ekspor riwayat ke JSON/CSV.
- Tema terang/gelap dan tampilan responsif untuk HP, laptop, dan STB.
- Web bisa dipasang sebagai PWA; APK menerima tempel link akun dan, bila memungkinkan, share link dari aplikasi lain.
- Tempel username/link di mana saja dalam aplikasi langsung dikenali.
- Bio inspector: tautan, mention, dan hashtag di bio dipisah untuk disalin/dibuka.
- Stempel kelengkapan data: field tersedia/tidak tersedia dan waktu cek, tanpa mengarang field kosong.
- Salin format khusus: teks biasa, baris CSV, Markdown, atau JSON.
- Jejak perubahan dasar sejak cek sebelumnya untuk username yang sama: selisih post/follower/following dan penanda nama/bio/link berubah, berdasarkan snapshot lokal.

### Menyusul setelah MVP terbukti

- `v0.2`: bandingkan dua akun publik, linimasa/sparkline snapshot, kartu hasil sebagai gambar mode Arsip/Struk/Poster, QR profil, dan impor riwayat.
- `v0.3`: koleksi/tag, catatan pribadi lokal, watchlist cek ulang manual dengan badge perubahan, mode privasi layar, sesi tanpa menyimpan riwayat, dan command palette desktop/STB.
- Anatomi username dapat masuk kapan saja karena murni lokal, tetapi bukan prioritas fungsi utama.

### Tidak termasuk

- Akun private, story, DM, daftar follower/following, email, nomor telepon, lokasi tersembunyi, atau data nonpublik lain.
- Umur/tanggal pembuatan akun dari tebakan.
- Analisis follower palsu, engagement rate, atau penilaian kualitas akun yang tidak bisa dibuktikan dari info dasar publik.
- Cek massal otomatis, proxy rotation, dan bypass rate limit/restricted.

## Rekomendasi bentuk

Satu repo GitHub dengan dua keluaran:

1. **Web/PWA di GitHub Pages (`github.io`)**
   - UI utama yang ringan dan bisa dibuka dari HP, laptop, atau STB.
   - Source web dipublikasikan dari repo.
   - Riwayat hasil cek disimpan lokal di browser perangkat pengguna.

2. **Aplikasi Android (APK) dibangun GitHub Actions**
   - Memakai UI yang sama agar tidak memelihara dua tampilan.
   - Actions membangun APK saat ada tag rilis, lalu APK dilampirkan ke GitHub Release atau disimpan sebagai artifact.
   - Versi aplikasi lebih leluasa melakukan request jaringan dibanding browser.

Opsional belakangan: helper lokal kecil untuk STB/desktop bila versi web membutuhkan perantara lokal. Ini bukan bagian MVP.

## Batas penting GitHub Pages

GitHub Pages hanya meng-host file statis. Ia tidak menjalankan backend, tidak menyimpan secret server, dan browser tetap tunduk pada aturan CORS. Karena itu versi `github.io` tidak boleh diasumsikan pasti bisa mengambil data Instagram langsung dari browser sebelum dibuktikan.

Konsekuensi desain:

- UI dan logika tampilan dibuat bersama.
- Pengambilan data dibuat sebagai adapter terpisah per platform: adapter web dan adapter Android.
- Bila adapter web terhalang CORS/sumber data, versi web tetap bisa menjadi UI/PWA dan pendamping, sedangkan fungsi cek penuh berjalan di APK atau helper lokal.
- Jangan memakai proxy publik acak, token tertanam di source, cookie, atau cara membypass login/private/restricted.
- Request dibuat seperlunya untuk satu username yang diminta pengguna, bukan scraping massal.

## Usulan teknologi

- UI: HTML, CSS, dan JavaScript ringan, dibuat sebagai PWA.
- Android: pembungkus aplikasi dari UI yang sama (mis. Capacitor) dengan jembatan request native seperlunya.
- Penyimpanan: lokal di perangkat (browser storage/IndexedDB untuk web; penyimpanan lokal aplikasi untuk Android).
- CI/CD: GitHub Actions untuk tes, deploy Pages, dan build APK.
- Rilis: semantic versioning, misalnya `v0.1.0`, `v0.2.0`.

Alasan: satu UI, update web cepat, APK tetap tersedia, dan tidak perlu server berbayar untuk MVP.

## Struktur repo usulan

```text
arsipin-ig/
  web/                  # UI/PWA untuk GitHub Pages
  android/              # proyek Android pembungkus UI
  docs/                 # rencana, keputusan, catatan rilis
  .github/workflows/
    pages.yml           # deploy web ke GitHub Pages
    android.yml         # build APK saat tag rilis
    check.yml           # tes/lint pada push dan pull request
  README.md
```

Nama repo: `arsipin-ig`.

## Alur GitHub

- Push ke branch utama: jalankan pemeriksaan dan deploy versi web ke GitHub Pages.
- Tag `vX.Y.Z`: jalankan build Android dan buat GitHub Release berisi APK serta catatan perubahan.
- Pull request: hanya pemeriksaan, tidak deploy dan tidak membuat rilis.
- Secret penandatanganan APK rilis, bila dipakai, disimpan di GitHub Secrets dan tidak pernah masuk repo.
- Untuk pemakaian pribadi, APK debug bisa dipakai pada tahap awal; APK release bertanda tangan disiapkan bila aplikasi mulai dibagikan.

Catatan repo publik/privat: GitHub Pages pada paket gratis umumnya memakai repo publik. Bila repo publik, seluruh source terlihat publik, jadi tidak boleh ada token, cookie, password, atau data pribadi di repo. Bila source harus privat, perlu dicek paket GitHub yang tersedia atau memakai jalur publikasi lain.

## Arah UI

Prinsip dari Dimas: UI dibahas sebelum dibangun, harus hidup dan responsif, animasi boleh kompleks, tetapi fungsi tidak boleh kalah. Tema tidak boleh pasaran, tidak boleh terasa seperti tema AI generik, dan tidak boleh AI slop.

### Tema terpilih: Arsip Foto / Indeks Profil

Dimas memilih tema A pada 2026-12-31. Seluruh UI hanya memakai ikon SVG atau gambar, tanpa emoji. Animasi website dibuat ringan tetapi tetap hidup.

Identitas visual seperti kartu indeks dan contact sheet di ruang arsip foto, bukan dashboard SaaS generik:

- Kertas hangat, tinta hitam kecokelatan, oranye sinyal, dan hijau zaitun sebagai aksen terbatas.
- Mode gelap seperti darkroom: arang hangat dan cahaya safelight oranye/merah, bukan hitam-biru neon.
- Grid indeks tipis, nomor urut, label mono, garis potong, dan stempel status `PUBLIC`, `PRIVATE`, `VERIFIED`, atau `NOT FOUND`.
- Hindari gradien ungu-biru, glassmorphism generik, kartu membulat seragam, ikon emoji, dan dekorasi sparkle/AI.
- Tipografi usulan: Archivo atau Libre Franklin untuk judul/UI dan IBM Plex Mono untuk label/angka teknis.
- Ikon usulan: Phosphor Icons, hanya subset SVG yang dipakai dan disimpan lokal agar ringan serta konsisten. Ikon status penting dibuat khusus bergaya stempel/indeks.

Alternatif Papan Informasi Stasiun dan Struk Thermal tidak dipakai sebagai tema utama; unsur struk hanya boleh muncul sebagai mode kartu hasil yang dibagikan.

### Animasi dan efek

Default website adalah animasi ringan: transisi pendek, scan halus, stempel, odometer, dan gerak elemen riwayat. Efek berat seperti parallax besar, blur bergerak, atau animasi latar terus-menerus tidak dipakai. Ikon dan gambar menjadi sumber kehidupan visual, bukan emoji.

- Input username/link hanya menampilkan ikon centang kecil saat valid, tanpa chip username/link hasil parsing.
- Saat cek berjalan: garis scan melewati bingkai foto, nomor indeks bergerak, dan status proses tampil seperti label arsip.
- Hasil masuk bertahap: foto terungkap, nama/bio muncul per baris, angka follower/following/post bergerak seperti odometer, lalu stempel status menghantam ringan dengan rotasi kecil.
- Kartu hasil punya tilt dan parallax sangat tipis mengikuti pointer di desktop; di sentuh diganti umpan balik tekan yang jelas.
- Riwayat ke detail memakai transisi elemen bersama untuk foto/username bila browser mendukung.
- Favorit dan pengurutan riwayat memakai animasi perpindahan posisi, bukan lompat tiba-tiba.
- Error private/tidak ditemukan memakai stempel merah dan getaran visual kecil; rate limit memakai label tunggu yang tenang.
- Teknologi animasi diutamakan CSS/WAAPI dan View Transitions; GSAP/Flip atau Motion hanya bila prototipe membuktikan perlu dan ukuran bundle tetap masuk akal.
- Semua animasi memakai transform/opacity, berhenti saat elemen tidak terlihat, dan tidak menghalangi input.
- Pengaturan intensitas animasi: Hidup, Normal, Tenang; menghormati `prefers-reduced-motion`.
- Mode hemat untuk STB/perangkat lemah: kurangi blur, bayangan besar, parallax, dan animasi latar.

### Responsif dan ukuran layar

- HP portrait: satu kolom, pencarian mudah dijangkau, navigasi bawah.
- HP landscape dan tablet kecil: dua panel, pencarian/riwayat di kiri dan hasil di kanan.
- Desktop/laptop: indeks riwayat, hasil utama, dan detail/snapshot bisa tampil berdampingan.
- STB/TV: fokus keyboard/remote harus terlihat jelas, target besar, dan navigasi D-pad masuk akal.
- Breakpoint berbasis ruang yang tersedia/container, bukan hanya lebar perangkat.
- Ukuran UI portrait dan landscape terpisah: Kecil, Normal, Besar.
- Kepadatan tampilan dan skala teks bisa diatur tanpa merusak layout.
- Safe-area, notch, keyboard virtual, dan orientasi berubah ditangani sejak prototipe.

### Fitur menarik yang jarang ada

Kandidat untuk dipilih, bukan semuanya masuk MVP:

- Snapshot diff: perubahan nama, bio, link, post, follower, dan following sejak cek sebelumnya.
- Linimasa mini dan sparkline dari snapshot lokal.
- Bandingkan dua akun publik berdampingan dengan rasio follower/following dan selisih angka.
- Bio inspector: tautan, mention, dan hashtag di bio dipisah agar bisa disalin/dibuka.
- Anatomi username: panjang, angka, titik, underscore, dan keterbacaan, tanpa menilai orangnya.
- Kelengkapan profil dan stempel kepercayaan data: field tersedia/tidak tersedia dan waktu cek.
- Format salin khusus: teks biasa, baris CSV, Markdown, atau JSON.
- Kartu hasil sebagai gambar dengan mode Arsip, Struk, atau Poster, plus QR menuju profil.
- Koleksi/tag dan catatan pribadi lokal per akun.
- Mode privasi layar: samarkan nama/angka untuk screenshot dan sesi tanpa menyimpan riwayat.
- Tempel link di mana saja dalam aplikasi langsung dikenali; Android/PWA menerima share link.
- Command palette dan shortcut keyboard untuk desktop/STB.
- Watchlist cek ulang manual dengan badge perubahan, tanpa scraping latar belakang.

## Tahapan pengerjaan

### Fase 0 - Bukti sumber data

Selesai bersyarat pada 2026-12-31. Laporan lengkap ada di `docs/FASE-0.md`.

- APK GO: halaman profil publik tanpa login/cookie/token mengembalikan Open Graph dan objek profil tertanam yang cukup untuk MVP.
- Web GitHub Pages cek langsung NO-GO untuk saat ini karena respons tidak membawa CORS yang mengizinkan browser membaca hasil fetch.
- Field terbukti: username, nama, foto, bio, private, verified, bio links, follower, following, dan post dari Open Graph.
- Kategori/jenis akun dan umur akun belum/tidak terbukti tersedia.
- Klasifikasi private dan rate limit belum diuji live; rate limit tidak boleh dipicu sengaja.

### Fase 1 - UI, web pendamping, dan fondasi APK

Dibangun pada 0.1.0-alpha.1: UI Arsip Foto, web pendamping dengan data contoh berlabel, riwayat lokal, favorit, ekspor/impor, bio inspector, kelengkapan data, jejak perubahan, parser fixture lokal, adapter CapacitorHttp, workflow Pages/Check/Android, dan paket source siap push. Web sudah live di GitHub Pages dan Check hijau. Pada 0.1.0-alpha.2 chip parsing dihapus, skala mobile dirapikan, highlight biru bawaan browser dihapus, dan jarak stempel/status diperbaiki. Build APK pertama gagal sebelum Gradle di `android-actions/setup-android@v3` karena default-nya meminta paket legacy `tools` yang sudah tidak disediakan Google. Pada 0.1.0-alpha.3 workflow memakai setup-android v4 dengan paket eksplisit `platform-tools`, `platforms;android-37.0`, dan `build-tools;36.0.0`. APK belum dibangun/dites live di HP fisik sampai Actions dijalankan lagi.

### Fase 2 - Adapter data

- Adapter Android untuk fungsi cek penuh.
- Adapter web diuji terpisah; hasil uji menentukan apakah web bisa cek langsung atau hanya pendamping.
- Normalisasi hasil ke satu format internal yang sama untuk kedua platform.
- Tangani private, tidak ditemukan, dibatasi, rate limit, timeout, dan respons tidak dikenal tanpa menebak isi profil.

### Fase 3 - Fitur pelengkap MVP

- Favorit/pin hasil cek.
- Ekspor riwayat ke JSON/CSV dan impor kembali bila perlu.
- Perbandingan sederhana dua hasil cek terakhir untuk username yang sama, bila datanya tersedia.
- Pengaturan tema dan ukuran tampilan seperlunya.

### Fase 4 - Rilis

- `v0.1.0`: web/PWA terpublikasi dan APK pertama dari GitHub Actions.
- Uji instalasi APK di HP fisik dan pembukaan web di HP/STB.
- Catatan rilis jujur memisahkan fitur yang terbukti jalan di web dan di APK.

## Di luar cakupan awal

- Login Instagram, cookie, token, atau akses akun pengguna.
- Melihat isi akun private, story, DM, daftar follower/following, atau data nonpublik lain.
- Scraping massal, cek banyak username otomatis, proxy rotation, atau bypass rate limit/restricted.
- Menampilkan umur akun dari tebakan.

## Keputusan

Sudah diputuskan Dimas pada 2026-12-31:

- Versi web GitHub Pages dan APK Android dari GitHub Actions dibuat keduanya.
- Akun yang bisa dicek harus akun publik.
- Input murni username atau link akun, tanpa cookie, email, dan password.
- Tema A Arsip Foto/Indeks Profil, hanya ikon SVG atau gambar tanpa emoji, dengan animasi website ringan.
- Nama aplikasi Arsipin IG dan nama repo `arsipin-ig`.
- Pembagian fitur v0.1 sampai v0.3 disetujui dan repo dibuat publik.
- APK menjadi versi cek penuh; web GitHub Pages menjadi pendamping untuk UI, riwayat, impor/ekspor, dan membuka profil.

Masih dibutuhkan:

1. Satu uji terkontrol klasifikasi akun private memakai username yang diketahui Dimas, hanya memeriksa status.
2. Hasil workflow Android APK dan tes APK satu akun publik di HP fisik.
