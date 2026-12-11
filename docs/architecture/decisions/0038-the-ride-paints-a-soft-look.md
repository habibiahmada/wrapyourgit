# 0038. The ride paints a soft look

- Status: Accepted
- Date: 2026-12-11
- Supersedes: the hairline edge of item 10 of [0022](0022-archetype-art-is-a-city-block.md)

## Context

A Blender spike drew the ride's stations in a softer look: faces that darken toward the ground, a lit line along the top of each wall, lamps that glow, round trees and clouds, and a shadow where a box meets its plaza. The maintainer approved all twenty renders and chose to bring that feel into the ride's own painter rather than show the renders as pictures, since the renders carry sample numbers baked in. The ride stays a canvas drawn live from primitives (ADR-0013), so every change has to fit the 4,000-polygon budget and keep frames deterministic.

## Decision

1. **An upright face is shaded, not flat.** It is painted with a linear gradient from 14% toward black at its bottom edge to its own colour at its top (`SHADE`, `prims.ts`). Tops stay flat. A face that carries words, a logo or outline stays flat, so text keeps its contrast. A face smaller than half a pixel across is painted flat (`FLAT_BELOW_PX`, `paint.ts`).
2. **The hairline becomes a rim light.** Instead of a lighter outline round every face (item 10 of ADR-0022), an upright face gets one line along its top edge, its colour mixed 30% toward a pale green (`RIM_LIGHT`, `RIM_TINT`). `edge: false` still turns it off.
3. **Lamps glow.** A box marked `glow` (lamp heads, bollard and buffer lamps, gate bulbs, the beacon cap; never windows or engine decals) gets a radial halo behind it, 2.4 times its reach, at 28% alpha. A halo smaller than 16 pixels across is left off, which keeps the city overview inside the polygon budget.
4. **Trees and clouds are round.** A tree's crown is three shaded balls, or one far away (`soft.ts` `crown`). A cloud is four overlapping circles in the backdrop.
5. **A box casts a contact shadow on its plaza.** A flat dark box under each standing box (`soft.ts` `contactShadows`), painted after the slabs and before what stands on them, and grown from nothing as a falling box comes down, so nothing pops.

## Consequences

- The landing's dioramas keep their flat, unlit look; DESIGN.md says which look is whose.
- Each shaded face costs one gradient per frame. The export render time was measured against the flat painter before this was merged.
- The contact shadow is a rectangle, not a soft ellipse; a softer shape is a later choice.
