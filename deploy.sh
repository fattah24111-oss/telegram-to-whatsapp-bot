#!/bin/bash

# Pastikan script dijalankan sebagai root (atau dengan sudo)
if [ "$EUID" -ne 0 ]; then 
  echo "Harap jalankan script ini menggunakan sudo atau sebagai root."
  exit 1
fi

echo "Memulai proses instalasi Telegram-to-WhatsApp Bot..."

# Pindah ke direktori script ini berada
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$DIR"

# Cek apakah Node.js dan npm sudah terinstall
if ! command -v npm &> /dev/null
then
    echo "Node.js dan npm belum terinstall. Menginstall Node.js v20..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs
fi

echo "Menginstall dependencies (npm install)..."
npm install

echo "Menyiapkan service systemd..."

# Update WorkingDirectory di file service sesuai path saat ini
sed -i "s|^WorkingDirectory=.*|WorkingDirectory=$DIR|g" tg-wa-bot.service

# Update ExecStart jika lokasi npm berbeda
NPM_PATH=$(which npm)
sed -i "s|^ExecStart=.*|ExecStart=$NPM_PATH start|g" tg-wa-bot.service

cp tg-wa-bot.service /etc/systemd/system/

echo "Mengaktifkan dan menjalankan service..."
systemctl daemon-reload
systemctl enable tg-wa-bot
systemctl restart tg-wa-bot

echo "Selesai! Aplikasi berhasil di-deploy."
echo "Silakan cek status service dengan perintah: sudo systemctl status tg-wa-bot"
echo "Atau buka dashboard di http://<ip_server>:1990"
