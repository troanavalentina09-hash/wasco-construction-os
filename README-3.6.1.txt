WASCO 3.6.1 - AUTO UNIT FRAGMENT RESCUE

Scop:
- repară detectarea automată a unității pentru DWG-uri INSUNITS=0 în care LibreDWG
  expandează complex linetypes în sute de fragmente LINE foarte mici;
- păstrează CAD Control Center 3.6.0 neschimbat;
- nu publică metraje neverosimile;
- nu necesită migrare Supabase și nu adaugă dependențe npm.

Fix principal:
- inferența nu mai folosește doar mediana lungimilor de segmente MEP;
- folosește extinderea robustă a rețelei + p75/p90/p95 + dovezi metrice D52/DN/PP/PVC;
- un plan D52 de ~40-50 m, cu 719 fragmente de linetype, este recunoscut automat ca desen în metri;
- worker runtime: 2.3.8.5+cloud-primary+cad-viewer-gzip+unit-fragment-rescue-v9.

Test nou:
fix12-unit-fragment-rescue: OK
- 719 trasee MEP sintetice
- mediana segmentelor < 0.005 (fragmentată)
- p90 păstrează geometria reală
- unitate inferată: m, confidence 0.999

După aplicare:
1. pnpm check
2. redeploy workerul 2.5.2 pe Railway din WASCO-VCAD-DEPLOY
3. reîncarcă același DWG cu Unitate = Automat
