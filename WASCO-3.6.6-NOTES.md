# WASCO 3.6.6 — Semantic Main Plan + Reduction Consensus

## Fixes

1. **Plan V-CAD is now the primary interactive plan.**
   - wheel = zoom
   - click + drag = pan
   - click on centerline = select duct / pipe / cable
   - click on fitting/equipment = select semantic object
   - selected object stays highlighted and shows start/end or position
   - raw CAD viewer remains available as `CAD brut`

2. **No more semantic guessing from a large parent INSERT.**
   Nested provenance like `PARENT:0:0/CHILD` only matches the terminal child handle. Selecting the parent INSERT does not arbitrarily choose the first fitting inside it.

3. **Reduction/tee selection is exact-only in raw CAD.**
   RR/RTE/RTR are not assigned by proximity fallback. The semantic main plan is authoritative for these pieces.

4. **False RR overlapping a reduced tee is suppressed.**
   A geometry reduction is removed when its CAD provenance substantially overlaps a topology-first RTE/RTR. This prevents the same physical branch/reduced tee from being published as both `RR` and `RTR`.

5. Previous guards remain active:
   - sanitary pipe/block separation
   - HVAC full geometry retention
   - leader-authoritative `COBORARE SUB GRINDA`

## Versions
- WASCO: 3.6.6
- Web: 3.6.6
- Worker: 2.5.6
- Runtime marker: `semantic-selection-v13`
