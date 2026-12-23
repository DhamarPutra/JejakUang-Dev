# Rencana Pengembangan JejakUang

## Tujuan

JejakUang berkembang dari pencatat transaksi menjadi aplikasi pengelola keuangan pribadi yang menyediakan pengelompokan pengeluaran, target tabungan, pengelolaan tagihan, dan analisis finansial personal. Seluruh fungsi utama berjalan offline dalam browser/PWA, dengan data pengguna tersimpan lokal dan Financial Intelligence dikembangkan sendiri.

## Kondisi proyek saat ini

| Area | Kondisi |
|---|---|
| Transaksi | Pemasukan, pengeluaran, transfer antar alokasi, transaksi terencana, soft delete dan restore sudah tersedia. Belum ada edit transaksi. |
| Penyimpanan | React Context menggunakan dua key localStorage. Penyimpanan ditunda 500 ms sehingga perubahan terakhir berpotensi hilang bila aplikasi ditutup terlalu cepat. |
| Tagihan rutin | `AllocationItem.routineAmount` membuat transaksi pengeluaran otomatis tanggal 15 setiap bulan. Belum ada menu pengelolaan tagihan, tanggal jatuh tempo individual, atau status pembayaran. |
| Analitik | Grafik arus kas menggunakan Recharts dan kalkulasi dari transaksi lokal. |
| PWA | Ada service worker manual dan service worker hasil Vite PWA. Penanganan cache dan navigasi offline perlu disatukan agar semua halaman dapat dibuka offline setelah instalasi/pemuatan awal. |
| Backup | Ekspor dan impor JSON hanya mencakup transaksi dan alokasi. |
| Form tambah | Setelah transaksi berhasil, hanya nominal dan keterangan yang direset. |

## Fase 1. Fondasi data dan perbaikan bug

Prioritas tertinggi karena semua fungsi baru bergantung pada transaksi yang konsisten.

### 1.1 Reset formulir setelah simpan

- Tanggal kembali ke hari ini.
- Tipe transaksi kembali ke Pemasukan.
- Alokasi kembali ke Dompet atau akun aktif pertama jika Dompet sudah tidak tersedia.
- Alokasi asal dan tujuan transfer kembali ke pilihan awal.
- Nominal dan keterangan dikosongkan.
- Checkbox Akan datang kembali tidak dicentang.
- Tag pilihan kembali kosong atau Lainnya.
- Reset hanya setelah penyimpanan transaksi berhasil. Jika validasi atau penyimpanan gagal, input tetap tersedia agar pengguna dapat memperbaikinya.

### 1.2 CRUD offline dan integritas transaksi

- Lengkapi create, read, update, delete/restore untuk transaksi dan alokasi.
- Gunakan satu lapisan penyimpanan lokal berversi untuk seluruh data finansial. Migrasikan `keuangan_txns_v1` dan `keuangan_alokasi_v1` sambil menjaga data lama.
- Simpan snapshot baru ke localStorage secara langsung sebelum menampilkan pesan berhasil. Hilangkan jeda penyimpanan 500 ms.
- Validasi struktur data saat membaca/impor, serta tangani penyimpanan penuh atau JSON rusak.
- Transaksi transfer harus dibuat, diedit, dikonfirmasi, dan dihapus sebagai pasangan yang memakai `transferId` yang sama. Keduanya disimpan dalam satu perubahan data.
- Transfer internal dikecualikan dari pemasukan/pengeluaran riil, pie chart, rasio tabungan, dan model analitik, namun tetap memengaruhi saldo masing-masing akun.
- Gunakan revisi data dan sinkronisasi perubahan antartab. Serialisasi penulisan dengan Web Locks bila tersedia, dengan fallback yang menolak konflik berdasarkan revisi.
- Pindahkan aturan pembayaran rutin keluar dari efek alokasi lama dan gunakan ID kejadian unik agar tagihan yang dibayar atau dihapus tidak muncul ulang sebagai transaksi duplikat.
- Perluas ekspor/impor JSON agar mencakup transaksi, akun, tag, goals, bills, riwayat pembayaran, serta versi data. Backup lama tetap dapat dibaca.
- Gunakan satu service worker produksi dengan precache seluruh halaman, chunk JavaScript, CSS, ikon, dan Financial Intelligence. Siapkan navigation fallback ke app shell di base path `/JejakUang/`. Semua halaman harus bisa dibuka dan direload tanpa internet setelah cache awal selesai.

**Kriteria selesai:** buat, baca, edit, hapus/restore dan konfirmasi transaksi offline; reload atau tutup aplikasi segera setelah simpan tanpa kehilangan data; transfer selalu lengkap; impor/ekspor lokal dan migrasi data lama berhasil.

## Fase 2. Tags dan pie chart pengeluaran

### Fitur

- Tag bawaan: Makanan, Hobi, Tagihan, Transportasi, Lainnya.
- Pengguna dapat menambah, mengubah nama dan warna, serta mengarsipkan tag sendiri.
- Saat mencatat transaksi, pengguna memilih satu tag utama. Tag utama memungkinkan pie chart membagi nominal tanpa hitung ganda.
- Transaksi lama yang tidak mempunyai tag ditampilkan sebagai Lainnya sampai dikategorikan ulang.
- Menu Laporan menampilkan pie/donut chart pengeluaran, daftar nominal dan persentase per tag, periode mingguan/bulanan/tahunan/kustom, serta filter akun.
- Mengklik irisan atau nama tag menampilkan daftar transaksi terkait.
- Chart menggunakan transaksi pengeluaran aktual. Transaksi terencana dapat diperlihatkan melalui mode prediksi terpisah.

### Model data

```ts
Tag {
  id: string
  name: string
  color: string
  archived: boolean
}

Txn {
  // properti lama
  tagId?: string
  transferId?: string
}
```

**Kriteria selesai:** total seluruh irisan sama dengan total pengeluaran eksternal pada filter yang sama, tag dan transaksi dapat diedit offline, dan tag historis tetap terbaca ketika diarsipkan.

## Fase 3. Financial Goals

### Fitur

- Buat target dengan nama, nominal, tanggal target opsional, dan akun sumber dana.
- Tambah atau tarik dana target secara manual, lihat histori kontribusi, ubah detail target, dan arsipkan target.
- Tampilkan nominal tersimpan, persentase progres, jumlah kekurangan, serta estimasi waktu tercapai menggunakan kontribusi historis apabila datanya cukup.
- Pengguna dapat menandai target tercapai ketika nominal terkumpul mencukupi.

### Contoh yang diminta

| Item | Nilai |
|---|---:|
| Target | Upgrade Mini PC |
| Nominal target | Rp 700.000 |
| Sudah disisihkan (contoh) | Rp 250.000 |
| Kekurangan | Rp 450.000 |
| Progres | 35,7% |

Dana yang disisihkan tetap bagian dari aset pengguna. Goal berfungsi sebagai dana yang diperuntukkan bagi tujuan tertentu, bukan sebagai pengeluaran baru. Saldo tersedia untuk dibelanjakan dihitung setelah mengurangi dana goal yang masih aktif.

### Model data

```ts
Goal {
  id: string
  name: string
  targetAmount: number
  targetDate?: string
  accountId: string
  status: "active" | "completed" | "archived"
}

GoalContribution {
  id: string
  goalId: string
  amount: number
  type: "deposit" | "withdraw"
  date: string
}
```

**Kriteria selesai:** kontribusi memperbarui progres dan saldo tersedia tanpa menurunkan total aset; penarikan, edit, dan arsip goal menjaga riwayat dan tidak menghitung dana dua kali.

## Fase 4. Subs/Bills Manager

Fitur ini mengembangkan mekanisme nominal rutin di Settings menjadi pengelola tagihan tersendiri.

### Fitur

- Tambah tagihan dan langganan dengan nama, nominal, akun pembayaran, tanggal jatuh tempo, frekuensi bulanan/tahunan, dan tag.
- Daftar tagihan berikutnya, jatuh tempo hari ini, terlambat, lunas, dan dijeda.
- Ringkasan total tagihan bulanan dan tahunan serta histori pembayaran.
- Tombol Bayar membuat satu transaksi pengeluaran aktual. Jadwal berikutnya otomatis mengikuti frekuensi.
- Edit, pause, aktifkan kembali dan arsipkan tagihan.
- Tagihan mendatang dapat masuk prediksi saldo tanpa mengurangi saldo aktual sebelum pembayaran dicatat.
- Tanggal rutinitas pertama kali dicatat menjadi tanggal acuan jatuh tempo. Untuk nominal rutin lama, gunakan tanggal awal yang tersimpan atau transaksi rutin paling awal yang diketahui. Bila histori tidak tersedia, gunakan tanggal migrasi. Akun lama dan histori transaksi tetap dipertahankan.
- Deteksi kejadian jatuh tempo saat aplikasi dibuka. Perhitungkan tanggal 29–31 pada bulan yang lebih pendek.

### Model data

```ts
Bill {
  id: string
  name: string
  amount: number
  accountId: string
  tagId?: string
  nextDueDate: string
  frequency: "monthly" | "yearly"
  status: "active" | "paused" | "archived"
}

BillPayment {
  id: string
  billId: string
  dueDate: string
  transactionId?: string
  status: "pending" | "paid" | "skipped"
}
```

**Kriteria selesai:** satu kejadian tagihan hanya membuat satu transaksi walau pengguna menekan Bayar dua kali atau reload; tagihan terlambat dan bulanan tetap konsisten offline; perubahan tagihan tidak mengubah histori pembayaran.

## Fase 5. Financial Intelligence mandiri

Financial Intelligence dibangun sebagai mesin analisis TypeScript milik proyek yang berjalan di perangkat pengguna. Tidak memakai API AI, model bahasa pihak ketiga, layanan cloud, pengiriman data transaksi, atau ketergantungan pada koneksi internet. Gunakan Web Worker agar training/prediksi lokal tidak menghambat UI. Model ringan memakai histori pengguna masing-masing dan dapat dibangun ulang dari localStorage.

### 5.1 Financial Health Score

Skor 0–100 bersifat indikator internal JejakUang dengan komponen yang transparan. Bobot awal yang diusulkan:

| Indikator | Bobot |
|---|---:|
| Arus kas dan rasio tabungan | 30 |
| Kemampuan menutup pengeluaran rutin dari pemasukan | 25 |
| Cadangan saldo tersedia dibanding pengeluaran | 20 |
| Ketepatan pembayaran tagihan | 15 |
| Konsistensi pengeluaran | 10 |

Setiap komponen memiliki formula yang terdokumentasi, alasan skor dan data yang mendasarinya. Komponen yang belum memiliki data memadai ditampilkan sebagai belum tersedia. Tampilkan cakupan data dan hitung skor sementara dari komponen valid, atau sembunyikan skor jika data inti tidak mencukupi. Bobot dapat dievaluasi menggunakan data sintetis dan histori pengguna tanpa menyatakan skor sebagai penilaian kredit.

### 5.2 Spending Insight

- Analisis pengeluaran terbesar, perubahan per tag, proporsi pengeluaran rutin versus fleksibel, dan pola harian/mingguan.
- Deteksi pengeluaran tidak biasa menggunakan median historis per kategori dan Median Absolute Deviation (MAD) jika jumlah transaksi mencukupi.
- Gunakan Exponentially Weighted Moving Average (EWMA) untuk mempelajari pengeluaran reguler dan membuat prakiraan jangka pendek.
- Tampilkan angka pembanding, periode, dan alasan setiap temuan. Jika histori masih sedikit, tampilkan ringkasan aktual dan status data belum cukup.

### 5.3 Lifestyle Inflation

- Kelompokkan pemasukan aktual serta pengeluaran fleksibel per bulan lengkap dan bandingkan periode yang setara.
- Mulai analisis tren setelah minimal tiga bulan lengkap. Bandingkan tren pertumbuhan pendapatan dan pengeluaran diskresioner menggunakan regresi linear sederhana.
- Tampilkan perubahan nominal dan persentase, rasio pengeluaran terhadap pemasukan, dan kategori dengan pertumbuhan tertinggi.
- Sinyal kenaikan gaya hidup muncul saat pengeluaran fleksibel meningkat relatif terhadap pendapatan secara persisten. Tandai sebagai indikasi karena data transaksi saja tidak menjelaskan seluruh penyebab kenaikan.
- Pisahkan transaksi rutin, transfer internal, transaksi terencana, dan pengeluaran sekali waktu agar kesimpulan tidak bias.

### 5.4 AI Financial Assistant

Versi awal berupa asisten tanya jawab finansial berbahasa Indonesia dengan Natural Language Processing mandiri, berjalan di browser.

Alur kerja:

1. Tokenisasi, normalisasi kata, dan pengenalan periode, tag, akun, nominal serta nama goal dari pertanyaan.
2. Klasifikasi intent dengan Multinomial Naive Bayes buatan sendiri, dilatih dari contoh pertanyaan Indonesia yang ditulis khusus untuk domain JejakUang. Contoh pertanyaan dan bobot model dapat dibundel bersama aplikasi.
3. Ekstraksi parameter pertanyaan dan jalankan fungsi analitik lokal yang sesuai, membaca snapshot data pengguna.
4. Susun jawaban Indonesia dari hasil perhitungan dengan nominal, periode, dan detail transaksi pendukung yang relevan. Jejak perhitungan dapat dibuka melalui tautan filter Laporan.
5. Jika intent ambigu atau confidence berada di bawah ambang yang dikalibrasi pada contoh uji, minta pengguna memperjelas pertanyaannya.
6. Simpan koreksi intent pengguna secara lokal jika diberikan; evaluasi lalu perbarui classifier personal secara bertahap. Model spending dan tren dilatih ulang dari transaksi aktual ketika data berubah.

Contoh pertanyaan yang ditargetkan:

- Berapa pengeluaran makanan bulan ini?
- Tagihan apa yang jatuh tempo minggu ini?
- Kenapa Financial Health Score bulan ini turun?
- Target Upgrade Mini PC kurang berapa lagi?
- Pengeluaran apa yang meningkat dibanding bulan lalu?
- Dengan rata-rata kontribusi terakhir, kapan target gue tercapai?

Versi pertama mengutamakan pemahaman pertanyaan dalam ruang lingkup keuangan dan akurasi angka. Model NLP lokal ini memberikan respons percakapan terstruktur berdasarkan kalkulasi, sehingga pembuatan hasil yang menyerupai percakapan bebas LLM dapat dievaluasi sebagai tahap pengembangan terpisah.

### Perangkat lunak Financial Intelligence

| Modul | Fungsi |
|---|---|
| `src/finance/metrics.ts` | Agregasi transaksi, periode, saldo tersedia, rasio dan indikator skor. |
| `src/finance/models/` | Statistik, anomaly detection, EWMA, regresi dan Naive Bayes. |
| `src/finance/assistant/` | Tokenisasi, ekstraksi parameter, klasifikasi intent, eksekusi pertanyaan dan format jawaban. |
| `src/finance/intelligence.worker.ts` | Training/prediksi lokal secara asinkron dengan Web Worker. |
| `src/finance/fixtures/` | Pertanyaan uji dan kasus sintetis untuk validasi model sendiri. |

**Kriteria selesai:** insight dan skor dapat dijelaskan, pertanyaan yang didukung menghasilkan angka identik dengan laporan, model belajar dari histori pengguna masing-masing, data sedikit ditangani secara eksplisit, dan fitur bekerja saat browser dalam mode offline tanpa memanggil endpoint eksternal.

## Fase 6. Struktur menu dan UI

Pertahankan tema terang biru dan navigasi mobile-first.

| Menu | Isi |
|---|---|
| Home | Saldo aktual, prediksi, pemasukan/pengeluaran, alokasi, ringkasan goal, tagihan terdekat, akses Financial Intelligence. |
| Laporan | Histori transaksi, pencarian dan filter, tag, pie chart dan grafik tren. |
| Tambah | Input transaksi, tag, transaksi terencana dan transfer. |
| Rencana | Dua tab Financial Goals dan Subs/Bills Manager. |
| Settings | Akun/alokasi, pengelolaan tag, backup dan preferensi. |

Financial Intelligence tersedia dari Home dan Laporan melalui route `/JejakUang/insight`. Halaman ini memiliki Health Score, Spending Insight, Lifestyle Inflation dan Financial Assistant. Menu Rencana memiliki route `/JejakUang/rencana`, dengan halaman detail goal dan bill yang dapat diakses offline.

## Urutan implementasi

| Tahap | Prioritas | Deliverable |
|---|---|---|
| 1 | P0 | Reset form, CRUD offline, penyimpanan v2, transfer atomik, PWA dan backup. |
| 2 | P1 | Tags, filter transaksi, pie chart dan migrasi kategori. |
| 3 | P1 | Financial Goals dan riwayat kontribusi. |
| 4 | P1 | Subs/Bills Manager dan migrasi nominal rutin. |
| 5A | P2 | Health Score dan Spending Insight. |
| 5B | P2 | Lifestyle Inflation dan model tren. |
| 5C | P2 | Financial Assistant dengan NLP dan machine learning mandiri. |
| 6 | P2 | Integrasi menu, pengujian menyeluruh dan penyempurnaan UX. |

## Pengujian penerimaan

- [ ] Data v1 lama berhasil dimigrasi dan saldo historis sesuai, tanpa transaksi rutin duplikat.
- [ ] Semua parameter form kembali ke nilai awal setelah simpan berhasil.
- [ ] Semua operasi CRUD finansial berhasil dalam mode offline, termasuk reload setiap route dan pembukaan ulang PWA.
- [ ] Perpindahan akun tidak mengubah total pemasukan/pengeluaran eksternal.
- [ ] Persentase pie chart sesuai dengan pengeluaran aktual pada periode dan filter yang dipilih.
- [ ] Goal Rp 700.000 memperbarui progres dan saldo tersedia sesuai kontribusi.
- [ ] Pembayaran tagihan tidak ganda dan riwayat pembayaran tetap tersedia setelah edit/arsip.
- [ ] Backup seluruh data dan pemulihan berhasil, termasuk format backup lama.
- [ ] Nilai Financial Health Score dan Spending Insight dapat direproduksi dari data lokal.
- [ ] Lifestyle Inflation mengabaikan bulan belum lengkap dan menampilkan status histori tidak memadai.
- [ ] Financial Assistant diuji dengan set pertanyaan Indonesia yang ditahan dari training; intent, parameter dan nominal jawaban diverifikasi terpisah.
- [ ] Financial Intelligence tidak melakukan permintaan jaringan pada training, inference, atau tanya jawab.
- [ ] Mobile dan desktop diuji, termasuk keadaan kosong, keyboard, serta cache offline setelah update PWA.

Rencana ini mencakup fitur dan perbaikan bug yang diminta. Implementasi selesai per tahap setelah kriteria penerimaan tahap tersebut terpenuhi.

## Verifikasi implementasi

- Build TypeScript dan PWA berhasil dengan Vite 7.3.8 yang kompatibel dengan plugin React dan PWA proyek.
- Uji unit mencakup migrasi tagihan dan transfer, tanggal bulanan/tahunan termasuk tanggal 29–31, target tabungan, validasi backup, statistik dan classifier NLP Indonesia.
- Pengujian browser produksi dilakukan pada port lokal khusus yang kemudian dihentikan. Setelah server mati, halaman Tambah direload dan transaksi dibuat, diedit, dihapus serta dipulihkan. Pie chart mengikuti perubahan nominal. Akun, tag, goal Rp700.000, kontribusi Rp250.000, tagihan rutin, pembayaran dan transfer dibuat offline. Tanggal rutin 22 Desember menghasilkan jadwal selanjutnya 22 Januari. Saldo aktual dan saldo tersedia tetap sesuai.
- Financial Assistant menjawab pengeluaran Rp60.000 dan kekurangan target Rp450.000 dari data uji setelah server mati, termasuk sesudah reload halaman Insight. Worker model tercakup dalam precache PWA.
- Ekspor dan impor backup JSON lengkap berhasil saat server tidak berjalan. Pengujian menggunakan data sintetis terisolasi.
- Feedback pengembang yang dikirim melalui Telegram tetap memerlukan internet. Seluruh operasi dan analisis finansial berjalan lokal.
