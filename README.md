# SKINLOG — Personal Skincare Tracker Website

SKINLOG adalah **website responsif**, bukan aplikasi yang harus dipasang. Pengguna cukup membuka URL website melalui browser di HP atau komputer.

## Fitur

- Profil pengguna: nama lengkap, tanggal lahir, sapaan opsional, dan waktu akses terakhir.
- Profil kulit: jenis kulit, sensitivitas, area berminyak, jenis jerawat, concern, target, produk yang dipakai, dan catatan reaksi.
- Rekomendasi otomatis: basic skincare pagi/malam, satu bahan aktif opsional sesuai prioritas, jadwal mingguan, dan catatan keamanan.
- Checklist pagi/malam yang berubah sesuai hari dan tersimpan berdasarkan tanggal.
- Kalender bulanan dengan penanda target tercapai, progres parsial, dan statistik konsistensi.
- Skin check-in untuk mencatat tingkat jerawat, minyak, kusam, sensitivitas, dan catatan.
- AI Skin Coach memakai OpenAI Responses API melalui serverless function Vercel; tanpa API key, website tetap memakai panduan lokal.
- Export backup JSON dan reset data browser.

## Publikasikan agar menjadi website online

1. Buat akun Vercel di <https://vercel.com/signup>.
2. Buat repository GitHub baru dan unggah seluruh isi folder project ini.
3. Di Vercel pilih **Add New → Project**, lalu import repository tersebut.
4. Gunakan Framework Preset **Other**, Root Directory `./`, dan tanpa Build Command.
5. Klik **Deploy**. Vercel akan memberikan URL publik berakhiran `vercel.app`.
6. Untuk mengaktifkan AI, buka **Project → Settings → Environment Variables**. Tambahkan:
   - `OPENAI_API_KEY` = API key dari OpenAI Platform.
   - `OPENAI_MODEL` = `gpt-6.2-sol` (atau model API yang tersedia pada akun).
7. Setelah menyimpan environment variables, lakukan **Redeploy** agar konfigurasi berlaku.

Vercel menjalankan file dalam folder `api/` sebagai serverless functions dan melayani file HTML/CSS/JavaScript sebagai website. API key hanya berada di server, bukan browser.

## Penyimpanan dan akun

- Profil, checklist, dan check-in disimpan di `localStorage` browser pada perangkat yang digunakan.
- Data tetap ada ketika pengguna membuka website kembali di browser/perangkat yang sama, selama data browser tidak dihapus.
- Data **tidak otomatis tersinkron antarperangkat atau antarbrowser**. Sinkronisasi lintas perangkat memerlukan database dan sistem akun, yang belum termasuk pada versi ini.
- Website ini belum memiliki login/password multi-user. Waktu login yang ditampilkan adalah waktu website terakhir dibuka pada browser tersebut, bukan autentikasi akun.
- Saat AI aktif, pertanyaan dan ringkasan profil kulit yang diperlukan dikirim ke serverless function lalu ke OpenAI API. Jangan masukkan data pribadi yang tidak diperlukan ke percakapan AI.

## Pratinjau lokal

Buka `index.html` langsung di browser untuk melihat tampilan dan mencoba fitur tracker lokal. Endpoint AI hanya tersedia setelah website di-deploy ke Vercel atau dijalankan menggunakan Vercel CLI.

## Keamanan dan batasan

- Jangan pernah memasukkan API key ke `index.html`, `app.js`, atau repository publik.
- Endpoint AI membatasi panjang permintaan dan menerapkan rate limit sederhana per-instance. Untuk website publik berskala besar, tambahkan rate limit persisten atau proteksi tambahan di platform hosting.
- Website tidak menyimpan data ke server selain ketika permintaan AI dikirim. Data profil, checklist, dan jurnal disimpan di browser.
- Rekomendasi skincare bersifat edukasi umum, bukan diagnosis atau pengganti konsultasi dokter kulit. Uji produk baru pada area kecil sesuai petunjuk, perkenalkan satu bahan aktif pada satu waktu, hentikan bila muncul iritasi bermakna, dan cari evaluasi medis untuk jerawat besar/dalam/nyeri, jaringan parut, pembengkakan, reaksi alergi berat, atau keluhan menetap.
