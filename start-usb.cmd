@echo off
setlocal
cd /d "%~dp0"
set "DESK_IP=127.0.0.1"
set "DESK_PORT=8743"
set "ADB=%USERPROFILE%\AppData\Local\Android\Sdk\platform-tools\adb.exe"
if defined ANDROID_HOME set "ADB=%ANDROID_HOME%\platform-tools\adb.exe"
if not exist "%ADB%" exit /b 1
if not exist data\usb-device.txt (
 if not exist data mkdir data
 "%ADB%" -d get-serialno > data\usb-candidate.txt
 if errorlevel 1 (
  echo Connect one USB debugging device and authorize this PC first.
  exit /b 1
 )
 copy /y data\usb-candidate.txt data\usb-device.txt >nul
)
powershell.exe -NoProfile -Command "if(Get-NetTCPConnection -State Listen -LocalAddress 127.0.0.1 -LocalPort 8743 -ErrorAction SilentlyContinue){exit 0}else{exit 1}"
if not errorlevel 1 (
 echo USB companion is already running. It restores the connection automatically.
 exit /b 0
)
node host/server.ts %*
