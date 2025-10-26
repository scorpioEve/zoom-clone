@echo off
echo Starting Zoom Clone with HTTPS for mobile devices...

echo Stopping existing processes...
taskkill /f /im node.exe >nul 2>&1
pm2 stop all >nul 2>&1
pm2 delete all >nul 2>&1

echo Starting server...
cd /d F:\zoom-clone\server
start npm run dev

echo Waiting for server to start...
timeout /t 5 /nobreak >nul

echo Starting ngrok tunnel...
ngrok http 3000

pause