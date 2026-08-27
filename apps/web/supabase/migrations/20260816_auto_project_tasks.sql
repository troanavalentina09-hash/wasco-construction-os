-- WASCO ERP — generare automată taskuri pe specialități
-- Safe to re-run. Does not delete existing manual tasks.

-- Project specialties ---------------------------------------------------------
alter table public.projects add column if not exists specialties text[] not null default '{}'::text[];

-- Backfill projects created by older WASCO versions.
update public.projects
set specialties = case
  when category = 'Multidisciplinar' then array['HVAC','Sanitare','Termice','Electrice','PSI']::text[]
  when category in ('HVAC','Sanitare','Termice','Electrice','PSI','Construcții','BMS / Automatizări') then array[category]::text[]
  else specialties
end
where coalesce(cardinality(specialties),0) = 0
  and category is not null;

-- Make the standalone upgrade safe for older WASCO task schemas as well.
alter table public.tasks add column if not exists team_id uuid references public.teams(id) on delete set null;
alter table public.tasks add column if not exists assignee_name text;
alter table public.tasks add column if not exists status text not null default 'todo';
alter table public.tasks add column if not exists priority text not null default 'medium';
alter table public.tasks add column if not exists start_date date;
alter table public.tasks add column if not exists due_date date;
alter table public.tasks add column if not exists progress numeric(5,2) not null default 0;
alter table public.tasks add column if not exists created_by uuid references auth.users(id);

-- Extra task metadata used by the automatic plan.
alter table public.tasks add column if not exists specialty text;
alter table public.tasks add column if not exists phase text;
alter table public.tasks add column if not exists sort_order integer not null default 1000;
alter table public.tasks add column if not exists auto_generated boolean not null default false;
alter table public.tasks add column if not exists template_key text;
create unique index if not exists tasks_project_template_uidx on public.tasks(project_id, template_key);
create index if not exists tasks_project_specialty_idx on public.tasks(project_id, specialty, sort_order);

-- Global task-template catalog. It is intentionally read-only for normal users;
-- later it can be extended with company-specific editable templates.
create table if not exists public.project_task_templates (
  id bigserial primary key,
  template_key text not null unique,
  specialty text not null,
  phase text not null,
  title text not null,
  description text,
  sort_order integer not null,
  start_percent numeric(5,2) not null default 0 check (start_percent between 0 and 100),
  due_percent numeric(5,2) not null default 100 check (due_percent between 0 and 100),
  priority text not null default 'medium',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.project_task_templates
  (specialty, template_key, phase, title, description, sort_order, start_percent, due_percent, priority)
values
  ('GENERAL', 'GEN-010', 'Inițiere', 'Kick-off proiect și stabilirea responsabilităților', 'Confirmă echipa de proiect, responsabilitățile, canalele de comunicare și regulile de escaladare.', 10, 0, 3, 'high'),
  ('GENERAL', 'GEN-020', 'Inițiere', 'Analiză contract, ofertă și documentație de bază', 'Verifică scope-ul contractual, excluderile, livrabilele, termenele, condițiile comerciale și documentele primite.', 20, 0, 5, 'high'),
  ('GENERAL', 'GEN-030', 'Pregătire', 'Vizită în șantier, releveu și verificarea condițiilor existente', 'Confirmă accesul, traseele, golurile, cotele, interferențele și condițiile reale din șantier.', 30, 2, 8, 'high'),
  ('GENERAL', 'GEN-040', 'Planificare', 'Plan de execuție și grafic de bază', 'Stabilește succesiunea lucrărilor, milestone-urile, resursele și corelarea cu celelalte specialități.', 40, 4, 10, 'high'),
  ('GENERAL', 'GEN-050', 'Pregătire', 'Plan de achiziții și submittal-uri', 'Centralizează materialele, echipamentele cu termen lung, necesarul de aprobări și datele de livrare.', 50, 5, 12, 'high'),
  ('GENERAL', 'GEN-060', 'Calitate', 'Plan de calitate și registru de documente', 'Stabilește ITP/PCC, procesele-verbale, declarațiile de performanță, certificatele și documentele ce intră în cartea construcției.', 60, 5, 12, 'medium'),
  ('GENERAL', 'GEN-070', 'SSM / Șantier', 'Organizare de șantier, acces și cerințe SSM', 'Confirmă accesul, zonele de depozitare, utilitățile temporare, EIP și regulile beneficiarului/antreprenorului general.', 70, 5, 12, 'high'),
  ('GENERAL', 'GEN-080', 'Coordonare', 'Coordonare interdisciplinară și validarea traseelor principale', 'Verifică interferențele între instalații, structură, arhitectură și echipamente înainte de montaj.', 80, 8, 18, 'high'),
  ('GENERAL', 'GEN-090', 'Execuție', 'Urmărire progres, blocaje și actualizare plan', 'Actualizează periodic progresul, blocajele, necesarul de decizii și acțiunile restante.', 90, 15, 90, 'medium'),
  ('GENERAL', 'GEN-100', 'Calitate', 'Inspecție internă înainte de recepție și punch-list', 'Execută verificarea internă completă, înregistrează neconformitățile și închide punctele din punch-list.', 100, 86, 94, 'high'),
  ('GENERAL', 'GEN-110', 'Închidere', 'Documentație finală, as-built și dosar de calitate', 'Centralizează planurile as-built, PV-urile, probele, certificatele, manualele și documentele de punere în funcțiune.', 110, 88, 98, 'high'),
  ('GENERAL', 'GEN-120', 'Recepție', 'Recepție, predare și închiderea proiectului', 'Pregătește recepția, predarea către beneficiar, lista finală de documente și închiderea comercială/tehnică.', 120, 96, 100, 'high'),
  ('HVAC', 'HVAC-010', 'Proiectare / Coordonare', 'Verificare soluție HVAC și liste de echipamente', 'Verifică debite, puteri, capacități, trasee, cote, acces de mentenanță și concordanța cu scope-ul.', 210, 5, 12, 'high'),
  ('HVAC', 'HVAC-020', 'Proiectare / Coordonare', 'Shop drawings HVAC și coordonare trasee', 'Pregătește/validează planurile de execuție pentru tubulaturi, conducte, echipamente și goluri.', 220, 8, 18, 'high'),
  ('HVAC', 'HVAC-030', 'Aprobări / Achiziții', 'Submittal-uri și aprobări materiale/echipamente HVAC', 'Transmite fișele tehnice și obține aprobările înainte de comandă și montaj.', 230, 8, 20, 'high'),
  ('HVAC', 'HVAC-040', 'Achiziții', 'Comandă echipamente și materiale HVAC', 'Lansează comenzile pentru echipamente cu termen lung, tubulatură, țeavă, armături, izolație și accesorii.', 240, 12, 30, 'high'),
  ('HVAC', 'HVAC-050', 'Execuție', 'Trasare, goluri și suporți HVAC', 'Execută trasarea, coordonează golurile și montează suporții conform planurilor aprobate.', 250, 20, 35, 'medium'),
  ('HVAC', 'HVAC-060', 'Execuție', 'Montaj tubulatură de ventilație', 'Montează tronsoanele, fitingurile, clapetele, racordurile flexibile și accesoriile de ventilație.', 260, 28, 55, 'medium'),
  ('HVAC', 'HVAC-070', 'Execuție', 'Montaj conducte HVAC / frigorifice', 'Montează rețelele hidraulice sau frigorifice, armăturile și accesoriile prevăzute în proiect.', 270, 30, 60, 'medium'),
  ('HVAC', 'HVAC-080', 'Execuție', 'Montaj echipamente HVAC', 'Montează CTA, VRV/VRF, chiller, ventiloconvectoare, pompe, ventilatoare și celelalte echipamente din scope.', 280, 38, 68, 'high'),
  ('HVAC', 'HVAC-090', 'Execuție', 'Montaj drenaj condens și racorduri auxiliare', 'Realizează scurgerile de condens, sifoanele, racordurile și verifică pantele.', 290, 42, 68, 'medium'),
  ('HVAC', 'HVAC-100', 'Execuție', 'Izolații și protecții HVAC', 'Execută izolația termică/anticondens și protecțiile mecanice după finalizarea probelor necesare.', 300, 58, 75, 'medium'),
  ('HVAC', 'HVAC-110', 'Interfețe', 'Alimentări electrice, automatizare și interfețe BMS HVAC', 'Verifică alimentările, contactele, senzorii, comenzile și interlock-urile cu celelalte sisteme.', 310, 62, 78, 'high'),
  ('HVAC', 'HVAC-120', 'Probe', 'Probe de presiune / etanșeitate / vacuum HVAC', 'Execută probele aplicabile rețelelor hidraulice, frigorifice și tubulaturilor; înregistrează rezultatele.', 320, 62, 78, 'high'),
  ('HVAC', 'HVAC-130', 'Probe', 'Spălare, curățare și pregătire pentru PIF HVAC', 'Curăță rețelele, filtrele și componentele și pregătește sistemele pentru reglaje și punere în funcțiune.', 330, 72, 84, 'medium'),
  ('HVAC', 'HVAC-140', 'PIF / Reglaje', 'Echilibrare debite și reglaje HVAC', 'Măsoară și reglează debitele de aer/apă, presiunile și parametrii de funcționare.', 340, 80, 91, 'high'),
  ('HVAC', 'HVAC-150', 'PIF / Reglaje', 'Punere în funcțiune și probe funcționale HVAC', 'Verifică toate regimurile, alarmele, protecțiile, secvențele și performanțele sistemului.', 350, 85, 94, 'high'),
  ('HVAC', 'HVAC-160', 'Documentație', 'PV-uri, fișe de probe și as-built HVAC', 'Închide documentele de calitate, PIF, probele și planurile as-built pentru specialitatea HVAC.', 360, 90, 98, 'high'),
  ('Sanitare', 'SAN-010', 'Proiectare / Coordonare', 'Verificare soluție instalații sanitare', 'Verifică debite, diametre, pante, presiuni, echipamente, obiecte sanitare și condițiile de racordare.', 410, 5, 12, 'high'),
  ('Sanitare', 'SAN-020', 'Proiectare / Coordonare', 'Shop drawings sanitare și coordonare trasee', 'Validează traseele de apă, canalizare, pluvial, golurile și cotele de racord.', 420, 8, 18, 'high'),
  ('Sanitare', 'SAN-030', 'Aprobări / Achiziții', 'Submittal-uri și aprobări materiale sanitare', 'Obține aprobarea pentru țevi, fitinguri, armături, obiecte sanitare, pompe și accesorii.', 430, 8, 20, 'high'),
  ('Sanitare', 'SAN-040', 'Achiziții', 'Comandă materiale și echipamente sanitare', 'Lansează comenzile corelat cu graficul de montaj și termenele de livrare.', 440, 12, 30, 'high'),
  ('Sanitare', 'SAN-050', 'Execuție', 'Trasare, goluri și suporți instalații sanitare', 'Execută trasarea, golurile și sistemele de susținere conform coordonării aprobate.', 450, 20, 35, 'medium'),
  ('Sanitare', 'SAN-060', 'Execuție', 'Montaj rețele de canalizare și pluvial', 'Montează conductele, piesele de curățire, aerisirile și verifică pantele și cotele.', 460, 28, 55, 'medium'),
  ('Sanitare', 'SAN-070', 'Execuție', 'Montaj rețele apă rece / apă caldă / recirculare', 'Montează conductele, armăturile și accesoriile pentru alimentarea cu apă.', 470, 30, 60, 'medium'),
  ('Sanitare', 'SAN-080', 'Execuție', 'Montaj echipamente și grupuri de pompare sanitare', 'Montează pompele, boilerele, vasele, separatoarele și echipamentele prevăzute.', 480, 40, 70, 'high'),
  ('Sanitare', 'SAN-090', 'Execuție', 'Montaj obiecte sanitare și baterii', 'Montează obiectele sanitare după finalizarea lucrărilor suport și a finisajelor necesare.', 490, 68, 84, 'medium'),
  ('Sanitare', 'SAN-100', 'Execuție', 'Izolații conducte sanitare', 'Execută izolațiile termice/anticondens după probele de presiune aplicabile.', 500, 60, 76, 'medium'),
  ('Sanitare', 'SAN-110', 'Probe', 'Probe de presiune și etanșeitate rețele apă', 'Execută și documentează probele de presiune pentru rețelele sub presiune.', 510, 62, 78, 'high'),
  ('Sanitare', 'SAN-120', 'Probe', 'Probe de etanșeitate și curgere canalizare/pluvial', 'Verifică îmbinările, pantele, scurgerea și etanșeitatea rețelelor gravitaționale.', 520, 62, 80, 'high'),
  ('Sanitare', 'SAN-130', 'Probe', 'Spălare și dezinfecție rețele de apă', 'Execută spălarea/dezinfecția unde este necesar și păstrează dovezile/procesele-verbale.', 530, 78, 88, 'medium'),
  ('Sanitare', 'SAN-140', 'PIF / Reglaje', 'Punere în funcțiune și probe funcționale sanitare', 'Testează echipamentele, pompele, armăturile, presiunile și funcționarea la punctele de consum.', 540, 84, 94, 'high'),
  ('Sanitare', 'SAN-150', 'Documentație', 'PV-uri, fișe de probe și as-built sanitare', 'Închide documentele de calitate, probele, PIF și planurile as-built sanitare.', 550, 90, 98, 'high'),
  ('Termice', 'TER-010', 'Proiectare / Coordonare', 'Verificare soluție instalații termice', 'Verifică sarcinile, temperaturile, debitele, diametrele, echipamentele și schemele hidraulice.', 610, 5, 12, 'high'),
  ('Termice', 'TER-020', 'Proiectare / Coordonare', 'Shop drawings termice și coordonare trasee', 'Validează traseele, cotele, golurile, distribuitoarele și amplasarea echipamentelor.', 620, 8, 18, 'high'),
  ('Termice', 'TER-030', 'Aprobări / Achiziții', 'Submittal-uri și aprobări materiale termice', 'Obține aprobările pentru țevi, armături, pompe, schimbătoare, distribuitoare și terminale.', 630, 8, 20, 'high'),
  ('Termice', 'TER-040', 'Achiziții', 'Comandă materiale și echipamente termice', 'Lansează comenzile și urmărește livrările în corelare cu graficul.', 640, 12, 30, 'high'),
  ('Termice', 'TER-050', 'Execuție', 'Trasare și suporți instalații termice', 'Execută trasarea, golurile și suporții pentru rețele și echipamente.', 650, 20, 35, 'medium'),
  ('Termice', 'TER-060', 'Execuție', 'Montaj conducte și armături termice', 'Montează conductele, vanele, filtrele, compensatoarele și accesoriile hidraulice.', 660, 30, 60, 'medium'),
  ('Termice', 'TER-070', 'Execuție', 'Montaj echipamente și terminale termice', 'Montează pompe, schimbătoare, distribuitoare, radiatoare/panouri/terminale prevăzute în scope.', 670, 40, 70, 'high'),
  ('Termice', 'TER-080', 'Probe', 'Probe de presiune instalații termice', 'Execută probele hidraulice și documentează rezultatele înainte de izolare.', 680, 62, 77, 'high'),
  ('Termice', 'TER-090', 'Execuție', 'Izolații instalații termice', 'Execută izolația termică și protecțiile după acceptarea probelor.', 690, 68, 80, 'medium'),
  ('Termice', 'TER-100', 'Probe', 'Spălare, umplere și aerisire instalații termice', 'Curăță, umple și aerisește circuitele conform cerințelor echipamentelor.', 700, 76, 86, 'medium'),
  ('Termice', 'TER-110', 'PIF / Reglaje', 'Echilibrare hidraulică și reglaje instalații termice', 'Reglează debitele, presiunile diferențiale, vanele și setările de control.', 710, 82, 91, 'high'),
  ('Termice', 'TER-120', 'PIF / Reglaje', 'Punere în funcțiune instalații termice', 'Verifică funcționarea echipamentelor, protecțiile, temperaturile și regimurile de lucru.', 720, 86, 95, 'high'),
  ('Termice', 'TER-130', 'Documentație', 'PV-uri, fișe de probe și as-built termice', 'Închide documentația de calitate, probele, PIF și planurile as-built.', 730, 90, 98, 'high'),
  ('Electrice', 'EL-010', 'Proiectare / Coordonare', 'Verificare soluție electrică și bilanț de puteri', 'Verifică schemele, puterile, protecțiile, selectivitatea, traseele și consumatorii.', 810, 5, 12, 'high'),
  ('Electrice', 'EL-020', 'Proiectare / Coordonare', 'Shop drawings electrice și coordonare trasee', 'Validează traseele de cabluri, tablourile, prizele, corpurile, golurile și interfețele.', 820, 8, 18, 'high'),
  ('Electrice', 'EL-030', 'Aprobări / Achiziții', 'Submittal-uri și aprobări materiale electrice', 'Obține aprobările pentru tablouri, cabluri, jgheaburi, aparataj, corpuri și protecții.', 830, 8, 20, 'high'),
  ('Electrice', 'EL-040', 'Achiziții', 'Comandă tablouri, cabluri și aparataj', 'Lansează comenzile și urmărește echipamentele cu termen lung.', 840, 12, 32, 'high'),
  ('Electrice', 'EL-050', 'Execuție', 'Trasare și montaj paturi de cablu / suporturi', 'Execută trasarea și montează sistemele de susținere și traseele principale.', 850, 22, 45, 'medium'),
  ('Electrice', 'EL-060', 'Execuție', 'Montaj tubulatură și doze electrice', 'Montează tuburile, dozele și traseele îngropate/aparente înainte de închideri.', 860, 24, 50, 'medium'),
  ('Electrice', 'EL-070', 'Execuție', 'Montaj tablouri electrice', 'Montează și pregătește tablourile, etichetarea și conexiunile de intrare/ieșire.', 870, 38, 65, 'high'),
  ('Electrice', 'EL-080', 'Execuție', 'Pozare și etichetare cabluri', 'Pozează cablurile de forță/comandă, respectă separările și etichetează circuitele.', 880, 42, 72, 'medium'),
  ('Electrice', 'EL-090', 'Execuție', 'Montaj aparataj, prize și iluminat', 'Montează aparatajul, prizele, corpurile de iluminat și accesoriile prevăzute.', 890, 62, 82, 'medium'),
  ('Electrice', 'EL-100', 'Execuție', 'Priză de pământ și legături echipotențiale', 'Execută/completează legările la pământ și echipotențializarea echipamentelor și traseelor.', 900, 35, 75, 'high'),
  ('Electrice', 'EL-110', 'Interfețe', 'Racorduri electrice pentru echipamentele celorlalte specialități', 'Finalizează alimentările și semnalele pentru HVAC, pompe, PSI, BMS și alte echipamente.', 910, 65, 84, 'high'),
  ('Electrice', 'EL-120', 'Probe', 'Măsurători continuitate, izolație și priză de pământ', 'Execută măsurătorile electrice obligatorii și păstrează buletinele de măsurători.', 920, 78, 90, 'high'),
  ('Electrice', 'EL-130', 'Probe', 'Verificare protecții, RCD și secvențe de fază', 'Testează protecțiile și funcțiile de siguranță înainte de energizare finală.', 930, 82, 92, 'high'),
  ('Electrice', 'EL-140', 'PIF / Reglaje', 'Energizare și probe funcționale instalații electrice', 'Verifică funcționarea circuitelor, iluminatului, tablourilor și consumatorilor.', 940, 86, 95, 'high'),
  ('Electrice', 'EL-150', 'Documentație', 'Scheme finale, etichetare, buletine și as-built electrice', 'Închide schemele, rapoartele de probe, etichetarea și planurile as-built.', 950, 90, 98, 'high'),
  ('PSI', 'PSI-010', 'Proiectare / Coordonare', 'Verificare cerințe și soluție PSI', 'Verifică scenariul/cerințele, zonele protejate, debitele, presiunile, sursele și interfețele.', 1010, 5, 13, 'high'),
  ('PSI', 'PSI-020', 'Proiectare / Coordonare', 'Shop drawings PSI și coordonare trasee', 'Validează traseele, amplasarea capetelor/echipamentelor, golurile și coordonarea cu arhitectura și HVAC.', 1020, 8, 18, 'high'),
  ('PSI', 'PSI-030', 'Aprobări / Calitate', 'Verificare avize, certificate și conformitatea produselor PSI', 'Centralizează aprobările, certificatele și documentele de conformitate necesare.', 1030, 8, 22, 'high'),
  ('PSI', 'PSI-040', 'Achiziții', 'Comandă materiale și echipamente PSI', 'Lansează comenzile pentru țevi, armături, sprinklere/hidranți, pompe, vane și echipamente specifice scope-ului.', 1040, 12, 32, 'high'),
  ('PSI', 'PSI-050', 'Execuție', 'Trasare și suporți instalații PSI', 'Execută trasarea și sistemele de susținere respectând distanțele și coordonarea aprobate.', 1050, 22, 40, 'medium'),
  ('PSI', 'PSI-060', 'Execuție', 'Montaj rețele de stingere și armături', 'Montează conductele, vane, drenaje, manometre și accesoriile sistemelor de stingere din scope.', 1060, 32, 65, 'medium'),
  ('PSI', 'PSI-070', 'Execuție', 'Montaj sprinklere / hidranți / dispozitive terminale PSI', 'Montează și poziționează dispozitivele terminale conform planurilor și condițiilor reale.', 1070, 48, 72, 'high'),
  ('PSI', 'PSI-080', 'Execuție', 'Montaj grup pompare și echipamente PSI', 'Montează grupurile de pompare, rezervoarele/echipamentele și racordurile, dacă sunt în scope.', 1080, 40, 72, 'high'),
  ('PSI', 'PSI-090', 'Interfețe', 'Interfețe PSI cu electric, BMS, HVAC și desfumare', 'Verifică semnalele, comenzile, interlock-urile și scenariile de funcționare aplicabile.', 1090, 68, 84, 'high'),
  ('PSI', 'PSI-100', 'Probe', 'Probe de presiune și etanșeitate instalații PSI', 'Execută probele hidraulice și documentează rezultatele înainte de recepție.', 1100, 72, 86, 'high'),
  ('PSI', 'PSI-110', 'Probe', 'Spălare și verificare curgere/debit PSI', 'Execută spălarea și verificările de debit/presiune conform sistemului instalat.', 1110, 78, 88, 'high'),
  ('PSI', 'PSI-120', 'PIF / Reglaje', 'Probe funcționale și scenarii de alarmare/comandă PSI', 'Testează funcționarea în regim normal și de incendiu, inclusiv interfețele relevante.', 1120, 84, 94, 'high'),
  ('PSI', 'PSI-130', 'PIF / Reglaje', 'Punere în funcțiune instalații PSI', 'Finalizează PIF cu personalul/entitățile necesare și înregistrează parametrii finali.', 1130, 88, 96, 'high'),
  ('PSI', 'PSI-140', 'Documentație', 'PV-uri, probe, certificate și as-built PSI', 'Centralizează documentele de calitate, probele, certificatele și planurile as-built pentru recepție.', 1140, 90, 99, 'high'),
  ('BMS / Automatizări', 'BMS-010', 'Proiectare / Coordonare', 'Definire listă puncte BMS și matrice de funcționare', 'Confirmă I/O list, alarme, setpoint-uri, interlock-uri, protocoale și secvențe de control.', 1210, 8, 18, 'high'),
  ('BMS / Automatizări', 'BMS-020', 'Proiectare / Coordonare', 'Scheme BMS, tablouri și coordonare interfețe', 'Validează schemele de automatizare, panourile, senzorii, actuatoarele și interfețele cu echipamentele.', 1220, 10, 22, 'high'),
  ('BMS / Automatizări', 'BMS-030', 'Aprobări / Achiziții', 'Submittal-uri și achiziții BMS', 'Obține aprobările și comandă controllere, senzori, actuatoare, panouri și accesorii.', 1230, 12, 32, 'high'),
  ('BMS / Automatizări', 'BMS-040', 'Execuție', 'Montaj tablouri, senzori și actuatoare BMS', 'Montează componentele de câmp și tablourile conform schemelor aprobate.', 1240, 45, 72, 'medium'),
  ('BMS / Automatizări', 'BMS-050', 'Execuție', 'Cablare și etichetare BMS', 'Execută cablarea de comunicație/comandă și etichetarea completă a punctelor.', 1250, 48, 76, 'medium'),
  ('BMS / Automatizări', 'BMS-060', 'Programare', 'Programare controllere și secvențe BMS', 'Configurează logica de control, alarmele, temporizările și setpoint-urile.', 1260, 62, 82, 'high'),
  ('BMS / Automatizări', 'BMS-070', 'Integrare', 'Integrare echipamente și protocoale BMS', 'Integrează echipamentele prin BACnet/Modbus sau protocoalele prevăzute și verifică mapping-ul.', 1270, 68, 86, 'high'),
  ('BMS / Automatizări', 'BMS-080', 'Probe', 'Point-to-point test BMS', 'Verifică fiecare intrare/ieșire de la dispozitivul de câmp până în interfața software.', 1280, 78, 90, 'high'),
  ('BMS / Automatizări', 'BMS-090', 'PIF / Reglaje', 'Teste funcționale și interlock-uri BMS', 'Testează secvențele, comenzile, alarmele și scenariile împreună cu HVAC/electric/PSI.', 1290, 84, 94, 'high'),
  ('BMS / Automatizări', 'BMS-100', 'PIF / Reglaje', 'Punere în funcțiune și optimizare BMS', 'Finalizează graficele, trendurile, setpoint-urile și funcționarea stabilă a sistemului.', 1300, 88, 96, 'high'),
  ('BMS / Automatizări', 'BMS-110', 'Documentație', 'Backup software, liste I/O și as-built BMS', 'Predă backup-ul, parolele conform procedurii, listele de puncte, schemele și documentația as-built.', 1310, 92, 99, 'high'),
  ('Construcții', 'CON-010', 'Proiectare / Coordonare', 'Verificare planuri arhitectură/structură și detalii de execuție', 'Clarifică detaliile, cotele, materialele, interfețele cu instalațiile și zonele de lucru.', 1410, 5, 14, 'high'),
  ('Construcții', 'CON-020', 'Aprobări / Achiziții', 'Mostre, fișe tehnice și aprobări materiale de construcții', 'Obține aprobările pentru materiale, finisaje, sisteme de compartimentare și soluții speciale.', 1420, 8, 22, 'high'),
  ('Construcții', 'CON-030', 'Planificare', 'Plan de fazare și protejarea zonelor existente', 'Stabilește ordinea lucrărilor, delimitările, protecțiile și accesul în zonele de lucru.', 1430, 10, 20, 'high'),
  ('Construcții', 'CON-040', 'Execuție', 'Trasare și verificare cote', 'Execută trasarea pereților, golurilor, tavanelor și cotelor înainte de montaj.', 1440, 18, 30, 'high'),
  ('Construcții', 'CON-050', 'Execuție', 'Compartimentări și închideri', 'Execută pereții, structurile, placările și închiderile conform detaliilor aprobate.', 1450, 25, 58, 'medium'),
  ('Construcții', 'CON-060', 'Execuție', 'Goluri, etanșări și protecții la foc', 'Coordonează golurile pentru instalații și execută etanșările/protecțiile la foc unde sunt necesare.', 1460, 30, 72, 'high'),
  ('Construcții', 'CON-070', 'Execuție', 'Tavane și elemente suspendate', 'Execută structurile și finisajele de tavan după coordonarea instalațiilor de deasupra.', 1470, 55, 78, 'medium'),
  ('Construcții', 'CON-080', 'Execuție', 'Hidroizolații și lucrări în zone umede', 'Execută pregătirea suportului, hidroizolațiile și verificările înainte de placări.', 1480, 48, 70, 'high'),
  ('Construcții', 'CON-090', 'Execuție', 'Finisaje pereți și pardoseli', 'Execută gleturi, vopsitorii, placări, pardoseli și remedierile aferente.', 1490, 62, 86, 'medium'),
  ('Construcții', 'CON-100', 'Execuție', 'Uși, feronerie și elemente finale', 'Montează ușile, feroneria, profilele și elementele de finisaj prevăzute.', 1500, 72, 90, 'medium'),
  ('Construcții', 'CON-110', 'Calitate', 'Inspecții calitate pe faze și lucrări ascunse', 'Efectuează verificările înainte de închidere și întocmește procesele-verbale necesare.', 1510, 30, 88, 'high'),
  ('Construcții', 'CON-120', 'Închidere', 'Retușuri, curățenie și punch-list construcții', 'Închide defectele vizibile, protecțiile temporare și lucrările rămase înainte de recepție.', 1520, 86, 96, 'medium'),
  ('Construcții', 'CON-130', 'Documentație', 'PV-uri, certificate și as-built construcții', 'Centralizează documentele de calitate și planurile finale pentru lucrările de construcții.', 1530, 90, 99, 'high')
on conflict (template_key) do update set
  specialty = excluded.specialty,
  phase = excluded.phase,
  title = excluded.title,
  description = excluded.description,
  sort_order = excluded.sort_order,
  start_percent = excluded.start_percent,
  due_percent = excluded.due_percent,
  priority = excluded.priority,
  is_active = true,
  updated_at = now();

-- Generate/synchronize all missing automatic tasks for one project.
create or replace function public.generate_project_tasks(target_project_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  project_row public.projects%rowtype;
  selected_specialties text[];
  base_start date;
  base_deadline date;
  duration_days integer;
  affected_count integer := 0;
begin
  select * into project_row from public.projects where id = target_project_id;
  if not found then
    raise exception 'Project not found';
  end if;

  -- Direct RPC calls are restricted to members. SQL editor/service operations have no auth.uid().
  if auth.uid() is not null and not public.is_company_member(project_row.company_id) then
    raise exception 'Not authorized';
  end if;

  selected_specialties := coalesce(project_row.specialties, '{}'::text[]);
  if cardinality(selected_specialties) = 0 and project_row.category is not null then
    selected_specialties := case
      when project_row.category = 'Multidisciplinar' then array['HVAC','Sanitare','Termice','Electrice','PSI']::text[]
      else array[project_row.category]::text[]
    end;
  end if;

  base_start := coalesce(project_row.start_date, current_date);
  base_deadline := coalesce(project_row.deadline, base_start + 90);
  if base_deadline < base_start then base_deadline := base_start; end if;
  duration_days := greatest(1, base_deadline - base_start);

  -- If a specialty is deselected, remove only untouched automatic tasks from that specialty.
  -- Tasks already started/assigned are preserved to avoid accidental loss of operational history.
  delete from public.tasks
  where project_id = project_row.id
    and auto_generated = true
    and specialty <> 'General'
    and not (specialty = any(selected_specialties))
    and status = 'todo'
    and coalesce(progress,0) = 0
    and team_id is null
    and nullif(trim(coalesce(assignee_name,'')),'') is null;

  insert into public.tasks (
    company_id, project_id, title, description, status, priority, start_date, due_date, progress,
    specialty, phase, sort_order, auto_generated, template_key, created_by
  )
  select
    project_row.company_id,
    project_row.id,
    tpl.title,
    tpl.description,
    'todo',
    case when project_row.priority = 'urgent' and tpl.priority <> 'high' then 'high' else tpl.priority end,
    base_start + floor(duration_days * tpl.start_percent / 100.0)::integer,
    base_start + greatest(
      floor(duration_days * tpl.start_percent / 100.0)::integer,
      floor(duration_days * tpl.due_percent / 100.0)::integer
    ),
    0,
    case when tpl.specialty = 'GENERAL' then 'General' else tpl.specialty end,
    tpl.phase,
    tpl.sort_order,
    true,
    tpl.template_key,
    project_row.created_by
  from public.project_task_templates tpl
  where tpl.is_active = true
    and (tpl.specialty = 'GENERAL' or tpl.specialty = any(selected_specialties))
  on conflict (project_id, template_key) do update set
    title = excluded.title,
    description = excluded.description,
    priority = case
      when public.tasks.status = 'todo' and coalesce(public.tasks.progress,0) = 0 then excluded.priority
      else public.tasks.priority
    end,
    start_date = case
      when public.tasks.status = 'todo' and coalesce(public.tasks.progress,0) = 0 then excluded.start_date
      else public.tasks.start_date
    end,
    due_date = case
      when public.tasks.status = 'todo' and coalesce(public.tasks.progress,0) = 0 then excluded.due_date
      else public.tasks.due_date
    end,
    specialty = excluded.specialty,
    phase = excluded.phase,
    sort_order = excluded.sort_order,
    auto_generated = true;

  get diagnostics affected_count = row_count;

  -- Preserve legacy category for older screens/integrations.
  update public.projects
  set category = case
      when cardinality(selected_specialties) > 1 then 'Multidisciplinar'
      when cardinality(selected_specialties) = 1 then selected_specialties[1]
      else category
    end
  where id = project_row.id
    and category is distinct from case
      when cardinality(selected_specialties) > 1 then 'Multidisciplinar'
      when cardinality(selected_specialties) = 1 then selected_specialties[1]
      else category
    end;

  return affected_count;
end;
$$;

grant execute on function public.generate_project_tasks(uuid) to authenticated;

create or replace function public.sync_project_tasks_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.generate_project_tasks(new.id);
  return new;
end;
$$;

drop trigger if exists projects_auto_generate_tasks on public.projects;
create trigger projects_auto_generate_tasks
after insert or update of specialties, start_date, deadline, priority on public.projects
for each row execute procedure public.sync_project_tasks_trigger();

-- Read access to the catalog; writes remain reserved for migrations/admin tooling.
alter table public.project_task_templates enable row level security;
drop policy if exists project_task_templates_read on public.project_task_templates;
create policy project_task_templates_read on public.project_task_templates
for select to authenticated using (true);
grant select on public.project_task_templates to authenticated;

-- Generate the plan for projects that already existed before this migration.
do $$
declare rec record;
begin
  for rec in select id from public.projects loop
    perform public.generate_project_tasks(rec.id);
  end loop;
end $$;
