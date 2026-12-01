# 0036. The web pages are near-black

- Status: Accepted
- Date: 2026-12-01
- Supersedes: point 1 of [0029](0029-a-look-of-our-own.md) (the warm dark set)

## Context

ADR-0029 moved the site chrome off GitHub's Primer colours onto a warm dark set (`#12110e`, `#1b1a16`, ...) so Chrome's phishing check would stop reading the pages as a copy of GitHub. It worked, but on screen the set reads brown, and the maintainer found it ugly: brown has nothing to do with a product about green contribution squares.

## Decision

The site chrome uses a near-neutral black with a faint green tint: dark like the tool people come from, leaning just enough toward the contribution greens that it never reads warm. A first try with more green in it read as green rather than black, so the tint stays small and the greens stay the one accent.

| Token   | Before    | After     |
| ------- | --------- | --------- |
| canvas  | `#12110e` | `#0d0f0e` |
| head    | `#0b0a08` | `#080a09` |
| surface | `#1b1a16` | `#141716` |
| overlay | `#26241f` | `#1c201e` |
| line    | `#3a372f` | `#2f3532` |
| fg      | `#eeeae0` | `#e8ecea` |
| muted   | `#a29d90` | `#9ca4a0` |

Green, the green button and the blue focus ring are unchanged. Every text pairing still meets WCAG 2.2 AA, with more margin than before; the measured values are in DESIGN.md.

The rest of ADR-0029 stands. The reason for leaving Primer still holds: GitHub's dark canvas is blue-grey (`#0d1117`), and a green-tinted black is plainly not it.

## Consequences

- The glass cards, the dashboard's quieter floor lines, the empty contribution cell, the share card (`server/card.tsx`) and the browser theme colour follow the new set.
- The README badges (`badge/badge.ts`) keep the warm set for now: they live on other people's profiles, not on these pages, and change in their own issue if wanted.
- The story, the video, the letter and the exports keep the brand set (ink, paper), as before.
