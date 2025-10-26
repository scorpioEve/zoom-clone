@echo off
echo Fixing port 3000 conflict...

echo Stopping all Node.js processes...
taskkill /f /im node.exe >nul 2>&1

echo Stopping PM2 instances...
pm2 stop all >nul 2>&1
pm2 delete all >nul 2>&1

echo Checking port 3000...
netstat -ano | findstr :3000 >nul
if %errorlevel% equ 0 (
    echo Port 3000 is still in use. Killing processes...
    for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3000') do (
        taskkill /f /pid %%a >nul 2>&1
    )
) else (
    echo Port 3000 is free.
)

echo Waiting for cleanup...
timeout /t 2 /nobreak >nul

echo Starting server...
npm run dev

pause