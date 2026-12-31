@echo off
cd /d "%~dp0"
node host/server.ts %*
if errorlevel 1 pause
