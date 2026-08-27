# WASCO Mobile

Aplicație nativă Android/iOS pentru operațiuni de șantier, conectată la aceeași bază Supabase ca WASCO Web. Interfața este React Native / Expo, nu un WebView.

## Funcții

- același login și aceleași companii/proiecte ca în WASCO Web;
- dashboard de teren și pontaj IN/OUT cu geolocație opțională;
- Taskurile mele / azi / întârziate / toate;
- start/finalizare task cu istoric și coadă offline;
- reminder local pentru termenul taskului;
- Expo push token + notificare la atribuirea unui task;
- cameră nativă, fotografie asociată proiectului/taskului și geolocație opțională;
- stocare offline a fotografiilor și upload ulterior în bucket privat;
- raport zilnic de șantier cu semnatar;
- scanare QR și înregistrare echipamente;
- livrări și recepție integrală de materiale prin RPC-ul tranzacțional WASCO;
- sincronizarea cozii offline la revenirea aplicației în prim-plan.

## Prima configurare

1. Rulează `supabase/mobile-field-ops.sql` din rădăcina WASCO în Supabase SQL Editor.
2. În rădăcina WASCO rulează `SETUP-MOBILE-WINDOWS.ps1`.
3. Pentru dezvoltare rulează `START-MOBILE.ps1`.
4. Pentru APK Android cloud rulează `BUILD-MOBILE-ANDROID.ps1`.
5. Pentru build Android local rulează `RUN-MOBILE-ANDROID-LOCAL.ps1` (Android Studio + Android SDK necesare).

`SETUP-MOBILE-WINDOWS.ps1` copiază numai URL-ul și cheia publică Supabase din `.env.local` în `mobile/.env`. Credentialele private de facturare, cheia de criptare și eventualul token Expo server-side rămân exclusiv în backend-ul web.

## Push

După ce proiectul este asociat cu EAS, deschide **Mai mult → Activează notificări** pe fiecare dispozitiv. WASCO salvează tokenul în `push_tokens`. La schimbarea responsabilului unui task din Planificare, backend-ul Web trimite o notificare către dispozitivul responsabilului.

La logout, aplicația încearcă să elibereze tokenul dispozitivului pentru a evita trimiterea notificărilor către un cont care nu mai este conectat pe acel telefon.
