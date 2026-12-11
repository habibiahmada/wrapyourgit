# Archetype Art From Blender Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the six archetype city blocks (`skin-*`) everywhere they appear (ride, landing, dashboard, legal pages, share card, README card) with the approved Blender renders, as one still per archetype.

**Architecture:** The six Sculta models (GLB) and a Blender script go into the repo as the bake's source. One bake writes every `skin-<id>` file the pages already ask for, as stills with a transparent background. Consumers that played a loop (the ride's 30 frames, the two-layer `<Art>`, the README card's moving layer) show the still. The three.js `skin-*` bake is retired.

**Tech Stack:** Blender 5.3 (Cycles, on wyg-dev), bun, sharp, Remotion canvas, Next.js 16.

**Spec:** `docs/superpowers/specs/2026-12-11-ride-soft-look-design.md` ("Archetype", Goals).

## Global Constraints

- Every PR merges into `dev`, not `main` (maintainer, 2026-12-11).
- All dev work (bake, tests, typecheck, lint, renders, browser) runs on wyg-dev; the laptop only edits, runs git/gh.
- One set of files: `packages/video/public/art/skin-<id>.{png,webp,avif}` and `skin-<id>-still.avif`, 1200 × 900, transparent background, same ids as today (`builder`, `consistent`, `explorer`, `collaborator`, `night-owl`, `open-sourcer`).
- Source models: `skin_<id>.glb` from the spike; night owl is `archetype6.glb` (render `nightowl-blender4.png`).
- The look must match the approved renders, minus their dark ground: same camera, lights, bevels, bloom.
- No numbers or words baked into the art.
- Reduced motion keeps working: a still is already motionless, so every reduced-motion branch for `skin-*` just shows it.

## Review Focus

1. Cell's place on the sheet moved: the ride's `FIGURE` (`anchor`, `reach`, `spread`) must put Cell's feet on the stage in all four formats, with the title board still behind the block.
2. The share card trims and scales `skin-<id>.png`; a sheet with soft bloom at its edges could trim wider than the block.
3. Bloom on a transparent background: glow outside the block must raise alpha, or it disappears (or turns into a dark fringe).
4. Nothing still asks for a deleted file (`skin-<id>-base.*`, `skin-<id>/NN.webp`): a 404 shows as a broken image on the page and a missing picture in the ride's export.
5. `apps/web/public/art` (git-ignored) must not keep serving stale loops locally after the bake.

---

### Task 1: The bake

**Files:**

- Create: `art-src/archetypes/<id>.glb` (six), `scripts/blender/render-archetype.py`, `scripts/render-archetypes.ts`
- Create: `packages/video/src/art-files.test.ts`
- Replace: `packages/video/public/art/skin-<id>.{png,webp,avif}`, `skin-<id>-still.avif`
- Delete: `packages/video/public/art/skin-<id>-base.{webp,avif}`, `packages/video/public/art/skin-<id>/`

- [ ] **Step 1: Failing test** `art-files.test.ts`: for each archetype id, `skin-<id>.png` is 1200 × 900 (read the PNG IHDR), its four corner pixels have alpha 0 (decode with sharp from `apps/web`'s `next` resolution, as `badge-art.ts` does), and neither `skin-<id>-base.webp` nor the folder `skin-<id>/` exists.
- [ ] **Step 2: Run** `bun test packages/video/src/art-files.test.ts`. Expected: FAIL, because `skin-<id>-base.webp` and the frame folder still exist.
- [ ] **Step 3:** `render-archetype.py` from `.spike/sculta/render_soft.py`: `film_transparent = True`, the ground plane becomes a shadow catcher (`is_shadow_catcher`), resolution 1200 × 900 with `ortho_scale` fitted to the wider of the two ratios, bloom raises alpha to at least the glow's luminance. `render-archetypes.ts` runs Blender per id (`blender -b -P ... -- <glb> <png> 1200 900 <samples>`), then writes `.webp` (still), `.avif` and `-still.avif` with sharp / `scripts/lib/avif.ts`, and deletes the base files and the frame folder.
- [ ] **Step 4:** Run the bake on wyg-dev; look at each still against its approved render.
- [ ] **Step 5: Run** the test. Expected: PASS.
- [ ] **Step 6: Commit** `feat(art): bake the archetype blocks from Blender` (sources and script) and `chore(art): replace the archetype art with the Blender stills` (binary files), separately.

### Task 2: Retire the three.js archetype bake

**Files:** `packages/video/src/art.ts`, `Root.tsx`, `three/ArtStill.tsx`, `three/diorama/scenes.tsx`, `cast.ts`, `scripts/render-art.ts`, `scripts/art-avif.ts`

- [ ] `WEB_ART_IDS` no longer lists `skin-*` (the `ArtId` type keeps them: the files still exist). `ArtStill` and `Root` lose the `skin-*` branch; `render-art.ts` and `art-avif.ts` say `skin-*` comes from `render-archetypes.ts`. Delete the archetype block scenes and the `place` in `cast.ts` only if nothing else references them (typecheck and Biome's unused checks decide).
- [ ] Run `bun test packages/video && bun run typecheck`. Expected: PASS.
- [ ] Commit `refactor(video): stop baking the archetype blocks in three.js`.

### Task 3: Pages show the still

**Files:** `apps/web/src/components/art.tsx` (+ its test if one exists)

- [ ] Failing test (or, with no test file, a new `art.test.tsx` rendering `<Art id="skin-builder">` to static markup): no `-base.` source, one `<picture>`, `/art/skin-builder.avif` and `.webp`. `iso-*` keeps two layers.
- [ ] `layered` is `id.startsWith("iso-")`.
- [ ] Test passes; commit `feat(web): show the archetype art as one still`.

### Task 4: The ride's archetype station

**Files:** `packages/video/src/world/ride/stations/archetype.ts`, `stations.test.ts`

- [ ] Update the two archetype tests first: the figure's `href` is `art/skin-<id>.webp`; `archetypeFigures(sampleRecap)` is that one file; the figure is the same at every frame. Run: FAIL.
- [ ] `archetypeFigures` returns `[`art/skin-${id}.webp`]`; drop `LOOP` and `HOLD`. Re-measure `FIGURE` from the new sheet: `anchor` is Cell's feet as a fraction of 1200 × 900, `reach` and `spread` in the same units as today (Cell about three units tall).
- [ ] Tests pass (update the `frames.test.ts` hashes if the picture is meant to change); stills of the archetype station in all four formats (`bun scripts/ride-stills.ts archetype dir`, `--format 1x1`, etc.).
- [ ] Commit `feat(video): the ride's archetype stop shows the Blender block`.

### Task 5: The README card

**Files:** `scripts/badge-art.ts`, `apps/web/src/badge/archetype-art.ts` (generated), `apps/web/src/badge/badge.ts`, `badge.test.ts`

- [ ] Update the badge tests first: the diorama is one `<image>` of the still, no `.ds`/`.dm` classes, the `MOTION` style keeps only the entrance rules. Run: FAIL.
- [ ] `badge-art.ts` drops `encodeMotion`; `ARCHETYPE_ART[id]` is `{ diorama }`. `diorama()` in `badge.ts` returns the still alone. Regenerate with `bun scripts/badge-art.ts`.
- [ ] Tests pass; commit `feat(web): the README card shows the archetype still`.

### Task 6: Docs

- [ ] ADR-0039 supersedes ADR-0022 items 4 and 7 for `skin-*` (the loop and the two layers): the archetype art is a Blender still, its source in `art-src/archetypes`, baked by `scripts/render-archetypes.ts`. DESIGN.md's "City blocks and dioramas" and "Baked loops" lines follow. Commit `docs: record the Blender archetype art in ADR-0039`.

### Task 7: Check it everywhere

- [ ] On wyg-dev: `bun run typecheck && bun test && bun run lint`.
- [ ] Screenshots: the landing's archetype section and the dashboard (dev server forwarded to the laptop), the share card (`/api/card` or its script), the README card (`scripts/badge-preview.ts`), the ride's archetype stop in four formats. Send them to the maintainer.
- [ ] PR into `dev`, `Closes #<issue>`, self-review comment.
