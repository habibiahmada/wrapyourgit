# Ride headline layer on main's ride (#318)

## Why

Main's ride prints every number and word on a solid inside the scene. When the camera stops, the
numbers lean and shrink with their objects, and the maintainer finds them hard to read. For the
2026 season the story keeps main's ride (roadmap, "The 2026 season"); this fixes its one big
problem.

## What changes

- **A 2D headline layer over the scene**, one block per stop: a small kicker, one big value and a
  line that says what the value means. It fades in over the last half second of the move in, holds
  through the rest, and fades out as the train leaves; it rises a little as it comes in. No pop.
  A scrim of the sky's colour sits behind it so it reads over any scene.
- **Solids lose their words and numbers.** Boards, signs and printed labels go; the solids keep
  the picture (the tower, the flag, the shelf, the bars). Pictures stay, such as language logos
  and the archetype's figure.
- **The camera leaves the headline's part of the frame free.** Portrait keeps the top band for the
  words; compact and landscape keep a left column. The station fit centres the hero and Cell in
  the rest of the frame.
- **Same layer everywhere**: the web player, the MP4, slides and PDF, in every format.
- **ADR-0040** supersedes the "every number is printed on a solid" rule.

## Rules kept

- The numbers are the ones main already computes, from the same scene models; nothing new is
  computed. Unavailable is not 0, and an estimated value says so on its line.
- Deterministic: the layer moves only from the frame.
- The public recap shows nothing private; private names follow the owner as they do now.
- The letter keeps its sheet of paper and has no headline.

## Approaches

1. **Port dev's headline layer** (`headlineBeat`, `headlineLayout`, `headlineScrim`, `Headline`)
   and write main's words for its 13 stops. Picked: its timing and scrim already work in the
   browser export, and they have tests.
2. Bigger, camera-facing boards in the scene. Rejected: text still moves with perspective and
   competes with the objects.
3. Keep the boards and add the layer. Rejected: two copies of every number.

## Left to the builder

The exact words per stop, the band sizes per layout, and which solids keep a plain board without
words where the board is part of the picture.
