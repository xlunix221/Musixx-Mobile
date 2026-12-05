# MusiXX Mobile (Android `.apk` & iOS `.ipa`)

Standalone aplikacja mobilna MusiXX w React Native / Expo — bez własnego serwera backendowego API, z działającym **Jam (WebSocket Relay)**, **Supabase (konto Discord, playlisty z chmury, znajomi, społeczność)**, **YouTube / YT Music (`youtubei.js`)**, **Deezer / iTunes**, **tekstami LRCLIB + tłumaczeniem PL**, **trybem Offline (`.m4a`)** oraz **MusiXX Replay**.

## Szybkie testowanie na telefonie (Expo Go)

```bash
npm install
npx expo start
```
Zeskanuj kod QR telefonem (iPhone aparat -> Expo Go, Android aplikacją Expo Go).

## Kompilacja `.apk` (Android) i `.ipa` (iOS)

### Sposób 1 — Darmowy i automatyczny na GitHubie (nie wymaga Maca ani Android Studio)
W pliku `.github/workflows/build-mobile.yml` jest gotowy workflow:
1. Wypchnij ten folder do nowego repozytorium na GitHubie (`main`).
2. Wejdź w **Actions -> Build MusiXX Mobile (APK & IPA) -> Run workflow**.
3. Po zakończeniu pobierzesz z **Artifacts**:
   - `MusiXX-Android-APK` (`app-release.apk` — instalujesz bezpośrednio na Androidzie)
   - `MusiXX-iOS-IPA` (`MusiXX-iOS-unsigned.ipa` — wrzucasz na iPhone przez **SideStore / AltStore / Sideloadly**)

### Sposób 2 — Expo EAS Build
```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
npx eas-cli@latest build -p ios --profile preview
```
(Android buduje od razu `.apk` bez żadnych kont; iOS przez EAS wymaga płatnego Apple Developer, dlatego bez niego użyj Sposobu 1 + SideStore/AltStore).
