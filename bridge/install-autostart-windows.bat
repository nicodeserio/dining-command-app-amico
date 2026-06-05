@echo off
REM Configura l'avvio automatico del bridge quando si accende il PC.
REM Da eseguire UNA SOLA VOLTA come Amministratore.

set SCRIPT_DIR=%~dp0
set SHORTCUT_PATH=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\HotelDelfinoBridge.lnk

powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('%SHORTCUT_PATH%'); $s.TargetPath = '%SCRIPT_DIR%bridge.bat'; $s.WorkingDirectory = '%SCRIPT_DIR%'; $s.WindowStyle = 7; $s.Save()"

if exist "%SHORTCUT_PATH%" (
  echo OK - Avvio automatico configurato.
  echo Il bridge partira ad ogni accensione del PC.
) else (
  echo ERRORE - non sono riuscito a creare il collegamento di avvio.
)
pause
