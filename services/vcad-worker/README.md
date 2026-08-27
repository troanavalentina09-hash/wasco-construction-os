# WASCO V-CAD Railway Worker V2.1 — Native LibreDWG

Fix V2.1: builder-ul instalează `python3`, necesar de scriptul `configure` LibreDWG 0.14.

# WASCO V-CAD Railway Worker V2 — Native LibreDWG

Acest worker înlocuiește `@mlightcad/libredwg-web` (WASM) cu GNU LibreDWG nativ Linux (`dwgread`).
DWG-ul este convertit într-un proces separat la DXF, procesul nativ se închide, iar abia apoi V-CAD parsează DXF-ul. Astfel memoria decoderului DWG nu coexistă cu modelul V-CAD.

## Variabile Railway

Obligatorii:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (cheie backend; valoarea trebuie să fie pe un singur rând)

Opționale:
- `VCAD_WORKER_ID=railway-vcad-native-1`
- `VCAD_POLL_MS=2500`
- `VCAD_STALE_MS=600000`
- `VCAD_NATIVE_TIMEOUT_MS=1200000`
- `VCAD_MAX_INPUT_MB=250`
- `VCAD_PREVIEW_ENTITY_LIMIT=60000`

## Upgrade peste workerul existent

Din acest folder, legat la serviciul Railway existent:

```powershell
railway up
```

După deploy:

```powershell
railway logs --latest --lines 50
```

Healthcheck-ul este `/health` pe `$PORT`.

## Flux

1. download din Supabase Storage
2. scriere DWG în `/tmp`
3. `dwgread -O DXF -o drawing.dxf drawing.dwg`
4. heartbeat la 15 secunde cât timp rulează procesul nativ
5. procesul LibreDWG se termină și memoria lui este eliberată
6. parser DXF V-CAD
7. analiză, preview, persist

Dacă `dwgread` eșuează, jobul primește codul de exit/signal și tail-ul stderr, în loc ca întregul worker Node să dispară fără diagnostic.
