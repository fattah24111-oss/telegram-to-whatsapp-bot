# Telegram to WhatsApp Bot Forwarder

Aplikasi ringan berbasis Node.js yang meneruskan pesan dari Telegram Bot langsung ke nomor WhatsApp Pribadi atau Grup menggunakan `@whiskeysockets/baileys` yang efisien.

Aplikasi ini dilengkapi dengan **Web Dashboard** untuk mempermudah konfigurasi token dan monitoring status forwarding secara real-time.

## Fitur
- 🚀 Ringan dan cepat (tanpa menggunakan browser Puppeteer yang berat).
- ⚙️ Dashboard konfigurasi berbasis web (Port 1990).
- 📲 QR Code otomatis muncul di web dashboard.
- ✨ Real-time forwarding animation di dashboard (melihat data mengalir secara visual).
- ✅ Tombol Test Bot untuk menguji koneksi WhatsApp langsung dari web.
- 🔄 Auto-restart dan handal menangani sesi terputus/logout.

## Prasyarat
- Server Linux (Ubuntu/Debian) atau Windows.
- Node.js versi 18 atau 20.
- Akun Telegram (untuk membuat bot via [@BotFather](https://t.me/botfather)).
- Nomor WhatsApp aktif.

## Cara Install dan Deploy di Server Ubuntu

### Cara 1: Menggunakan Script Deploy Otomatis (Rekomendasi)
Kami sudah menyediakan script instalasi otomatis untuk Linux/Ubuntu.

1. Clone repositori ini di server Anda:
   ```bash
   git clone https://github.com/fattah24111-oss/telegram-to-whatsapp-bot.git
   cd telegram-to-whatsapp-bot
   ```
2. Beri izin eksekusi dan jalankan deploy script:
   ```bash
   chmod +x deploy.sh
   sudo ./deploy.sh
   ```
3. Script akan otomatis menginstall Node.js, NPM, library yang dibutuhkan, serta menyetel service systemd agar aplikasi berjalan di background 24/7.
4. Buka browser dan akses dashboard: `http://<IP_SERVER>:1990`
5. Isi Token Telegram dan Nomor WA, simpan, lalu lakukan scan QR Code WhatsApp.

### Cara 2: Install Manual di Windows / Linux (Menggunakan PM2)
Jika Anda menggunakan Windows atau ingin menggunakan PM2:
1. Pastikan Node.js terinstall.
2. Install dependency:
   ```bash
   npm install
   ```
3. Install PM2 secara global:
   ```bash
   npm install -g pm2
   ```
4. Jalankan aplikasi:
   ```bash
   pm2 start start.bat --name tg-wa-bot  # Untuk Windows
   pm2 start start.sh --name tg-wa-bot   # Untuk Linux
   ```
5. Simpan list PM2:
   ```bash
   pm2 save
   ```

## Struktur File Penting
- `index.js`: Logic utama aplikasi, server Express, dan WhatsApp Socket.
- `public/`: Direktori dashboard web (HTML, CSS, JS).
- `.env`: Menyimpan Token Telegram dan Nomor Target WA (akan otomatis dibuat saat Anda menyimpan config via dashboard).
- `auth_info/`: Folder sesi WhatsApp.

## Lisensi
MIT License
