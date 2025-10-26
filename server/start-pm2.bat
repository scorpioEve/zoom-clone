@echo off
echo Stopping any existing processes...
pm2 stop all >nul 2>&1
pm2 delete all >nul 2>&1
taskkill /f /im node.exe >nul 2>&1

echo Starting Zoom Clone with PM2...
pm2 start ecosystem.config.js

echo.
echo ✅ PM2 instances started!
echo 📊 Check status: pm2 status
echo 📝 View logs: pm2 logs
echo 🛑 Stop: pm2 stop all
echo.
pause