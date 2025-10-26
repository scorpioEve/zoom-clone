@echo off
title Zoom Clone Production Startup

echo ========================================
echo    Starting Zoom Clone Production
echo ========================================

echo.
echo [1/4] Stopping existing processes...
pm2 stop all >nul 2>&1
pm2 delete all >nul 2>&1
taskkill /f /im node.exe >nul 2>&1
timeout /t 2 /nobreak >nul

echo [2/4] Starting PM2 instances...
pm2 start ecosystem.config.js

echo [3/4] Waiting for servers to start...
timeout /t 5 /nobreak >nul

echo [4/4] Starting Nginx...
cd /d C:\nginx
nginx -s stop >nul 2>&1
nginx.exe

echo.
echo ========================================
echo    🚀 Production Setup Complete!
echo ========================================
echo.
echo 📍 Access your application:
echo    http://localhost (via Nginx)
echo    http://localhost:3000 (direct)
echo.
echo ✅ Test API Health:
echo    http://localhost/api/health
echo    http://localhost:3000/api/health
echo.
echo Press any key to open the application...
pause >nul
start http://localhost