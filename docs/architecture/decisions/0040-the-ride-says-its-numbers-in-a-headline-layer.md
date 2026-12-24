# 0040. The ride says its numbers in a headline layer

- Status: Accepted
- Date: 2026-12-24
- Supersedes: "Text: every number lives on an object" in
  [the story ride spec](../../superpowers/specs/2026-11-11-story-ride-design.md)

## Context

The story's ride printed every number and word on a solid in the scene: boards, signs and labels
seen through the same camera as the objects. At a stop the camera looks at the station from above
and to the side, so the numbers lean, shrink with distance and sit among the objects. The
maintainer found them hard to read, and readability tests could only keep them above a size floor,
not make them easy to take in.

## Decision

Each stop's finding is said in a flat 2D layer over the scene: a kicker, one big value and a line
(`ride/headlines.ts` for the words, `ride/headline.model.ts` for timing, layout and scrim,
`ride/Headline.tsx` for the block). It fades in as the train stops and out as it leaves, moved only
by the frame. A scrim of the sky's colour sits behind it, built from boxes with % gradient stops so
the browser export draws it the same as the player.

Solids no longer carry words or numbers; they carry the picture. Pictures that are not words stay,
such as language logos and the archetype's figure. The station camera fits the hero and Cell into
the part of the frame the layer leaves free.

## Consequences

- Numbers are upright, large and in one place at every stop, in every format and export.
- The scene has less to print, so stations get simpler.
- The words of a stop live in one file instead of across its station, which also makes them easy
  to check against the metrics.
- A stop needs a headline to say anything: a new stop adds its words to `headlines.ts`.
