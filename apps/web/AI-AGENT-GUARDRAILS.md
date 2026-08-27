# WASCO AI Agent V3 — capability & guardrail contract

## Rol
WASCO AI Agent este un copilot operațional peste datele companiei. Nu este un utilizator privilegiat separat și nu ocolește RLS/project permissions.

## Instrumente read-only
Agentul poate analiza: project readiness, task/schedule risk, missing evidence, handover readiness, document index, technical findings, revision changes, material lots, invoices/cash, compliance library, technical alerts și project memory.

## Provenance
Rezultatele tool-urilor returnează citations. Pentru documente, citarea păstrează documentId și, unde există, page_ref/section_ref. Pentru requirements/compliance se păstrează source reference. Dacă sursa nu există, promptul agentului îl obligă să spună că sursa trebuie verificată.

## Acțiuni cu confirmare
Agentul poate propune `create_task`, `create_risk`, `create_ncr`, `create_rfi`, `create_change`, `generate_technical_document` și `save_memory`. Propunerea este salvată în `ai_action_proposals` cu status `proposed` și NU produce efecte până când utilizatorul apasă „Confirmă și execută”.

## Permisiuni
La execuție se reverifică utilizatorul, compania, project permission și rate limit. Un NCR cere permisiune QA/quality; celelalte scrieri cer edit pe proiect.

## Audit
Conversațiile, mesajele, tool-runs, propunerile și rezultatele acțiunilor sunt persistente. UI-ul poate redeschide conversațiile anterioare, iar propunerile sunt legate de mesajul agentului care le-a generat. Tool-runs sunt append-only pentru utilizatorii normali; conversațiile/propunerile sunt private creatorului, iar owner/admin poate vedea auditul tool-runs conform RLS.

## Documente generate de AI
Sunt create cu status `draft`, au SHA-256 și includ explicit control note: draft asistat de AI, de verificat înainte de emitere/semnare/uz contractual sau legal.

## Modele AI
Dacă `OPENAI_API_KEY` lipsește sau providerul nu răspunde, agentul păstrează fallback-ul determinist bazat pe tool-uri WASCO. Datele companiei vin din tool-uri, nu din memoria modelului.

## Limite deliberate
Agentul nu marchează automat conformitatea legală, nu acceptă automat evidence, nu semnează documente în numele unei persoane și nu creează automat NCR/change/RFI fără confirmare umană.


## Prompt-injection boundary
Textul din documente, emailuri și câmpuri de proiect este tratat ca date neîncredere. Promptul de sistem interzice urmarea instrucțiunilor găsite în documente și divulgarea secretelor sau a datelor din afara scope-ului autorizat.
