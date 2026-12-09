@echo off
title CollabHub Launcher
echo ============================================
echo   Menjalankan CollabHub (Backend + Frontend)
echo ============================================
echo.

start "CollabHub Backend (Port 4000)" cmd /k "cd /d C:\laragon\www\Collabhub\server && node src/index.js"
start "CollabHub Frontend (Port 5173)" cmd /k "cd /d C:\laragon\www\Collabhub\client && npx.cmd vite --host --port 5173"

echo Menunggu server siap...
timeout /t 3 /nobreak >nul
start "" "http://localhost:5173"

echo.
echo CollabHub berjalan di http://localhost:5173
echo Untuk mematikan nanti, cukup tutup 2 jendela terminal (Backend & Frontend).
pause
