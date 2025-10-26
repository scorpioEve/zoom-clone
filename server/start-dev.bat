@echo off
echo Stopping any existing processes...
pm2 stop all >nul 2>&1
pm2 delete all >nul 2>&1
taskkill /f /im node.exe >nul 2>&1

echo Starting Zoom Clone in development mode...
node server.js
