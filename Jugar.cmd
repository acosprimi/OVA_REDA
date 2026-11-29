@echo off
setlocal
cd /d "%~dp0"
where python >nul 2>&1
if errorlevel 1 (
  echo Para servir la compilacion usa Python 3 o consulta PROTOTIPO-V7.md.
  pause
  exit /b 1
)
echo Abre http://127.0.0.1:4173 en tu navegador.
echo Para detener el servidor pulsa Ctrl+C.
python -m http.server 4173 --bind 127.0.0.1 --directory dist
if errorlevel 1 pause
