@echo off
echo === ZOOM CLONE STATUS ===
echo.

echo [PM2 Status]
pm2 status

echo.
echo [Nginx Status]
tasklist /fi "imagename eq nginx.exe" 2>nul | findstr /C:"nginx.exe" >nul && echo ✅ Nginx is running || echo ❌ Nginx is not running

echo.
echo [Port Check]
netstat -ano | findstr ":3000" >nul && echo ✅ Port 3000 is in use || echo ❌ Port 3000 is free

echo.
echo [Quick API Test]
curl -s http://localhost:3000/api/health >nul && echo ✅ Direct API access working || echo ❌ Direct API not working
curl -s http://localhost/api/health >nul && echo ✅ Nginx proxy working || echo ❌ Nginx proxy not working

echo.
echo 📍 Application URLs:
echo    Main: http://localhost
echo    Direct: http://localhost:3000
echo    API Health: http://localhost/api/health
echo.
pause@echo off
echo === ZOOM CLONE STATUS ===
echo.

echo [PM2 Status]
pm2 status

echo.
echo [Nginx Status]
tasklist /fi "imagename eq nginx.exe" 2>nul | findstr /C:"nginx.exe" >nul && echo ✅ Nginx is running || echo ❌ Nginx is not running

echo.
echo [Port Check]
netstat -ano | findstr ":3000" >nul && echo ✅ Port 3000 is in use || echo ❌ Port 3000 is free

echo.
echo [Quick API Test]
curl -s http://localhost:3000/api/health >nul && echo ✅ Direct API access working || echo ❌ Direct API not working
curl -s http://localhost/api/health >nul && echo ✅ Nginx proxy working || echo ❌ Nginx proxy not working

echo.
echo 📍 Application URLs:
echo    Main: http://localhost
echo    Direct: http://localhost:3000
echo    API Health: http://localhost/api/health
echo.
pause