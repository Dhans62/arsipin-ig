# Arsipin IG

Cek profil publik Instagram dari username atau link akun, simpan sebagai kartu arsip.

Arsipin IG hanya memproses akun publik, tanpa login, cookie, email, password, atau token. Akun private hanya ditampilkan statusnya. Versi yang sedang disiapkan adalah `0.1.0-alpha.3`.

## Dua versi, satu UI

- **APK Android: cek penuh.** Satu request halaman profil publik per tindakan pengguna melalui CapacitorHttp, dengan User-Agent jujur `ArsipinIG`. Hasil disimpan sebagai snapshot lokal.
- **Web GitHub Pages: pendamping.** Cek langsung tidak tersedia di browser karena halaman profil Instagram tidak memberi izin CORS untuk `github.io`. Versi web tidak memakai proxy publik dan tidak berpura-pura bisa fetch Instagram. Web tetap bisa mengelola riwayat lokal, favorit, impor/ekspor, salin format khusus, membuka profil, dan mencoba Mode data contoh yang berlabel jelas.

## Fitur alpha

- Input `username`, `@username`, atau link akun; link post, reel, dan story ditolak dengan pesan jelas.
- Tempel username/link di mana saja pada halaman web langsung dikenali.
- Kartu Arsip Foto/Indeks Profil: foto, nama, bio, post, follower, following, verified, bio links, stempel status, dan waktu cek.
- Bio inspector untuk tautan, mention, dan hashtag.
- Stempel kelengkapan data: field tersedia dan tidak tersedia ditampilkan apa adanya.
- Jejak perubahan dasar sejak snapshot sebelumnya untuk username yang sama.
- Riwayat lokal, pencarian, favorit/pin, hapus satu/semua.
- Ekspor JSON/CSV, impor JSON, salin ringkasan teks/CSV/Markdown/JSON, bagikan ringkasan.
- Tema kertas terang dan darkroom, animasi Hidup/Normal/Tenang, ukuran UI portrait dan landscape terpisah.
- Responsif untuk HP, tablet, desktop, dan STB/TV; fokus keyboard terlihat jelas.
- Ikon SVG saja, tanpa emoji.

Kategori akun dan umur akun tidak ditampilkan karena belum terbukti tersedia dari info publik pada Fase 0. Lihat [docs/FASE-0.md](docs/FASE-0.md) dan [docs/RENCANA.md](docs/RENCANA.md).

## Perubahan 0.1.0-alpha.3

- UI 0.1.0-alpha.2 sudah live di GitHub Pages dan menurut Dimas sudah fix.
- Workflow Android diperbaiki dari `android-actions/setup-android@v3` ke `v4`, karena default v3 meminta paket legacy `tools` yang sudah tidak disediakan Google dan membuat `sdkmanager` gagal sebelum build dimulai.
- Paket SDK dipasang eksplisit: `platform-tools`, `platforms;android-37.0`, dan `build-tools;36.0.0` sesuai compile/target SDK 37 dan AGP 9.4.1.
- Perilaku data tidak berubah: web Pages tetap pendamping tanpa data Instagram langsung karena CORS; cek penuh tetap di APK.

## Perubahan 0.1.0-alpha.2

- Chip username/link hasil parsing dihapus dari UI; input mulai kosong dan hanya menampilkan ikon centang kecil bila valid.
- Skala elemen dan teks mobile dirapikan agar proporsional di layar 320-430px tanpa overflow horizontal.
- Highlight biru bawaan browser saat elemen diketuk dihapus dan diganti umpan balik tekan sesuai tema.
- Jarak stempel/status kartu dirapikan agar tidak terpotong di tepi panel.

## Menjalankan web lokal

Butuh Node.js 24 atau lebih baru untuk tes. Webnya sendiri vanilla HTML/CSS/JS tanpa build step.

```bash
npm ci
npm test
npm run check
python3 -m http.server 4173 --directory web
```

Lalu buka `http://localhost:4173`.

## Android dan GitHub Actions

Proyek Android memakai Capacitor dengan UI yang sama dari folder `web/`.

- Push ke branch `main`: workflow Pages men-deploy folder `web/`.
- Push dan pull request: workflow Check menjalankan tes parser/input/ekspor-impor dan pemeriksaan file.
- Tag `v*` atau menjalankan workflow Android secara manual: GitHub Actions membangun APK debug, mengunggahnya sebagai artifact, dan pada tag melampirkannya ke GitHub Release.

APK alpha adalah APK debug untuk tes pribadi, belum APK release bertanda tangan dan belum teruji live di HP fisik.

## Privasi dan batas

- Tidak ada login, cookie, email, password, token, atau secret di source.
- Tidak ada server Arsipin IG dan tidak ada proxy publik.
- Riwayat dan pengaturan tersimpan lokal di perangkat pengguna.
- Satu cek per tindakan pengguna, dengan cache dan cooldown sesudah rate limit. Tidak ada cek massal, proxy rotation, atau bypass private/restricted.
- Struktur halaman publik Instagram bisa berubah; parser memvalidasi username dan status private sebelum detail ditampilkan.
- Arsipin IG tidak berafiliasi dengan Instagram atau Meta. Gunakan sesuai ketentuan platform dan hukum yang berlaku.

## Struktur repo

```text
arsipin-ig/
  web/                  UI/PWA vanilla untuk GitHub Pages dan Capacitor
  android/              proyek Android Capacitor
  docs/                 rencana dan laporan Fase 0
  tests/                tes Node dengan fixture lokal
  scripts/              pemeriksaan dasar repo
  .github/workflows/    check, pages, android
```
