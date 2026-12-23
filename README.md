# 📊 Jejak Uang

> **Aplikasi Pencatat Keuangan Pribadi (PWA)** yang simpel, cepat, dan bisa berjalan tanpa internet.

![Jejak Uang Banner](https://github.com/DhamarPutra/JejakUang/blob/main/assets/img/home.png?raw=true)

Aplikasi ini dibuat dengan **React, TypeScript, React Context dan localStorage**. Fokus utama aplikasi ini adalah kemudahan penggunaan (mobile-first), kecepatan, dan privasi data.

---

## 🌟 Fitur Unggulan

### 1. Pencatatan Transaksi
- **Pemasukan & Pengeluaran**: Catat arus kas Anda dengan cepat.
- **Support Keterangan**: Tambahkan catatan untuk setiap transaksi.
- **Prediksi Saldo**: Tandai transaksi sebagai "akan datang" untuk melihat estimasi saldo di masa depan.
- **Offline First**: Setelah aplikasi pertama kali dimuat dan cache selesai, data finansial dapat dibuat, dibaca, diedit, serta dihapus tanpa internet. Data tersimpan langsung di localStorage, dengan backup JSON untuk pemindahan perangkat.

### 2. Manajemen Alokasi (Dompet)
- **Multi-Akun**: Kelola saldo terpisah untuk Cash, Bank (BCA, SeaBank), E-Wallet (GoPay), dan lainnya.
- **Custom Alokasi**: Tambah atau hapus jenis dompet/alokasi sesuai kebutuhan Anda via menu Settings.
- **[BARU] Fitur Investasi**:
  - Catat pembelian investasi (Dompet -> Investasi).
  - Catat pencairan investasi (Investasi -> Dompet).
  - Monitoring saldo investasi terpisah.

### 3. Laporan & Analitik
- **Grafik Interaktif**: Visualisasikan tren pemasukan, pengeluaran, dan sisa saldo harian.
- **Ringkasan Saldo**: Lihat total aset dan sisa saldo per akun secara real-time.
- **Filter Canggih**: Filter berdasarkan tanggal, tipe transaksi, dan periode.
- **Tags & Pie Chart**: Kategorikan pengeluaran, kelola tag sendiri, dan tampilkan persentase serta nominal per kategori.

### Rencana & Financial Intelligence

- **Financial Goals**: Kelola target tabungan, kontribusi, penarikan dan progres tanpa mencatat kontribusi sebagai pengeluaran.
- **Subs/Bills Manager**: Kelola tagihan bulanan atau tahunan. Tanggal saat rutinitas pertama dicatat menjadi tanggal jatuh tempo acuan. Pembayaran yang dicatat memperbarui saldo dan jadwal berikutnya.
- **Financial Intelligence**: Health Score, Spending Insight, Lifestyle Inflation dan asisten tanya jawab bahasa Indonesia berjalan di Web Worker menggunakan perhitungan, model statistik dan classifier Naive Bayes buatan sendiri. Data keuangan tidak dikirim ke API pihak ketiga.
- **Backup**: Ekspor dan impor JSON mencakup transaksi, akun, tags, goals, bills, pembayaran dan pembelajaran asisten. Format penyimpanan lama dimigrasikan di perangkat.

### 4. Kritik & Saran [BARU]
- **Feedback Langsung**: Kirim masukan, kritik, atau saran pengembangan langsung dari aplikasi.
- **Telegram Integration**: Pesan Anda akan terkirim otomatis ke developer.

### 5. Privasi & Keamanan
- **Mode Privasi**: Sembunyikan nominal saldo dengan satu klik (icon mata).
- **Lokal**: Data Anda milik Anda. Tidak ada data yang dikirim ke server pihak ketiga selain feedback yang Anda kirimkan sadar.

---

## 📷 Galeri Aplikasi

| 🏠 Home Dashboard | 📊 Laporan & Grafik |
|-------------------|---------------------|
| ![Home Page](https://github.com/DhamarPutra/JejakUang/blob/main/assets/img/home.png?raw=true) | ![Laporan Page](https://github.com/DhamarPutra/JejakUang/blob/main/assets/img/home.png?raw=true) |

| ➕ Tambah Transaksi | ⚙️ Pengaturan |
|---------------------|---------------|
| ![Tambah Page](https://github.com/DhamarPutra/JejakUang/blob/main/assets/img/tambah.png?raw=true) | ![Settings Page](https://github.com/DhamarPutra/JejakUang/blob/main/assets/img/settings.png?raw=true) |

| 💬 Kritik & Saran | |
|-------------------|---|
| ![Kritik & Saran Page](https://github.com/DhamarPutra/JejakUang/blob/main/assets/img/kritik-saran.png?raw=true) | |

---

## 📱 Cara Install (PWA)

Aplikasi ini dapat diinstal langsung ke HP Anda tanpa melalui Play Store (lebih ringan & hemat memori).

1. Buka [https://dhamarputra.github.io/JejakUang/](https://dhamarputra.github.io/JejakUang/) di **Google Chrome** (Android) atau **Safari** (iOS).
2. Tunggu prompt **"Add to Home Screen"** atau buka menu browser (titik tiga / tombol share).
3. Pilih **"Install App"** atau **"Tambah ke Layar Utama"**.
4. Aplikasi akan muncul di menu HP Anda dan bisa dijalankan layaknya aplikasi native beneran!

---

## 🛠️ Teknologi

Project ini dibangun dengan cinta menggunakan:

- **React 19** + **TypeScript**: Untuk UI yang responsif dan kode yang aman.
- **Vite**: Build tool super cepat.
- **React Context + localStorage**: Penyimpanan finansial lokal dan state React.
- **Recharts**: Library grafik yang cantik.
- **PWA (Vite Plugin PWA)**: Kemampuan offline dan instalasi.
- **CSS Modules / Custom CSS**: Desain mobile-first yang presisi.

Detail pengembangan dan uji penerimaan: [PLAN.md](PLAN.md). Jalankan `npm run test:finance`, `npm run lint` dan `npm run build` untuk verifikasi.

---

## 👨‍💻 Developer

**Dhamar Putra Pangestu**  
*Mahasiswa Teknik Informatika, Universitas Pamulang*

- 📧 Email: [damarputra0191@gmail.com](mailto:damarputra0191@gmail.com)
- 🐙 GitHub: [github.com/dhamarputra](https://github.com/dhamarputra)

---

## 📜 Lisensi

MIT License © 2025 Dhamar Putra Pangestu.  
*Free to use and modify for educational purposes.*
