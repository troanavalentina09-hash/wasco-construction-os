WASCO CONSTRUCTION OS — FULL 3.6.20
==================================

Versiune aplicatie: 3.6.20
Worker V-CAD: 2.5.20
Mobile: 1.1.1

Aceasta este varianta cumulativa completa a proiectului, nu un patch.
Include web, mobile, worker V-CAD, packages, scripturi si testele V-CAD pana la fix25.

Pornire web (PowerShell):
  cd "C:\cale\catre\WASCO-CONSTRUCTION-OS-V3.6.20-FULL"
  pnpm install
  pnpm dev:web

Verificare:
  pnpm check

Worker Railway:
  services\vcad-worker

Nota:
  node_modules nu este inclus in arhiva; dependentele se instaleaza local cu pnpm install.
  Versiunea 3.6.20 restaureaza pipeline-ul artefactului CAD complet pentru viewer.
