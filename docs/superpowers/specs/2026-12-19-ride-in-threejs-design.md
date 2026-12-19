# The ride in three.js: design

Date: 2026-12-19. Status: approved by the maintainer ("ya coba dulu"), starting with a spike of one stop.

## Intent

The maintainer finds the ride on `dev` (Wrapped-moments stops, soft look) very ugly and prefers the look on `main`. Two things are still wrong with `main`, though:

- the numbers and words are printed on the 3D objects, so they are hard to read when the camera stops;
- the 3D itself is too plain: everything is a box painted as a flat polygon on a 2D canvas (ADR-0023), with no real light, shadow or modelled detail.

They want a tool that can carry detailed 3D, and every number readable.

## Goals

- A ride with modelled, detailed 3D: real lighting, shadows, lamps that light the scene, parts with bevels and small detail.
- Every number and word in the 2D headline layer from `dev` (`Headline.tsx`, the scrim), none printed on the 3D.
- Each person's own data still shapes the 3D (their contribution graph, the lamps of their streak), without text on it.
- Keep what the maintainer already liked: the camera rests on a different angle at each stop, one calm glide per move, calm motion at rest, no pops or fly-aways.

## Non-goals

- Final art for all 18 stops. The spike builds one.
- New metrics or analytics: the data and the headlines stay as they are.
- The landing page's dioramas and the archetype art.

## Anti-goals

- Round, smooth shapes. The Sculta smooth model was rejected as "terlalu bulat"; bevelled, blocky parts in the archetype renders were approved (ADR-0039). Detail comes from bevels, insets, trims and light, not roundness.
- Text on 3D objects.
- A story that no longer plays, or no longer exports, on a mid-range phone.

## Constraints

- One composition still serves the web player, the MP4s and the slides (ADR-0002), all rendered in the viewer's browser (ADR-0016). The MP4 is made by `@remotion/web-renderer`.
- Animation is deterministic: driven only by the frame (`useCurrentFrame`), never by three.js's own clock or `useFrame` time.
- Public recaps show public data only (rule 6 in AGENTS.md); unchanged by this work.
- Phone export is already bound by the hardware encoder at about 55 ms a frame at 1080p ([[phone-export-bench]]). WebGL must not make it much slower.

## Approaches

1. **Live three.js in the viewer's browser (picked).** Rebuild the ride with `@remotion/three` and `@react-three/fiber`, already dependencies of `packages/video`. Detailed parts are modelled (Blender, exported as GLB) or built in code from bevelled boxes; per-person data becomes instanced geometry. Trade-off: reverses ADR-0013 and the "no WebGL" part of ADR-0023, so the page is heavier on phones and the export may be slower; the spike measures both.
2. **Pre-rendered in Blender.** The best picture and light on phones, but the world is the same for everyone: a person's data could only appear in the 2D text, and every camera move becomes video to download.
3. **Keep the 2D painter and import models into it.** No new runtime, but no real light, shadow or smooth shading: it cannot give the detail asked for. Dropped.

## Decided

- Approach 1, starting with a throwaway spike of one stop in a new composition, beside the current ride, not replacing it.
- Numbers in the headline layer only.

## The spike answers

- Does it look clearly better than `main`? (Stills in 16:9 and 9:16, shown to the maintainer.)
- Frame rate in the browser with the CPU slowed to a phone's (Chrome's CPU throttling), and a real phone if the maintainer can try a link.
- Does `@remotion/web-renderer` capture the WebGL canvas into the MP4, and how long a frame takes against the current ride.
- How heavy the page gets (three.js and model downloads).

## Left to the builder

The stop chosen for the spike, the modelling route for its detail (Blender GLB or code-built bevelled geometry), lighting and shadow settings, and how the headline layer is reused.
