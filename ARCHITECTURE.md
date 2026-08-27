# WASCO 3.3.0 Architecture

```text
Android / iOS / Browser
        │
        ├── WASCO Web API (Vercel)
        │       │
        │       ├── ERP / PM / AI semantic
        │       └── V-CAD review + learning feedback
        │
        └──────────────┐
                       ▼
                  Supabase
              Auth / DB / Storage
                       │
                       ▼
              V-CAD Worker Railway
             LibreDWG 0.14 native
              V-CAD 2.3.8.5
              Learning Engine v1
                       │
                       └────> Supabase ────> all clients
```

Heavy CAD compute never runs on the mobile device.
