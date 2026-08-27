# WASCO 3.6.7 — Single CAD Plan + Full Object Selection

## Scope

This patch replaces the temporary split between the sparse semantic V-CAD plan and the full CAD viewer. The full CAD drawing is now the single primary plan. V-CAD semantics, full-object selection/highlight and the Control Center live on that same canvas.

## Selection model

- Fittings (elbows, tees, reducers) have priority over the duct centerline underneath.
- Selecting a fitting highlights all CAD primitives that form the detected fitting, not only a short centerline stroke.
- Equipment uses its source CAD geometry for the highlight.
- Straight rectangular duct runs are split into physical pieces and highlighted as full rectangular footprints.
- Pipes/cables/other discipline items use their source CAD primitives whenever provenance is available.
- The sparse semantic trace remains only as a fallback when no CAD viewer artifact exists.

## Rectangular duct semantics

`A × B` is the duct section. It is never the stock length.

The stock length `L` for a straight rectangular duct piece is restricted by the existing piece builder to:

- 625 mm
- 1250 mm

The Control Center therefore shows `Secțiune`, `Lungime standard`, and `Debitare la` when a stock piece is cut. It no longer labels `geometryWidthMm` as `Lățime`.

## Leader annotations

The 3.6.5 rule remains: annotations such as `COBORARE SUB GRINDA` are bound by the explicit LEADER/MLEADER target. The text position or a nearby duct/fitting is not authoritative.

## Worker publication

Worker 2.5.7 now publishes enough provenance for the single-plan viewer:

- duct run `centerlineIds`, `start`, `end`
- duct piece `sourceIds`
- equipment `sourceIds`
- fitting/equipment preview source geometry
- review/equipment source geometry is retained in preview background even when sampling a large drawing

## Regression guards

`fix17-single-plan-full-object-selection` verifies:

- a resolved 400×300 run publishes start/end/provenance;
- standard straight-piece L values remain 625/1250;
- a tee preview keeps all source geometry needed for full-object highlighting.
