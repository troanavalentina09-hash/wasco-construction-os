# WASCO 3.6.8 — exact pointer selection + full fitting footprint

## Fixes

- Primary CAD viewer captures the actual pointer position and converts screen -> CAD world coordinates. Semantic selection no longer depends on `@cadview/core` providing `worldPoint` in its select event.
- Tees / elbows / reduced tees expose full-width local fitting footprints for hit-testing and highlight, instead of only a centerline or one DXF primitive.
- Rectangular reducers (`RR`) expose a tapered full-width footprint from their resolved geometry length and the two connected duct widths.
- `COBORARE SUB GRINDA` is only published when a graphical leader exists. Text-only proximity can no longer label an ordinary elbow as under-beam offset.
- Reduction-vs-tee deduplication is now spatially constrained: adjacent physical reducer + reduced tee are preserved as two pieces even if they share a connection primitive.

## Versions

- WASCO: 3.6.8
- Web: 3.6.8
- Worker: 2.5.8
- Worker marker: `exact-pointer-fitting-footprint-v15`
