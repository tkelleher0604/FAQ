@echo off
title FAQ demo (keep this window open; close it to stop)
cd /d "%~dp0"
node --version >nul 2>&1
if errorlevel 1 goto nonode
node demo\start.js
if errorlevel 1 pause
exit /b

:nonode
echo.
echo   The demo needs Node.js 18 or later: https://nodejs.org
echo   For the model it uses Claude Code, installed and signed in.
echo.
pause
