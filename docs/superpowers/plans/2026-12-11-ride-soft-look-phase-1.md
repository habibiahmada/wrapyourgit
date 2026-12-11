# The ride's soft look, phase 1 (the painter) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Teach the ride's canvas painter the soft look of the approved Blender renders (shaded faces, a light top edge, halos on lamps, shaded round trees, contact shadows, round clouds), so every station changes at once.

**Architecture:** `prims.ts` turns solids into flat primitives; it gains a few optional fields (`shade`, `rim` on polygons, `shade` on circles, a new `halo` primitive). `paint.ts` draws those with canvas gradients. New `soft.ts` holds the shared tree crown and contact shadows; `land.ts`, `stations/scenery.ts`, `stations/index.ts` and `backdrop.ts` use them. No change to the camera, timeline or stations' heroes.

**Tech Stack:** TypeScript (strict, `noUncheckedIndexedAccess`), bun test, Canvas 2D, Remotion 4, Biome.

**Spec:** `docs/superpowers/specs/2026-12-11-ride-soft-look-design.md`

## Global Constraints

- Every dev command (`bun install`, `bun test`, `bun run typecheck`, `bun run lint`, stills, renders) runs on wyg-dev (`ssh wyg-dev`, repo `~/projects/wrapyourgit`), never on the laptop. Edit on the laptop, push the branch, pull on wyg-dev.
- Before the first edit to `paint.ts`/`prims.ts`: load `antislop:antislop`, `antislop:antislop-human`, `antislop:antislop-ui`, and run `modern-web-guidance` (search "canvas 2d gradient performance", then retrieve).
- Deterministic: everything from the frame; noise only from `random(seed)`. No `Math.random`, `Date.now`, CSS animation.
- Round shapes only for trees and clouds. Buildings, cars, the train, Cell stay boxes.
- Matte and calm: the first Blender take was rejected as "terlalu bercahaya dan terlalu berkilau".
- Halo only on lamp boxes (`TONE.lamp` with `lit: true`). Lit windows and the engine's lamps are decals, not boxes, and get no halo in this PR (cost: hundreds of halos a frame).
- `lit` keeps its meaning (skip the fog) and gives no halo.
- Export budget: a 9x16 ride renders no more than 15% slower than before; if it is, drop the costliest effect first and say which in the PR.
- Git: issue → `gh issue develop N --name feat/N-ride-soft-look --base main --checkout`; Conventional Commits in English; no AI attribution; `gh` account `habibiahmada`; never push to main; merge only after the maintainer's OK and green CI.
- Comments explain why, not what (AGENTS.md).

## Review Focus

1. A face seen nearly edge-on: the bottom and top edges' midpoints land within a pixel of each other on screen. A zero-length linear gradient paints nothing, so the face must fall back to a flat fill (Task 1 test).
2. A face that carries printed text: a gradient behind words lowers their contrast at the bottom. Faces with `texts` or a `logo` stay flat (Task 2 test).
3. The city overview: hundreds of trees seen from far above. A crown there is one ball, and a halo or ball under 2 px on screen is not drawn (Task 3, Task 4 tests).
4. A turned box (`yaw`): shading must still run from its bottom edge up, not along the turn (Task 2 test).
5. A box that is not standing on the plaza (a sign high on posts, Cell on a podium) must not get a contact shadow on the floor (Task 5 test).

---

### Task 0: Issue, branch, and the "before" benchmark

**Files:**

- Add: `docs/superpowers/specs/2026-12-11-ride-soft-look-design.md`, this plan (both already written, uncommitted).

- [ ] **Step 1:** `gh auth status` shows `habibiahmada` active; `git config user.email` belongs to it.
- [ ] **Step 2:** Create the issue: `gh issue create --title "feat(video): soft look for the ride's painter" --assignee @me --label <existing label from gh label list>`, body: the goal above plus done criteria (stills of every station in four formats beside their renders, export within 15%, all checks green).
- [ ] **Step 3:** Branch from main: `gh issue develop N --name feat/N-ride-soft-look --base main --checkout`.
- [ ] **Step 4:** Commit the spec and plan: `git commit -m "docs: design and plan for the ride's soft look"`. Push.
- [ ] **Step 5 (wyg-dev):** Measure the baseline: `cd packages/video && time bunx remotion render src/index.ts ride-9x16 /tmp/ride-before.mp4 --frames=0-599`. Note the wall time. Run `bun scripts/ride-stills.ts <kind> ~/stills-before --format <id>` for every kind in `RIDE_KINDS` and all four formats, for the before/after sheet.

### Task 1: The painter draws shaded faces, a rim line, halos and shaded circles

**Files:**

- Modify: `packages/video/src/world/ride/prims.ts` (the `Prim` union, lines ~90-125)
- Modify: `packages/video/src/world/ride/paint.ts`
- Test: `packages/video/src/world/ride/paint.test.ts`

**Interfaces:**

- Produces:
  - `poly` prim gains `shade?: string` (the colour at the face's bottom edge; `fill` is the top) and `rim?: string` (a line along `pts[2]`→`pts[3]`, the face's top edge). Corners are bottom-left, bottom-right, top-right, top-left, as `FACES` already orders them.
  - `circle` prim gains `shade?: string` (the colour at the rim; `fill` is the lit centre).
  - New prim `{ kind: "halo"; x: number; y: number; r: number; color: string; depth: number }`.
  - `Brush` adds `"createLinearGradient" | "createRadialGradient"`.

- [ ] **Step 1: Write the failing tests** (extend `recorder()` with `createLinearGradient(x0,y0,x1,y1)` and `createRadialGradient(...)` that log `lin x0,y0>x1,y1` / `rad ...` and return an object whose `addColorStop(o, c)` logs `stop o c`):
  - `"a shaded face fills with a gradient from its bottom edge up"`: poly with `pts [[0,10],[10,10],[10,0],[0,0]]`, `fill "#888888"`, `shade "#555555"` logs `lin 5,10>5,0`, `stop 0 #555555`, `stop 1 #888888`, then a fill.
  - `"a shaded face seen edge-on falls back to a flat fill"`: pts whose bottom and top midpoints are 0.4 px apart log no `lin`, and `fill #888888`.
  - `"a rim is one line along the face's top edge"`: `rim "#cfe9d4"` logs `M10,0`, `L0,0`, `stroke #cfe9d4` after the fill.
  - `"a halo is a radial gradient fading to clear"`: logs `rad x,y,0>x,y,r`, `stop 0 <color>`, `stop 1 rgba(0,0,0,0)`, an `arc`, a fill.
  - `"a shaded circle is lit from the upper left"`: logs `rad` with the inner centre at `(x - 0.35r, y - 0.35r)`, stops `fill` then `shade`.
  - Keep `"a style the brush already holds is not set again"` passing for flat prims.
- [ ] **Step 2:** Run on wyg-dev: `bun test packages/video/src/world/ride/paint.test.ts`. Expected: the five new tests FAIL.
- [ ] **Step 3:** Implement in `paint.ts`. A gradient is not cached in `fill`/`stroke` (reset the cache to `null` after setting one). The flat-fill fallback threshold is 0.5 px between the two midpoints. The halo's outer stop is transparent; its inner colour already carries its alpha.
- [ ] **Step 4:** Run the same test file. Expected: PASS. Then `bun run typecheck` (the `Prim` union is matched exhaustively elsewhere; add the `halo` case wherever `satisfies never` complains).
- [ ] **Step 5:** Commit `feat(video): paint shaded faces, rims, halos and shaded circles`.

### Task 2: Boxes come out shaded, with a light top edge

**Files:**

- Modify: `packages/video/src/world/ride/prims.ts` (`scenePrims`, the face loop near line 300; `EDGE_LIGHT`)
- Test: `packages/video/src/world/ride/prims.test.ts`

**Interfaces:**

- Consumes: Task 1's `shade` and `rim` on `poly`.
- Produces: constants `SHADE = 0.14` (how far toward black a face's bottom is) and `RIM_LIGHT = 0.3` (how far a rim is toward `RIM_TINT = "#c8f7d2"`), both exported for tuning.

- [ ] **Step 1: Write the failing tests:**
  - `"an upright face is shaded toward its bottom and has a light top edge"`: a plain box's front face has `shade === mixHex(fill, "#000000", SHADE)` and `rim === mixHex(fill, RIM_TINT, RIM_LIGHT)`, and its `stroke` equals its `fill` (no hairline round the face).
  - `"a top face stays flat"`: its `shade` and `rim` are undefined.
  - `"a face with words or a logo stays flat"`: a box with `texts` on `front` has no `shade` on that face.
  - `"edge: false and outline boxes get no rim"`.
  - `"a turned box is shaded from its own bottom edge"`: with `yaw = 0.7`, the front face's `pts[0]` and `pts[1]` are its two lowest corners on screen.
  - Update the existing `"only the faces toward the camera are drawn, each in its tone"` and the fog test if they assert the old hairline.
- [ ] **Step 2:** Run `bun test packages/video/src/world/ride/prims.test.ts`. Expected: new tests FAIL.
- [ ] **Step 3:** Implement in `scenePrims`: upright, filled, non-outline faces without texts/logo get `shade` and (unless `edge === false`) `rim`; `stroke` becomes the face's own fill so neighbouring faces still close their seams. `shade` and `rim` go through `fogged` like `fill`. Remove `EDGE_LIGHT`.
- [ ] **Step 4:** Run the whole ride suite: `bun test packages/video/src/world/ride`. Expected: PASS, including `readable.test.ts`.
- [ ] **Step 5:** Commit `feat(video): shade the ride's boxes and light their top edges`.

### Task 3: Lamps glow

**Files:**

- Modify: `packages/video/src/world/ride/prims.ts` (`Box` gains `glow?: boolean`; `scenePrims` emits a halo)
- Modify: every box made with `TONE.lamp` and `lit: true` in `land.ts`, `stations/kit.ts`, `stations/scenery.ts`, `stations/busiest.ts`, `stations/letter.ts`, `stations/closing.ts` (add `glow: true`; leave other `lit` boxes alone)
- Test: `packages/video/src/world/ride/prims.test.ts`, `stations/stations.test.ts`

**Interfaces:**

- Produces: `Box.glow`; constants `HALO_REACH = 2.4` (halo radius over the box's projected half-diagonal) and `HALO_ALPHA = 0.28`.

- [ ] **Step 1: Write the failing tests:**
  - `"a glowing box has a halo just behind it"`: one `halo` prim, centred on the box's projected centre, `depth` greater than every face of that box and less than the next farther solid, `color` = the box's top tone at `HALO_ALPHA`.
  - `"a halo under 2 px across is not drawn"`: the same box 400 units away has no halo.
  - `"a lit box without glow has no halo"`.
  - In `stations.test.ts`: `"every lamp glows, and nothing else does"`: across all stations built from `sampleRecap`, every box with `tone === TONE.lamp && lit` has `glow`, and every box with `glow` has `tone === TONE.lamp`.
- [ ] **Step 2:** Run both files. Expected: FAIL.
- [ ] **Step 3:** Implement the halo in `scenePrims`, and add `glow: true` at the lamp sites (find them with `rg -n "TONE.lamp" packages/video/src/world/ride`).
- [ ] **Step 4:** Run `bun test packages/video/src/world/ride`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(video): a soft halo round the ride's lamps`.

### Task 4: Round trees

**Files:**

- Create: `packages/video/src/world/ride/soft.ts`
- Modify: `packages/video/src/world/ride/prims.ts` (`Ball` gains `shade?: boolean` and `tag?: string`; a shaded ball's circle gets `shade = mixHex(color, "#000000", 0.35)` through the fog; a ball under 2 px is dropped)
- Modify: `packages/video/src/world/ride/place.ts` (export `placed`, moved from `stations/closing.ts:263`)
- Modify: `land.ts` (the tree prop, ~lines 235-255; the bush stays a box), `stations/scenery.ts` (`tree()`, ~line 288)
- Test: `packages/video/src/world/ride/soft.test.ts`, `prims.test.ts`

**Interfaces:**

- Consumes: `placed(c: V3, yaw: number, dx: number, dy: number, z: number): V3` from `place.ts`.
- Produces: `crown(c: V3, yaw: number, dx: number, dy: number, z: number, s: number, opts: { tag: string; far: boolean }): Ball[]` in `soft.ts`. Near: three shaded balls (one `TONE.leaf.top` of radius `0.62 s` at `z + 0.55 s`, two `TONE.leafTop.top` of radius `0.42 s` above it, offset `±0.25 s` across). Far (`far: true`): one ball, radius `0.7 s`.

- [ ] **Step 1: Write the failing tests** in `soft.test.ts`:
  - `"a near crown is three shaded balls inside the old leaf box's footprint"`: three balls, all `shade: true`, every ball's centre within `0.55 s` of `(c + dx, dy)` horizontally, lowest ball's bottom at or above `z`.
  - `"a far crown is one ball"`.
  - `"a crown turns with its group"`: `yaw = π/2` moves an offset ball from +x to +y.
  - In `prims.test.ts`: `"a shaded ball's circle carries a darker rim colour"`, `"a ball under 2 px is dropped"`.
- [ ] **Step 2:** Run both files. Expected: FAIL.
- [ ] **Step 3:** Implement `crown`; move `placed`; replace the two leaf boxes in both tree sites with `crown(...)`, passing `far: ctx.overview >= NEAR` in scenery and `far: false` in land (land's trees are seen only near the rail). Keep the trunk boxes.
- [ ] **Step 4:** Run `bun test packages/video/src/world/ride`. Fix any scenery/land tests that counted leaf boxes by tag (balls now carry the same `tag`).
- [ ] **Step 5:** Commit `feat(video): round, shaded trees in the ride`.

### Task 5: Contact shadows on the plaza

**Files:**

- Modify: `packages/video/src/world/ride/soft.ts`
- Modify: `packages/video/src/world/ride/stations/index.ts` (`inTown`)
- Test: `packages/video/src/world/ride/soft.test.ts`

**Interfaces:**

- Produces: `contactShadows(solids: readonly Solid[], floorZ: number): Box[]`. For every `Box` with `|at[2] - floorZ| < 0.01`, not `under`, not tagged `plaza`/`step`, footprint at least 0.3 on each side: a flat box `size [w + 0.24, d + 0.24, 0.01]` centred on it, same `yaw`/`pivot`, `at[2] = floorZ + 0.005`, tone `toneOf("#1a2029")`, `edge: false`, `under: 1`, `tag: "shadow"`.

- [ ] **Step 1: Write the failing tests:**
  - `"a box standing on the floor gets a slightly larger shadow under it"`.
  - `"a box above the floor gets none"` (at `floorZ + 1.2`).
  - `"the plaza and thin posts get none"` (tag `plaza`; a 0.12-wide pole).
  - `"a turned box's shadow turns with it"`.
- [ ] **Step 2:** Run `bun test packages/video/src/world/ride/soft.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement; in `inTown`, after the hero is built, append `contactShadows(solids, slab.at[2] + slab.size[2])` for the hero's solids only (not the scenery).
- [ ] **Step 4:** Run `bun test packages/video/src/world/ride`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(video): contact shadows under the station's hero`.

### Task 6: Round clouds

**Files:**

- Modify: `packages/video/src/world/ride/backdrop.ts` (the cloud loop, ~lines 89-106)
- Test: `packages/video/src/world/ride/backdrop.test.ts`

- [ ] **Step 1: Write the failing test** `"a cloud is a cluster of four overlapping circles"`: for a fixed camera, the prims between the stars and the island are `circle`s, in groups of four of one colour, each group's circles overlapping (centre distance < sum of radii).
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Replace the three rects with four circles of the same tones and footprint (`w` wide, about `2.5 h` tall), radii and offsets from `random("cloud-puff-<k>-<i>")`.
- [ ] **Step 4:** Run `bun test packages/video/src/world/ride/backdrop.test.ts`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(video): round clouds in the ride's sky`.

### Task 7: Check, tune, and open the PR

- [ ] **Step 1 (wyg-dev):** `bun run typecheck && bun test && bun run lint`. All green.
- [ ] **Step 2:** Stills of every kind in `RIDE_KINDS`, all four formats, plus `--fixture empty` and `--fixture busy` for `city`, into `~/stills-after`. Build one sheet per station with ffmpeg `xstack`: before | after | its Blender render (`.spike/sculta/*-blender.png`, mapping in the spec's table). Tune `SHADE`, `RIM_LIGHT`, `HALO_ALPHA` only if a sheet reads too bright, too dark or shiny; re-run tests after any change.
- [ ] **Step 3:** Benchmark: the same `remotion render` as Task 0 Step 5. Within 15% of the baseline, or drop the costliest effect and note it.
- [ ] **Step 4:** Check the stations that already used balls (`closing` confetti, `languages`, the train's smoke) look unchanged: they are not `shade: true`.
- [ ] **Step 5:** `graphify update .`, push, open the PR: Conventional title `feat(video): soft look for the ride's painter`, summary, how to test, before/after/render sheets, benchmark numbers, `Closes #N`. Self-review comment with what was checked (stills only, not motion, unless a video was watched). Send the sheets to the maintainer; wait for their OK before merge.

---

## After phase 1 (separate plans, written when each starts)

- **Archetype art PR:** render the six `skin_*` blocks as stills with a transparent background in Blender on wyg-dev; replace the `public/art/skin-*` loop everywhere (ride `archetype.ts`, landing `three/diorama`, `server/card-art.ts`, `card.tsx`, `components/art.tsx`); re-measure `FIGURE` and each place's framing; stills of the landing and a share card in the PR.
- **One PR per station, in ride order** (hello, first-day, private, city, busiest, rhythm, languages, projects, community, engineering, versus, letter, closing): compare the station's still with its render; rebuild the hero's shape where it differs, keeping every number from `RecapData`; skip and tell the maintainer where it already matches. Each waits for the maintainer's OK before the next.
