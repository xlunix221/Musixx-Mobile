@echo off
chcp 65001 > NUL
cd /d "%~dp0"
echo ==========================================================
echo   MusiXX Mobile (Expo) - Podglad na telefonie (iOS/Android)
echo ==========================================================
echo.
echo Zeskanuj kod QR aplikacja Expo Go (Android) lub Aparatem (iPhone).
echo Uwaga: pierwszy raz zainstaluj "Expo Go" z App Store / Google Play.
echo.
call npx expo start --clear
pause
