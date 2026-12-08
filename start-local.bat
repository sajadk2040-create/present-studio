@echo off
chcp 65001 >nul
REM Run Present Studio locally (Windows)
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install Node 20.19+ from https://nodejs.org
  pause
  exit /b 1
)

for /f "tokens=1 delims=." %%v in ('node -p "process.versions.node"') do set NODE_MAJOR=%%v
if %NODE_MAJOR% LSS 20 (
  echo Your Node version is too old. Node 20.19 or newer is required.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing dependencies, one time only...
  call npm install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

echo.
echo Present Studio is starting at: http://localhost:5173
echo Press Ctrl+C to stop.
echo.
call npm run dev
pause
