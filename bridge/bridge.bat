@echo off
REM Hotel Delfino - Print Bridge (Windows)
REM Doppio click su questo file per avviare il bridge.
REM Se Python non e installato, scaricalo da https://www.python.org/downloads/ (3.10+)

cd /d "%~dp0"
title Hotel Delfino - Print Bridge
echo.
echo ============================================
echo   Hotel Delfino - Print Bridge
 echo ============================================
echo.

python bridge.py
if errorlevel 1 (
  echo.
  echo Il bridge si e fermato con un errore.
  pause
)
