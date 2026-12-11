# The ride's soft look

Status: draft, 2026-12-11. Approach chosen by the maintainer: A (painter first, then the stations one by one).

## Why

The maintainer wants the recap to look more impressive. A spike re-modelled every station in Sculta and re-rendered it in Blender Cycles with a soft, voxel-diorama look; all 20 renders were approved on 2026-12-11 (`.spike/sculta/*-blender.png`, untracked: 14 stations, six archetype blocks). The renders cannot be used as they are: they are photos of sample data, so the numbers in them are someone else's, and a Cycles render takes minutes, while the ride is drawn in the viewer's browser for every user and every frame. So the ride's own painter learns the look, and each station takes the shape the maintainer approved.

## Goals

- The ride reads as the approved renders do: soft shading, soft corners, a calm light, a green rim on the island, a gentle glow on lamps and windows, round trees, clouds and moon.
- Each station takes the shape of its approved render, built from the user's own data.
- Nothing else about the ride changes: the camera, the timeline, the four formats, the sound, the letter.
- The six archetype blocks take their Blender look everywhere they appear: the ride, the landing, the share card.

## Non-goals

- WebGL, three.js, or any server render (ADR-0013, ADR-0016, ADR-0023 stay).
- Matching the renders pixel for pixel.
- New metrics or new copy.

## Anti-goals (a failure even if it works)

- A wrong or unlabelled number (the project's core promise, AGENTS.md).
- Too bright or too shiny: the first Blender take was rejected as "terlalu bercahaya dan terlalu berkilau". Keep it matte and calm.
- Anything that pops, flies off, or swings the camera (memory: ride visual feedback; scene-system rule 4).
- Text that reads worse than today (`readable.test.ts` stays green).
- An export noticeably slower than today.

## Constraints

- Deterministic: everything from the frame (scene-system rule 1). No `Math.random`, no CSS animation.
- Round shapes only for trees, clouds and the moon. Buildings, cars, the train and Cell stay boxes (the maintainer rejected round shapes elsewhere on 2026-12-10, and approved round soft props on 2026-12-11).
- All dev work, tests, stills and export benchmarks run on wyg-dev, never on the maintainer's laptop.
- Before the first edit to painter or station code: load `antislop:antislop`, `antislop:antislop-human`, `antislop:antislop-ui`, and run `modern-web-guidance` (search, then retrieve) for canvas 2D drawing and performance.
- One issue and branch per PR, Conventional Commits, English, no AI attribution.

## Approaches considered

- **A. Painter first, then one station at a time (chosen).** One PR teaches `prims.ts`/`paint.ts` the look, so all stations change at once; then one PR per station rebuilds its shape from the approved render, in ride order. Shows the effect early and lets the maintainer judge one slide at a time, as they have so far. Longest in total.
- B. Painter only. Fastest, but stations whose shape differs from the approved render would not match it.
- C. Everything in one PR. No half-way state, but too large to review, and one rejected station blocks the rest.
- Rejected outright: baking the renders into images (wrong numbers, fixed camera), and WebGL (ADR-0013, export cost).

## Phase 1: the painter (one PR)

Where: `packages/video/src/world/ride/prims.ts`, `paint.ts`, `RideCanvas.tsx`, plus `land.ts` and `stations/scenery.ts` for the round props.

1. **Soft shading.** A box face is painted with a gentle vertical gradient instead of one flat colour: its own tone at the top, a few percent darker at the bottom. A top face stays flat. The `poly` prim gains an optional second colour; the painter builds a linear gradient between the face's top and bottom edge on screen.
2. **Soft corners.** The hairline edge in a lighter shade (`EDGE_LIGHT`) gives way to a thin light line along a face's top edge only, so a corner reads as bevelled rather than outlined.
3. **Glow.** A box marked with a new `glow` flag gets a soft halo behind it: a radial gradient from a warm low-alpha colour to transparent, drawn as its own prim just behind the box. The flag is set by hand on lamp boxes only. Lit windows and the engine's lamps are painted decals, not boxes; a halo on each would add hundreds of shapes a frame, so they get none in phase 1. `lit` keeps its meaning (skip the fog) and gives no halo, because large lit objects (the envelope, the trophy, the record tower) would glow far too much. Strength is low (the anti-goal above). _(Builder's call.)_
4. **Green rim.** Every station plaza already has a green edge (`stations/kit.ts` `plaza`), like the plinth in the renders; the light top edge of item 2 is tinted a pale green, as the render's rim light tints the edges it catches. The town round the plaza stays: the renders show each station alone on a dark void, but in the ride the camera glides through one town, and removing it would change the ride's world. _(Builder's call.)_
5. **Contact shadow.** A soft dark ellipse under each box that stands on the plaza, so things sit on the ground.
6. **Round soft props.** Trees (`land.ts`, `stations/scenery.ts`) move from boxes to `ball` prims: a trunk box and two or three overlapping balls in two greens. `ball` is already used by `closing.ts`, `languages.ts` and `train.ts`, so a change to how balls are painted shows there too; check those stills. Clouds are flat screen shapes in `backdrop.ts`, not solids: they become clusters of 2D circles there, with no new parallax or export cost. The moon in `backdrop.ts` is already a crescent and stays. The ride keeps its night sky; the renders' dark void was only the render's backdrop. _(Builder's call.)_

Checks: unit tests for the new prim fields and the gradient/halo maths (`prims.test.ts`, `paint.test.ts`); `readable.test.ts` and the rest of `bun test` green; stills of every station in all four formats, side by side with its Blender render, sent to the maintainer; export time per frame for one 9x16 ride, before and after, on wyg-dev. Budget (builder's call): no more than 15% slower; if it is, drop the costliest effect first and say which.

## Phase 2: the stations (one PR each, in ride order)

For each stop: compare today's station still with its approved render; where the shape differs, rebuild the hero in its `stations/<kind>.ts` from the render's design (its Sculta script in `.spike/sculta/` gives the parts and proportions), keep its numbers data-driven, and keep `stations.test.ts` and `readable.test.ts` green. Where today's station already matches, the PR is skipped and the maintainer is told.

Words and numbers in a render follow one rule _(builder's call)_: a label or value is kept only if `RecapData` already has it (the year, the busiest month's name, the total). Nothing new is computed and no schema change is made. A render's sample text that has no source in the data (for example the closing's podium, or "SEE YOU IN 2027" if the closing has no such line today) is dropped or kept as plain decoration with no number, and the station's PR names every such choice for the maintainer.

| Stop        | File             | Approved render                               | Design notes from the spike                              |
| ----------- | ---------------- | --------------------------------------------- | -------------------------------------------------------- |
| hello       | `hello.ts`       | `hello-blender.png`, `engine2-blender.png`    | Cell's engine                                            |
| first-day   | `firstDay.ts`    | `firstday2-blender.png`                       |                                                          |
| private     | `private.ts`     | `private-blender.png`                         |                                                          |
| city        | `city.ts`        | `city2-blender.png`                           | the year's 52x7 graph as a skyline, total on a billboard |
| busiest     | `busiest.ts`     | `busiest2-blender.png`                        | the month page as plaza, the day a tower with #1         |
| rhythm      | `rhythm.ts`      | `rhythm2-blender.png`                         | wagons loaded with crates by weekday share               |
| languages   | `languages.ts`   | `languages4-blender.png`                      | a monitor and keyboard showing GitHub's Languages panel  |
| projects    | `projects.ts`    | `projects4-blender.png`                       | folders on a shelf, length = commits                     |
| community   | `community.ts`   | `observatory5-blender.png`                    | observatory, star count on a plinth                      |
| engineering | `engineering.ts` | `engineering4-blender.png`                    | git graph on the ground: main, merged and open branches  |
| archetype   | `archetype.ts`   | `skin_*-blender.png`, `nightowl-blender4.png` | see below                                                |
| versus      | `versus.ts`      | `versus5-blender.png`                         | classic balance scale, blocks per 100 contributions      |
| letter      | `letter.ts`      | `letter5-blender.png`                         | giant envelope, red post box, Cell                       |
| closing     | `closing.ts`     | `closing5-blender.png`                        | finish arch, podium, trophy, Cell                        |

**Archetype.** Unlike the others, this station already shows a picture: a baked 30-frame loop of the landing's `skin-*` block (`archetypeFigures`, `public/art/`). The Blender renders of the six blocks carry no numbers, so they can replace that loop. The same `public/art/skin-*` frames also feed the landing's diorama, the share card (`apps/web/src/server/card-art.ts`, `card.tsx`) and `components/art.tsx`, The maintainer chose to use the new art everywhere: the ride, the landing and the share card all show the Blender blocks, from one set of files. The spike made stills only; a moving loop means animating the traffic in Blender, so the first take is a still with a transparent background, rendered on wyg-dev (Blender 5.3 is installed there). `FIGURE` (`anchor`, `reach`, `spread`) is re-measured for the new sheet, and so is every other place that frames these files (the landing's diorama, `card-art.ts`, `art.tsx`). Where a place played the 30-frame loop, it shows the still until a moving take exists; the PR says so, with stills of the landing and a share card. _(Builder's call, apart from where it goes.)_ This is its own PR, after the painter PR.

## Left to the builder

- The exact gradient strength, halo size and rim colour, tuned against the renders in stills.
- How balls sort against boxes in the painter's far-to-near order, if it needs care.
- Splitting phase 1 into smaller commits.
