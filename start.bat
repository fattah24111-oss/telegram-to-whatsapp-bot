@echo off
:: Pindah ke direktori script ini berada
cd /d "%~dp0"

:loop
echo Memulai aplikasi...
npm start
echo Aplikasi berhenti. Memulai ulang dalam 3 detik...
timeout /t 3 /nobreak >nul
goto loop
