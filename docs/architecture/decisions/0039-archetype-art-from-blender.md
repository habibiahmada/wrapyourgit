# 0039. Archetype art from Blender

- Status: Accepted
- Date: 2026-12-11
- Supersedes: items 1, 2, 4 and 7 of [0022](0022-archetype-art-is-a-city-block.md) for the archetypes' blocks (`skin-*`); the landing's dioramas (`iso-*`) are unchanged. Also item 11 of [0035](0035-a-readme-badge-from-the-stored-public-recap.md) (the card's archetype moves) and, in item 6 of [0023](0023-the-story-is-a-train-ride.md), the archetype station playing its block's loop

## Context

ADR-0022 drew each archetype's city block in three.js and baked it as a two-second loop: a still layer and a moving Cell for the pages, and every frame for the ride. A spike rebuilt the six blocks in Sculta and rendered them in Blender Cycles with a soft look (bevelled corners, soft light, a green rim, glowing windows, round trees). The maintainer approved the renders on 2026-12-11 and chose to use them everywhere a block appears: the ride's archetype stop, the landing, the dashboard, the legal pages, the share card and the README card.

The renders carry no numbers, so they can stand in for the old art as they are. A moving take would mean animating the blocks in Blender and rendering thirty frames each on a CPU, so the first take is a still.

## Decision

1. **The blocks' sources live in the repo**: the six Sculta models as GLB in `art-src/archetypes/<id>.glb` (about 0.5 MB each) and the Blender script `scripts/blender/render-archetype.py`.
2. **One bake writes every file** (`bun scripts/render-archetypes.ts`, on a machine with Blender and ffmpeg): `skin-<id>.png` at 1200 × 900, and `skin-<id>.webp`, `.avif` and `-still.avif` at 960 wide, all with a transparent background. The ground under each island only catches shadows, and the shadows are kept within about 40 px of the block so nothing smudges a page or stops a trim. Bloom raises alpha where it spills past the block, by the glow's luminance.
3. **Every sheet is framed on its island**, not on what stands on it: the island spans the same width and its near corner stands at the same place on all six, so the plaza with Cell in its middle does too. The ride places all six with one set of numbers (`stations/archetype.ts` `FIGURE`).
4. **The blocks are stills.** `<Art>` shows `skin-*` as one picture; the ride's archetype stop draws `skin-<id>.webp`; the README card draws the still alone, without the moving layer of #211. The old loop's files (`skin-<id>-base.*`, `skin-<id>/NN.webp`) are gone.
5. **The three.js blocks are retired**: their scenes in `three/diorama/scenes.tsx`, the parts only they used in `city.tsx`, and the `skin-*` compositions of the art bake.

## Consequences

- Nothing on the archetype blocks moves for now, on any surface. A moving take is a later choice: animate the traffic in Blender and bake frames, or lay a small loop over the still.
- The landing's dioramas (`iso-*`) keep the three.js look and their two layers; the two looks now sit side by side on the landing.
- Changing a block means editing its Sculta model, exporting the GLB and running the bake (about eight minutes an archetype at 96 samples on the dev box).
