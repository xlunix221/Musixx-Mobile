@echo off
chcp 65001 > NUL
cd /d "%~dp0"

:MENU
cls
echo ==========================================================
echo   MusiXX Mobile v3.9.7 - Budowanie .APK i .IPA
echo ==========================================================
echo.
echo   [1] Zbuduj Android .APK w chmurze (Expo EAS)
echo   [2] Zbuduj .APK + niepodpisane .IPA przez GitHub Actions
echo   [3] Zbuduj iOS .IPA w chmurze Expo EAS (wymaga Apple Dev)
echo   [4] Sprawdz projekt (TypeScript + Expo Doctor)
echo   [0] Wyjdz
echo.
set /p CHOICE="Wybierz opcje (0-4): "

if "%CHOICE%"=="1" goto BUILD_APK_EAS
if "%CHOICE%"=="2" goto PUSH_GH
if "%CHOICE%"=="3" goto BUILD_IPA_EAS
if "%CHOICE%"=="4" goto CHECK_ALL
if "%CHOICE%"=="0" goto END
goto MENU

:BUILD_APK_EAS
echo.
echo Logowanie i budowanie Android .APK przez Expo EAS...
call npx eas-cli@latest whoami > NUL 2>&1
if errorlevel 1 (
    call npx eas-cli@latest login
)
call npx eas-cli@latest build -p android --profile preview
echo.
pause
goto MENU

:PUSH_GH
echo.
echo ==========================================================
echo   Budowanie .APK i .IPA (SideStore/AltStore) przez GitHub
echo ==========================================================
git remote -v | findstr /i "origin" > NUL
if errorlevel 1 (
    echo [!] Najpierw podepnij swoje nowe repozytorium GitHub (np. xlunix221/MusiXX-Mobile^):
    echo.
    set /p GH_URL="Wklej URL repo GitHub (lub ENTER aby anulowac): "
    if "%GH_URL%"=="" goto MENU
    git remote add origin "%GH_URL%"
)
echo Wysylanie kodu na GitHub...
git add -A
git commit -m "Build MusiXX Mobile" > NUL 2>&1
git branch -M main
git pull --rebase --autostash origin main
git push -u origin main
if errorlevel 1 (
    echo.
    echo [BLAD] Nie udalo sie wyslac na GitHub. Sprawdz URL repo / uprawnienia git.
) else (
    echo.
    echo [OK] Kod wyslany! Wejdz na GitHub -^> Actions -^> Build MusiXX Mobile ^(APK ^& IPA^)
    echo      i po zakonczeniu pobierz pliki z sekcji Artifacts.
)
echo.
pause
goto MENU

:BUILD_IPA_EAS
echo.
echo Logowanie i budowanie iOS .IPA przez Expo EAS...
call npx eas-cli@latest whoami > NUL 2>&1
if errorlevel 1 (
    call npx eas-cli@latest login
)
call npx eas-cli@latest build -p ios --profile preview
echo.
pause
goto MENU

:CHECK_ALL
echo.
echo Sprawdzanie TypeScript...
call npx tsc --noEmit
echo.
echo Sprawdzanie Expo Doctor...
call npx expo-doctor
echo.
pause
goto MENU

:END
exit /b 0
