@echo off
rem Builds the Windows installer on your PC: dist\Barbu-Setup-Windows.exe
rem Requires Python 3.10+ (python.org or uv) and Node.js for the tests (optional).
setlocal
cd /d "%~dp0\.."

rem The fake Microsoft Store python.exe answers "where python": really test Python.
python -c "import sys" >nul 2>&1
if errorlevel 1 (
  echo Python was not found. Install it from https://www.python.org then run this script again.
  pause
  exit /b 1
)

if not exist .venv\Scripts\python.exe (
  echo Creating the .venv environment...
  python -m venv .venv || goto failed
)
set "PY=.venv\Scripts\python.exe"
"%PY%" -m pip install --upgrade pip >nul
"%PY%" -m pip install -r requirements-dev.txt || goto failed

where node >nul 2>&1
if not errorlevel 1 (
  node --test "tests/*.test.js" || goto failed
)
"%PY%" -m pytest -q || goto failed
"%PY%" scripts\build.py || goto failed
echo.
echo Done! The installer is dist\Barbu-Setup-Windows.exe
pause
exit /b 0

:failed
echo.
echo A step failed (see the message above).
pause
exit /b 1
