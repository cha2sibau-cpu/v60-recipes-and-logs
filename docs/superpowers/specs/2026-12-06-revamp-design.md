# V60 Brew — Revamp UI/UX, timer, grinder

Tanggal: 2026-12-06 · Status: menunggu persetujuan

## Maksud & alasan

App sudah dipakai harian untuk pour-over. Pemilik baru membeli **1Zpresso Q Air** yang titik nolnya bergeser, dan selama menuang masih butuh stopwatch terpisah. Revamp ini membuat app jadi satu-satunya alat yang dipegang saat brew: setup → countdown → target tuang per tahap → catat draw-down → log. Tampilannya juga dibuat lebih modern, minimalis, dan responsif.

## Tujuan

1. UI baru bergaya **A · Editorial modern** (lihat mockup `.superpowers/brainstorm/*/content/visual-style.html`): putih, hitam, aksen oranye `#ff4d00`, angka tebal besar dengan tabular-nums, layout lebih lega, sudut sedikit membulat (~10px), hairline. Animasi halus dan ringan.
2. **Hanya mode panas.** Pilihan Hot/Iced, langkah jumlah es, aksen biru, dan logika es dihapus.
3. **Tab Grinder**: catat angka nol saat ini (tanpa satuan) dan riwayatnya.
4. **Grind saat brew diisi dalam klik dari nol.** App menampilkan "putar dial ke N" (N = klik + nol).
5. **Timer brew**: countdown 3-2-1 → stopwatch 0:00 → satu target besar "tuang sampai Y g · sebelum X" yang berganti otomatis saat batas waktu lewat → fase RELEASE/DRAW-DOWN → tap "Draw-down selesai" untuk mencatat waktu aktual.
6. **Ratio ditentukan di awal**: dose + ratio → total air → semua target gram diskalakan.
7. **Resep bisa ditambah, diduplikat, dan dihapus**, dengan tahap yang bisa ditandai "switch tutup" dan target grind opsional.
8. Memperbaiki bug dan alur yang ditemukan saat audit (lihat bagian *Perbaikan*).

## Bukan tujuan

- Aba-aba suara/getar dan hitung mundur ke pour berikutnya (pemilik memilih stopwatch + sorotan saja).
- Dark mode. App tetap selalu terang.
- Framework atau build step.
- Mengubah model sync (tetap satu blob, last-write-wins).

## Anti-tujuan (gagal walaupun "jalan")

- Data lama (resep, log, beans, sync) hilang atau rusak setelah update.
- Timer melenceng saat layar dikunci atau tab disembunyikan (harus berbasis timestamp, bukan menghitung tick).
- Animasi membuat app terasa berat di HP lama.
- Target di layar timer sulit dibaca sekilas sambil menuang.

## Batasan

- Tetap **satu file `index.html`**, vanilla HTML/CSS/JS, di-host di GitHub Pages, dengan PWA dan service worker network-first.
- Aturan keamanan yang ada tetap berlaku: tidak ada string dari user di dalam handler inline JS, dan `esc()` untuk semua output.
- localStorage tetap menjadi sumber kebenaran. Blob sync membawa semua key baru.

## Pendekatan (dipertimbangkan)

| | Pendekatan | Trade-off |
|---|---|---|
| **✔ 1** | **Rombak di tempat, tetap satu file** | Tanpa build; deploy, SW, dan offline tidak berubah. File tumbuh ke ±1.300 baris. **Dipilih pemilik.** |
| 2 | Pecah jadi index.html + app.css + app.js | Lebih rapi, tapi daftar cache SW berubah dan ada risiko versi campur selama satu reload. |
| 3 | Framework (Svelte/React + Vite) | Butuh build step dan deploy baru; berlebihan untuk app sebesar ini. |

## Keputusan pemilik

- Gaya **A**.
- Nol grinder ditulis angka saja. Grind brew diisi dalam **klik dari nol**, app menunjukkan angka dial.
- Timer: countdown 3-2-1, stopwatch, **satu target "Y g sebelum X"** yang berganti otomatis, tanda **switch tutup**, fase **release/draw-down**, lalu waktu draw-down aktual dicatat.
- Ratio dipilih di awal brew.
- Bisa menambah resep baru.

## Desain

### Navigasi
Tab bawah: **Brew · Resep · Beans · Grinder · Log**. Ikon diganti SVG garis tipis (bukan emoji) supaya konsisten. Tab bar memakai `env(safe-area-inset-bottom)` (meta viewport ditambah `viewport-fit=cover`).

### Model data

**Resep — key baru `v60_recipes_v3`**
```
{id, name, coffee, recTemp, grind: number|null,   // target klik dari nol (opsional)
 steps: [{g, by:'0:40', closed:false}],           // g kumulatif, "tuang sampai g sebelum by"
 drawdown: '3:30'}                                  // target selesai draw-down (teks m:ss)
```
- Ratio default resep = total (g tahap terakhir) / coffee.
- **Migrasi dari v2** (`pours[{time,g}]`, start-of-pour): tahap i dapat `by = pours[i+1].time`. Tahap terakhir dapat `by = stop` jika ada, kalau tidak dibiarkan kosong dan resep ditandai "perlu dicek" (badge di daftar resep). Key `v60_recipes_v2` tidak dihapus.
- Release/draw-down dimulai saat batas waktu tahap terakhir lewat.

**Grinder — key `v60_grinder_v1`**
```
{zero: 3, history: [{zero: 3, at: ISO}, ...]}   // terbaru di depan
```

**Log entry — field baru** (field lama tetap ada):
`grindClicks` (number|null), `grindZero` (number|null), `ratio`, `ddActual` (m:ss draw-down aktual), `at` (ISO). Entri lama dengan `grind` teks bebas dan `mode:'ice'` tetap ditampilkan apa adanya.

**Blob sync** `v:4` = `{recipes, log, beans, grinder}`. `pull()` menerima blob lama (tanpa grinder) tanpa error.

### Alur Brew
1. **Pilih resep**: daftar kartu (nama, dose, total, ratio, target draw-down).
2. **Setup**: dose, ratio (dropdown 1:12 – 1:18 tiap 0,5 + nilai default resep), total air dihitung langsung; suhu (dengan rekomendasi, suhu terakhir, dan catatan terakhir); beans; grind dalam klik dari nol (prefill dari resep atau log terakhir resep ini) dengan teks "putar dial ke **N** (nol: Z)". Jika nol belum diset, tampil tautan ke tab Grinder. Daftar tahap hasil skala tampil sebagai preview. Tombol besar **Mulai brew**.
3. **Countdown** 3-2-1, layar penuh, angka besar dengan animasi scale/fade.
4. **Timer** (layout mockup A): nama resep · dose · ratio; stopwatch besar; blok target "TUANG SAMPAI / Y g / sebelum X · +Δ g" dengan progress bar menuju batas waktu; badge **SWITCH TUTUP** jika `closed`; daftar tahap (yang lewat dicoret, yang aktif oranye). Saat batas waktu lewat, blok target crossfade ke tahap berikutnya.
5. Setelah tahap terakhir: blok berubah jadi **RELEASE** (jika ada tahap `closed`) atau **DRAW-DOWN**, dengan target draw-down resep. Tombol **Draw-down selesai** menghentikan stopwatch dan menyimpan `ddActual`.
6. **Ringkasan + log**: form log langsung terisi (resep, dose, ratio, total, suhu, beans, grind, draw-down aktual vs target), tinggal tambah catatan → Simpan. Tersedia juga **Batal brew** (dengan konfirmasi) selama timer berjalan.
- Waktu dihitung dari `performance.now()`/`Date.now()` saat start, bukan dari tick. Brew yang sedang berjalan disimpan di `localStorage` (`v60_active_brew_v1`) supaya reload atau pindah tab tidak menghapusnya.
- *Keputusanku:* Screen Wake Lock aktif selama countdown dan timer (jika didukung), supaya layar tidak mati di tengah tuang. Tanpa suara, tanpa getar.

### Resep
Daftar resep dengan tombol **＋ Resep baru**. Editor: nama, dose, suhu rekomendasi, target grind (opsional), target draw-down, tahap (gram kumulatif + "sebelum" m:ss + toggle switch tutup), tambah/hapus tahap, **Duplikat**, **Hapus** (dengan konfirmasi). Editor bekerja pada **salinan draf**; keluar tanpa Simpan akan meminta konfirmasi jika ada perubahan. Validasi: waktu m:ss naik berurutan, gram naik.

### Grinder
Judul "1Zpresso Q Air". Input **Nol saat ini** (angka bulat, boleh negatif) + Simpan → masuk ke riwayat dengan tanggal. Riwayat nol ditampilkan. Penjelasan singkat: grind di brew dan log selalu dalam klik dari nol.

### Beans
Sama seperti sekarang, dengan perbaikan: dedupe tidak membedakan huruf besar-kecil saat menambah, rename disimpan saat blur (bukan tiap ketikan) dan menolak nama kosong atau duplikat, hapus dengan konfirmasi.

### Log
Grup per beans tetap ada. Kartu entri menampilkan resep, ratio, total, suhu, grind ("17 klik · nol 3"), dan draw-down aktual vs target. Edit entri ditambah field grind (klik) dan draw-down aktual. Hapus dengan konfirmasi. Sync dan backup dipindah ke bagian bawah yang bisa dilipat ("Data & sync").

### Perbaikan (dari audit)
1. Pindah tab di tengah brew menghapus isian → state brew dipertahankan.
2. Hapus log/beans tanpa konfirmasi → tambah konfirmasi.
3. Export/import tidak membawa beans (dan grinder) → semua key ikut; import menerima backup lama.
4. Edit resep mengubah data live tanpa Simpan → editor pakai draf.
5. `addBean` membedakan huruf besar-kecil → pakai `beansKey`.
6. Tab bar tertutup home indicator → safe-area padding.
7. `pull()` saat kembali ke app bisa me-render ulang dan menghapus form yang sedang diisi → saat ada form/editor/brew aktif, render ulang ditunda sampai form ditutup.
8. `user-scalable=no` dihapus (aksesibilitas). Input tetap 16px supaya iOS tidak auto-zoom.

### Gerak & responsif
- Hanya transisi CSS `opacity`/`transform` (dipercepat GPU), 150–220 ms, ease-out: fade/slide antar layar, crossfade target, scale countdown, feedback `:active` pada tombol. Semua dimatikan di bawah `prefers-reduced-motion`.
- *Keputusanku tentang "responsif":* (a) terasa cepat, karena setiap tap langsung memberi feedback visual; (b) layout menyesuaikan, yaitu kolom tengah maksimal ~560px di layar lebar dan angka timer menyesuaikan dengan `clamp()`.

### Aset
`icon-iced.png` dan `icon-hot.png` tidak dipakai lagi. Keduanya dihapus dari halaman dan dari daftar cache SW. *Keputusanku:* file `icon-iced.png` dihapus dari repo, sedangkan `icon-hot.png` dibiarkan di repo tapi tidak dipakai. Versi SW dinaikkan ke `v2` supaya cache lama dibersihkan.

## Diserahkan ke pembangun
Nama kelas, struktur fungsi, ikon SVG persis, dan teks mikro di luar yang tertulis di sini.
