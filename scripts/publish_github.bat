@echo off
rem Puts the project on GitHub for the first time, then starts building the Windows, Mac and Linux versions.
rem First create an EMPTY repository on https://github.com/new (no README, no licence, no .gitignore).
setlocal
cd /d "%~dp0\.."

git --version >nul 2>&1
if errorlevel 1 (
  echo Git was not found. Install it from https://git-scm.com then run this script again.
  pause
  exit /b 1
)

for /f tokens^=2^ delims^=^" %%a in ('findstr /b /c:"VERSION = " barbu\__init__.py') do set "VERSION=%%a"
if "%VERSION%"=="" set /p VERSION=Version number (e.g. 1.0.0): 

if not exist .git (
  git init -b main || goto failed
)

git remote get-url origin >nul 2>&1
if not errorlevel 1 goto push
echo.
set /p REPOSITORY=GitHub repository address (e.g. https://github.com/MortalHammer92/Barbu_cardgame.git): 
git remote add origin %REPOSITORY% || goto failed

:push
git add . || goto failed
git commit -m "Barbu %VERSION%"
git push -u origin main || goto failed

git tag v%VERSION% 2>nul
git push origin v%VERSION% || goto failed

echo.
echo It is online! GitHub is now building the Windows, Mac and Linux versions (10 to 20 minutes).
echo Follow the progress in the repository's "Actions" tab, then get it from "Releases".
echo For the online version: Settings ^> Pages ^> Source: "GitHub Actions".
pause
exit /b 0

:failed
echo.
echo A step failed (see the message above).
pause
exit /b 1
