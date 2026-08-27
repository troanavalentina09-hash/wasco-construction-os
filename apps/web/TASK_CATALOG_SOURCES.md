# WASCO — surse pentru catalogul extins de taskuri

Catalog version: **2026.08.16-comprehensive**.

Catalogul este o bibliotecă operațională de taskuri, nu un substitut pentru proiect, caiet de sarcini, legislație sau cerințele autorităților. Taskurile marcate `conditional` sunt generate intenționat și trebuie marcate `Nu se aplică` când pachetul nu există în proiect.

## Surse structurale și de lifecycle

- RIBA Plan of Work — etape de briefing, proiectare, construcție și operare.
- CSI MasterFormat 2026 — clasificarea pachetelor de lucrări; MasterFormat are 50 de diviziuni și mii de secțiuni.
- ISO 19650 — managementul informației pe ciclul de viață al activelor și în faza de livrare.
- WBDG / UFGS — project scheduling, submittals, closeout și commissioning.
- ASHRAE/IES Standard 202 — commissioning pentru clădiri și sisteme.
- CIBSE Commissioning Codes — aer, apă, cazane, automatizări, iluminat, refrigerare și managementul commissioningului.

## România — calitate, autorizare, SSM, recepție

- Legea 10/1995 privind calitatea în construcții.
- Legea 50/1991 privind autorizarea executării lucrărilor de construcții.
- HG 343/2017 / HG 273/1994 — recepția construcțiilor și cartea tehnică.
- HG 300/2006 și Legea 319/2006 — securitate și sănătate pe șantiere.
- ISC — programe de control al calității, faze determinante și documentația RTE/diriginte.

## Instalații

- I5-2022 — ventilare și climatizare.
- I13-2015 — încălzire centrală.
- I9-2022 — instalații sanitare.
- I7-2011 cu modificările ulterioare — instalații electrice aferente clădirilor.
- P118/1-2025, P118/2-2013, P118/3-2015 — securitate la incendiu, stingere și detectare/alarmare.
- OMAI 180/2022 și IGSU — avizare/autorizare securitate la incendiu.
- Ordin ANRE 89/2018 cu modificările ulterioare — sisteme de alimentare cu gaze naturale.
- IEC 60364-6 — verificarea instalațiilor electrice de joasă tensiune.
- IEC 62446-1 — documentație, inspecție și commissioning PV.
- ISO 7396-1 — proiectare, instalare, testare, commissioning și documentare gaze medicale.
- ISO 5149 — sisteme frigorifice și pompe de căldură.
- ISO 8100-1:2026 — ascensoare pentru persoane și bunuri.
- NFPA 13 / 20 / 72 și NFPA 3/4 ca repere suplimentare pentru instalare, testare și integrarea sistemelor de incendiu, acolo unde contractul le invocă.

## Principiu de utilizare

1. Taskurile `core` se aplică specialității ca proces de management/QA.
2. Taskurile `conditional` reprezintă toate pachetele de lucrări identificate în catalog.
3. WASCO le generează pe toate pentru specialitățile selectate.
4. Utilizatorul marchează `Nu se aplică` pachetele inexistente, fără a pierde biblioteca.
5. Taskurile manuale și taskurile deja începute nu sunt șterse de regenerare.
