# 0041. The ride is lit at dusk

- Status: Accepted
- Date: 2026-12-24
- Supersedes: "no lighting rig, no gradients" of [0021](0021-isometric-cell-and-dioramas.md) for the story ride only

## Context

After the ride's words were made readable at each stop (issue #321), the maintainer found the ride still flat: "kurang detail, pencahayaannya jelek, pewarnaannya kurang, ... terlalu flat". Every face was one unlit colour by the way it faced the world, so whenever the camera looked from the lit side the two upright faces it saw had the same colour. Nothing cast a shadow, so boxes seemed to float. Lamps and windows lit nothing round them. The stop the train rested at was lit like everything else.

The ride stays a canvas painted from primitives (ADR-0013), deterministic from the frame, inside the 4,000-primitive budget. A three.js ride is postponed to 2027. A spike on the 2D painter (dusk light, shadows, glows, a spotlit stop) was shown to the maintainer, who chose to go further with it.

## Decision

1. **The light follows the camera.** It comes from behind the scene and to the screen's left (`lightFor`, `light.ts`), so shadows always fall toward the viewer and to the right, where they are seen. It turns as smoothly as the camera does, so it never jumps.
2. **An upright face is lit by how it turns to that light.** Its colour runs from its tone's shaded colour (`right`) to its lit colour (`left`). Tops keep their tone's top. The two faces the camera sees are now always different.
3. **Warm light, cool shade.** `toneOf` mixes the top and the lit side toward warm white and the shaded side toward night blue, not toward black.
4. **An upright face darkens toward its foot**, and a wide top gets a faint warm sheen from the light's side. Both are a gradient painted over the face's own polygon (`wash`), so neither adds a primitive.
5. **A standing box casts a shadow** on the level its foot stands on: the hull of its footprint and that footprint moved along the light. All of a layer's shadows are one primitive filled once, so overlaps are no darker. Floors (thin boxes on the ground, slabs marked `under`) receive shadows and do not cast them, and are painted before them.
6. **Lamps and lit windows glow** (`TONE.lamp`, decals in `LAMP_LIGHT`): a soft additive halo, left off once it is too small to see or the face is seen edge on.
7. **A dusk sky.** The sky runs from the night overhead to violet and a low warm glow at the horizon. The night under the horizon, the far haze and the skyline take dusk colours too, so the land fades into the sky.
8. **The stop is spotlit.** While the train rests, the frame's edges sink and a warm light falls on the middle, where the camera has the station. It eases with Cell's turn to the camera (`spot`), the same ease the other stops' words fade with (#321), so nothing pops.

## Consequences

- The landing's dioramas keep ADR-0021's flat, unlit look; DESIGN.md says which look is whose.
- Gradients cost paint time on every frame; the measured cost is in the PR for #323.
- Words printed on a face sit on a colour that now depends on the light. The readability tests still hold.
- The shadow is the box's footprint swept along the light, not a soft edge, and it falls on its own level even where that level ends.
