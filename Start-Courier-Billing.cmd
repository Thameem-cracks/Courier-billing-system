@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul || (echo Install Node.js first. & pause & exit /b 1)
if not exist ".local\mongo" mkdir ".local\mongo"
if not exist "server\.env" (echo Create server\.env using README.md. & pause & exit /b 1)

powershell -NoProfile -Command "if (Test-NetConnection 127.0.0.1 -Port 27029 -InformationLevel Quiet -WarningAction SilentlyContinue) { exit 0 } else { exit 1 }"
if errorlevel 1 (
  start "" /b "C:\Program Files\MongoDB\Server\8.3\bin\mongod.exe" --dbpath ".local\mongo" --bind_ip 127.0.0.1 --port 27029 --logpath ".local\mongo.log" --logappend
)

powershell -NoProfile -Command "if (Test-NetConnection 127.0.0.1 -Port 5000 -InformationLevel Quiet -WarningAction SilentlyContinue) { exit 0 } else { exit 1 }"
if errorlevel 1 (
  pushd server
  start "" /b node.exe src/index.js
  popd
)

powershell -NoProfile -Command "if (Test-NetConnection 127.0.0.1 -Port 5173 -InformationLevel Quiet -WarningAction SilentlyContinue) { exit 0 } else { exit 1 }"
if errorlevel 1 (
  pushd web
  start "" /b node.exe node_modules/vite/bin/vite.js --host 127.0.0.1 --strictPort
  popd
)

powershell -NoProfile -Command "$ready = $false; for ($i=0; $i -lt 15; $i++) { try { $health=Invoke-RestMethod 'http://127.0.0.1:5000/api/health' -TimeoutSec 2; $web=Invoke-WebRequest 'http://127.0.0.1:5173/' -UseBasicParsing -TimeoutSec 2; if ($health.database.status -eq 'CONNECTED' -and $web.StatusCode -eq 200) { $ready=$true; break } } catch {}; Start-Sleep -Seconds 1 }; if ($ready) { Start-Process 'http://127.0.0.1:5173/' } else { Write-Host 'Startup failed. Check the messages above and .local\mongo.log.'; exit 1 }"
echo Close this window when you finish testing.
pause
