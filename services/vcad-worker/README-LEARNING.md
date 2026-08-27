# Railway Worker V2.2 — Native LibreDWG + V-CAD Learning

Păstrează LibreDWG 0.14 nativ și adaugă etapa `vcad-learning` între analiza V-CAD și generarea preview-ului.

Workerul citește `cad_learning_patterns` pentru compania desenului și:
- atașează predicții învățate elementelor similare;
- aplică automat numai tiparele `trusted` cu minimum 5 confirmări, confidence >= 96% și rată mică de respingere;
- păstrează restul ca elemente de review.

Variabilele Railway rămân aceleași:
- SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY
- VCAD_WORKER_ID (opțional)
