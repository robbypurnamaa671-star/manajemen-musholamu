# Manajemen Musholamu

Aplikasi Android offline untuk pengurus, takmir, bendahara, dan relawan mushola: kas dan laporan keuangan, donatur dan infak, inventaris, jadwal petugas, agenda kegiatan, data pengurus, pemeliharaan fasilitas, serta dokumen dan catatan.

Tanpa login, tanpa backend, tanpa API eksternal, tanpa izin internet. Semua data tersimpan di HP.

## Stack

- React 19 + TypeScript, Vite 8, Tailwind CSS 4
- react-router (HashRouter, agar rute berjalan dari server lokal Capacitor)
- lucide-react (ikon)
- Capacitor 8: `@capacitor/app` (tombol kembali Android, pause/resume untuk kunci PIN), `@capacitor/splash-screen`, `@capacitor/filesystem` + `@capacitor/share` (ekspor PDF/CSV/JSON dan berbagi), `SystemBars` bawaan core (status bar dan safe area)
- PDF dibuat sendiri (`src/lib/pdf.ts`, Helvetica bawaan PDF), grafik SVG ditulis tangan. Tidak ada library PDF, grafik, state, form, atau UI tambahan, dan tidak memakai TanStack.

## Menjalankan dan membangun

```bash
npm install
npm run dev            # pratinjau browser di http://localhost:5173
npm test               # 22 unit test (Vitest): saldo, laporan, periode, validasi, duplikasi, pencarian, penyimpanan, PDF, CSV
npm run build          # type-check + bundle produksi di dist/
npm run android:sync   # build lalu salin ke proyek Android
npm run android:open   # buka di Android Studio
```

Di Android Studio: tunggu Gradle sync, lalu **Run** ke HP/emulator, atau **Build > Generate Signed App Bundle / APK**. Butuh JDK 21 dan Android SDK 36 (bawaan Capacitor 8: minSdk 24, target/compile 36). appId: `id.musholamu.app` (ganti di `capacitor.config.ts` dan `android/app/build.gradle` sebelum rilis jika perlu).

Uji end-to-end (butuh Chrome):

```bash
npm run build && npx vite preview --port 4173 &
node scripts/smoke-test.mjs http://localhost:4173/ ./screenshots
```

60 pemeriksaan di layar ukuran HP: onboarding dan saldo awal, pemasukan/pengeluaran, validasi nominal nol/kosong, peringatan transaksi ganda, donasi bernama dan anonim, edit/hapus/urungkan transaksi dengan saldo yang ikut berubah, pencarian dan filter, ekspor CSV, laporan bulanan/harian/kategori, ekspor PDF dan CSV laporan, inventaris (tambah, jumlah, kondisi, perawatan, riwayat, filter, hapus), pengurus, jadwal petugas mingguan berulang dan kalender, kegiatan dengan biaya terkait dan tandai selesai, pemeliharaan dengan biaya ke kas, catatan penting, persistensi setelah reload, cadangan JSON/hapus semua/pulihkan, file cadangan tidak valid, pemulihan data rusak, PIN (hash, salah, benar, matikan), tema gelap, lebar 320/412/768 px tanpa geser horizontal, semua tombol berlabel, tanpa error console.

## Fitur

| Menu | Isi |
|---|---|
| Beranda | Saldo kas, pemasukan/pengeluaran bulan ini, 6 akses cepat, jumlah inventaris, pemeliharaan terbuka, kegiatan terdekat, jadwal petugas berikutnya (bisa dicentang), aktivitas terbaru |
| Keuangan | Saldo total dan bulan berjalan, grafik 6 bulan, riwayat per tanggal, filter jenis/waktu/rentang tanggal/kategori, pencarian (keterangan, sumber, donatur, nominal), detail, ubah, salin, hapus dengan urungkan, ekspor CSV |
| Laporan | Harian, mingguan, bulanan, tahunan, rentang tanggal, per kategori. Saldo awal, pemasukan, pengeluaran, saldo akhir, rekap kategori, rincian. Ekspor PDF (dengan kolom saldo berjalan dan tanda tangan ketua & bendahara), CSV, dan ringkasan teks untuk grup WhatsApp |
| Inventaris | Ringkasan per kondisi, cari, filter kategori dan kondisi, contoh cepat, ubah jumlah +/−, catatan perawatan, riwayat perubahan otomatis |
| Kegiatan | Agenda mendatang, sudah lewat belum ditandai, riwayat; tandai selesai dengan catatan hasil; batal; catat biaya kegiatan ke kas. Tab Jadwal petugas: tampilan mingguan dan kalender bulanan, pilih waktu sholat, ulangi tiap pekan 4/8/12 pekan, centang terlaksana, hapus satu atau seluruh seri |
| Pengurus | Direktori, cari, filter jabatan, aktif/nonaktif, tombol telepon, jadwal tugas tiap orang. Hanya nama dan jabatan yang wajib |
| Lainnya | Donatur & infak, pemeliharaan fasilitas, dokumen & catatan, riwayat aktivitas, pengaturan, cadangan & pemulihan, tentang & privasi |

## Aturan keuangan

- Semua nominal bilangan bulat Rupiah; nol, negatif, dan pecahan ditolak.
- Saldo tidak pernah disimpan. Selalu dihitung ulang dari transaksi yang ada (`src/lib/finance.ts`), sehingga ubah dan hapus langsung memperbarui saldo, laporan, dan beranda.
- Saldo awal laporan = semua transaksi sebelum periode. Saldo akhir = saldo awal + pemasukan − pengeluaran. Minggu dimulai Senin; batas bulan memakai tanggal kalender lokal.
- Simpan memakai ID unik (upsert), jadi tekan ganda tidak menggandakan transaksi. Transaksi yang sama persis (jenis, nominal, tanggal, kategori, keterangan, sumber) memunculkan konfirmasi.
- Donasi adalah transaksi pemasukan biasa dengan info donatur (jenis, anonim, nama), jadi selalu ikut saldo dan laporan. Biaya kegiatan dan pemeliharaan juga transaksi biasa yang diberi tautan.
- Kategori bawaan tidak bisa dihapus. Kategori tambahan hanya bisa dihapus jika belum dipakai.

## Penyimpanan dan privasi

- Data utama: satu dokumen JSON di localStorage (`musholamu:data`) plus salinan cermin; data rusak dipulihkan dari salinan cermin. Semua data yang dibaca atau diimpor divalidasi dan diperbaiki (`sanitize`).
- IndexedDB: titik pemulihan harian otomatis (7 terakhir) dan salinan sebelum setiap pemulihan.
- Cadangan JSON berisi seluruh data kecuali PIN; impor mengganti seluruh data setelah konfirmasi. Ada opsi hapus seluruh data (dua kali konfirmasi).
- PIN 4–6 angka disimpan sebagai hash PBKDF2-SHA256 bergaram, tidak pernah sebagai teks. Aplikasi terkunci saat dibuka dan setelah ditinggal (langsung/1/5/30 menit). Aplikasi menjelaskan dengan jujur bahwa PIN **tidak mengenkripsi** data.
- Android: izin INTERNET dihapus, `allowBackup=false` dan aturan ekstraksi data mengecualikan semuanya (data tidak ikut cadangan Google), izin penyimpanan hanya untuk Android 10 ke bawah. Tidak ada notifikasi, iklan, atau pelacak.

## Struktur

```
src/
  App.tsx                 rute, navigasi bawah, tombol kembali Android, tema, kunci PIN, cadangan harian
  components/             TxSheet (form transaksi & donasi), ItemForm, DutyForm, ActivityForm, PersonForm,
                          MaintenanceForm, LockScreen, Onboarding, charts, TxRow, Logo, ui
  lib/
    types.ts              model data
    defaults.ts           kategori, jabatan, jenis petugas, kondisi, status
    finance.ts            SEMUA perhitungan uang: saldo, periode, laporan, validasi, duplikasi, filter
    money.ts, date.ts     format Rupiah, tanggal lokal
    storage.ts            localStorage, validasi/perbaikan, ekspor/impor
    snapshots.ts          titik pemulihan IndexedDB
    store.ts              store global, autosave, aksi
    pdf.ts                penulis PDF kecil
    reportExport.ts       laporan PDF, CSV, teks
    pin.ts                hash PIN
    share.ts              simpan/bagikan file (Android share sheet / unduhan browser)
  pages/                  satu file per layar
scripts/                  smoke-test.mjs, render-resources.mjs
resources/                sumber ikon dan splash (@capacitor/assets)
```

## Catatan

- APK belum dibangun di lingkungan ini karena Android SDK tidak bisa diunduh di sini. Proyek `android/` sudah dibuat dan disinkronkan, siap dibuka di Android Studio.
- File PDF/CSV/JSON di Android disalin ke `Documents/Musholamu/` (bila perangkat mengizinkan) lalu lembar berbagi dibuka untuk WhatsApp, Drive, email, atau printer.
- Ikon adaptif dan splash dibuat dari `resources/` dengan `npx @capacitor/assets generate --android`.
