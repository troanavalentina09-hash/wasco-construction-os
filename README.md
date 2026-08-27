# WASCO Construction OS 3.3.0 — Unified

Un singur produs/repository pentru Web, Android, iOS, V-CAD și V-CAD Learning.

## Structură

- `apps/web` — WASCO Web (Next.js 16) → Vercel
- `apps/mobile` — WASCO Mobile (React Native + Expo) → Google Play / App Store
- `services/vcad-worker` — procesare DWG/DXF în cloud → Railway
- `packages/vcad-learning` — aceeași logică deterministă de învățare folosită de Web și Worker
- `packages/api-client` — client autentificat comun pentru aplicațiile WASCO
- `supabase` rămâne sursa comună de date/auth/storage (migrațiile aplicației sunt în `apps/web/supabase`)

## Principiu

Utilizatorul vede o singură aplicație WASCO. Railway este infrastructură internă. Fișierele DWG mari nu se procesează pe telefon și nici în Vercel; sunt procesate de workerul V-CAD și rezultatele sunt sincronizate prin Supabase.

## Pornire locală

```powershell
pnpm install
pnpm dev:web
# alt terminal
pnpm dev:mobile
```

## V-CAD pe mobil

Aplicația mobilă include acum:
- listă analize V-CAD pe proiect;
- rezultate și statistici de învățare;
- Acceptă / Respinge cu feedback trimis în aceeași memorie V-CAD;
- viewer de plan specializat cu SVG, pinch-to-zoom, pan și centrare pe element;
- navigare anterior/următor prin elementele de verificat.

API-urile V-CAD Web acceptă atât sesiunea browserului, cât și `Authorization: Bearer <Supabase access token>` pentru Android/iOS.

## Deploy Web

În Vercel, proiectul trebuie să folosească `apps/web` ca Root Directory. Variabilele publice Supabase rămân în Vercel; `OPENAI_API_KEY` este numai server-side.

## Deploy V-CAD Worker

Railway poate folosi repository root și `railway.toml`; Dockerfile-ul este `services/vcad-worker/Dockerfile`. Secretele Supabase rămân doar în Railway.

## Mobile stores

Bundle/package ID pregătit: `ro.wasco.app`.

Android:
```powershell
cd apps/mobile
npx eas-cli@latest build --platform android --profile production
```

iOS:
```powershell
cd apps/mobile
npx eas-cli@latest build --platform ios --profile production
```

Înainte de primul build de store, configurează `apps/mobile/.env` cu URL-ul Supabase, cheia publică și URL-ul WASCO Web/API.
