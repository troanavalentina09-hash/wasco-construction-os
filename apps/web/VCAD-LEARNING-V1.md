# V-CAD Learning Engine v1

Această versiune transformă verificările umane în memorie reutilizabilă pentru identificările CAD viitoare.

## Ce învață
- codul și denumirea confirmată;
- disciplina și categoria;
- layer-ele;
- tipul sursei / clasei V-CAD;
- semnalele din evidence;
- textele asociate;
- parametrii structurali relevanți (ex. unghi, număr de ramuri, sursa inferenței).

## Niveluri
1. learning: tipar nou, încă necesită confirmări;
2. trusted: minimum 3 confirmări pozitive și rată de confirmare >= 80%;
3. auto-eligible: trusted + minimum 5 confirmări + confidence >= 96% și puține respingeri.

## Comportament
- Acceptă: adaugă exemplu pozitiv pentru clasificarea curentă.
- Respinge: adaugă exemplu negativ pentru clasificarea curentă.
- Salvează corecția & învață: clasificarea curentă este penalizată dacă s-a schimbat clasa, iar clasificarea corectată este învățată pozitiv.
- Sugestie AI: combină memoria deterministă a companiei cu clasificare semantică OpenAI, dacă OPENAI_API_KEY este configurată.
- Workerul Railway aplică memoria înainte de persistarea rezultatului. Doar tiparele foarte bine confirmate pot fi aplicate automat; restul rămân sugestii vizibile în review.

## Siguranță
- memoria este izolată pe company_id prin RLS;
- AI-ul nu modifică BOM-ul singur;
- sugestiile AI necesită acțiune explicită a utilizatorului;
- auto-aplicarea este permisă numai după pragul strict de confirmări.
