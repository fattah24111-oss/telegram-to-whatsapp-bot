#!/bin/bash
# Pindah ke direktori script ini berada
cd "$(dirname "$0")"

# Jalankan bot dalam loop agar otomatis restart jika exit/crash
while true; do
    npm start
    echo "Aplikasi berhenti. Memulai ulang dalam 3 detik (Tekan Ctrl+C untuk berhenti)..."
    sleep 3
done
