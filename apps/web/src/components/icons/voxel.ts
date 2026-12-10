/*
 * The dashboard's icons, built from the same isometric boxes as the landing and the story's city
 * (components/landing/iso.ts), so an icon reads as a small piece of that world instead of a glyph
 * from a stock set. Each icon is a list of boxes on a grid of at most four units a side, with one
 * lit box where the eye should land. Pure data, so the shapes are tested with bun.
 */

import { type Box, type Pane, TONES, type Tone, type Vec } from "../landing/iso";

export type VoxelIconId =
  | "contributions"
  | "active-days"
  | "streak"
  | "commits"
  | "pull-requests"
  | "reviews"
  | "issues"
  | "repositories"
  | "private"
  | "languages"
  | "activity"
  | "compare"
  | "starred"
  | "archetype"
  | "download"
  | "readme";

const { lit, mid, low, faint } = TONES;
/**
 * The neutral body of an icon. The landing's `dark` tone is drawn for a hairline to outline it;
 * without one it sinks into the panel, so icons use this lighter grey stone instead.
 */
const dark: Tone = { top: "#4a524e", left: "#343a37", right: "#2a2f2c" };

/** A box without the hairline edge: at 24 to 40 px the outline would be all you see. */
const box = (at: Vec, size: Vec, tone: Tone, panes?: Pane[]): Box => ({
  at,
  size,
  tone,
  edge: false,
  ...(panes ? { panes } : {}),
});

/** Columns standing in a row along x, the tallest lit: the shape of a count going up. */
function columns(heights: readonly number[], width: number, gap: number, litIndex: number): Box[] {
  return heights.map((h, i) =>
    box([i * (width + gap), 0, 0], [width, 1, h], i === litIndex ? lit : i % 2 ? mid : low),
  );
}

export const VOXEL_ICONS: Record<VoxelIconId, Box[]> = {
  // Four columns of rising height, like the year's cells stacking up.
  contributions: [
    box([0, 0, 0], [1, 1, 3], lit),
    box([1.1, 0, 0], [1, 1, 2.1], mid),
    box([0, 1.1, 0], [1, 1, 1.6], mid),
    box([1.1, 1.1, 0], [1, 1, 1], low),
  ],
  // A slab with a three by three of day tiles, some lit: a week strip of the calendar.
  "active-days": [
    box([0, 0, 0], [3.2, 3.2, 0.3], dark),
    ...[0, 1, 2].flatMap((row) =>
      [0, 1, 2].map((col) =>
        box(
          [0.2 + col, 0.2 + row, 0.3],
          [0.8, 0.8, 0.25],
          (row + col) % 3 === 0 ? lit : (row * col) % 2 ? mid : faint,
        ),
      ),
    ),
  ],
  // A staircase: each day on top of the last.
  streak: columns([0.7, 1.4, 2.1, 2.8], 0.9, 0.15, 3),
  // Three commits riding one rail, the newest lit.
  commits: [
    box([0, 0.1, 0], [3.4, 0.6, 0.2], dark),
    box([0.1, 0, 0.2], [0.8, 0.8, 0.8], low),
    box([1.3, 0, 0.2], [0.8, 0.8, 0.8], mid),
    box([2.5, 0, 0.2], [0.8, 0.8, 0.8], lit),
  ],
  // Two towers, a branch and its base, joined by a lit bridge: the merge.
  "pull-requests": [
    box([0, 0, 0], [1, 1, 2.4], mid),
    box([2.2, 0, 0], [1, 1, 1.6], low),
    box([1, 0.25, 1.1], [1.2, 0.5, 0.4], lit),
  ],
  // A block looking at a lit piece of work in front of it.
  reviews: [
    box([0, 0, 0], [1.2, 1.2, 1.8], dark, [
      { face: "right", u: [0.3, 0.7], z: [1.1, 1.4], fill: lit.top },
    ]),
    box([1.8, 0.2, 0], [0.8, 0.8, 0.8], lit),
    box([1.8, 0.2, 0.8], [0.8, 0.8, 0.3], faint),
  ],
  // A block with a lit cap: a raised flag on a piece of work.
  issues: [
    box([0, 0, 0], [2, 2, 1.4], mid, [
      { face: "left", u: [0.35, 0.65], z: [0.3, 1.1], fill: low.top },
    ]),
    box([0.6, 0.6, 1.4], [0.8, 0.8, 0.5], lit),
  ],
  // A shelf of boxes of different sizes.
  repositories: [
    box([0, 0, 0], [3.4, 1.2, 0.25], dark),
    box([0.1, 0.1, 0.25], [0.9, 1, 1.2], low),
    box([1.15, 0.1, 0.25], [0.9, 1, 1.7], lit),
    box([2.2, 0.1, 0.25], [0.9, 1, 0.9], mid),
  ],
  // A padlock: a body with a lit shackle on top and a keyhole on its face.
  private: [
    box([0, 0, 0], [2, 1.6, 1.6], dark, [
      { face: "left", u: [0.42, 0.58], z: [0.4, 1], fill: lit.top },
    ]),
    box([0.3, 0.6, 1.6], [0.3, 0.4, 0.7], mid),
    box([1.4, 0.6, 1.6], [0.3, 0.4, 0.7], mid),
    box([0.3, 0.6, 2.3], [1.4, 0.4, 0.3], lit),
  ],
  // Stacked layers, each smaller: languages laid on one another by share.
  languages: [
    box([0, 0, 0], [3, 3, 0.4], low),
    box([0.4, 0.4, 0.4], [2.2, 2.2, 0.4], mid),
    box([0.8, 0.8, 0.8], [1.4, 1.4, 0.4], lit),
  ],
  // Five months as columns, one peak.
  activity: columns([1, 1.8, 1.2, 2.6, 2], 0.55, 0.12, 3),
  // Last year in the dark, this year lit and taller.
  compare: [box([0, 0, 0], [1, 1, 1.6], dark), box([1.3, 0, 0], [1, 1, 2.6], lit)],
  // A lit block raised on a two-step pedestal: something you put on show.
  starred: [
    box([0, 0, 0], [2.4, 2.4, 0.4], dark),
    box([0.4, 0.4, 0.4], [1.6, 1.6, 0.4], mid),
    box([0.7, 0.7, 0.8], [1, 1, 1], lit),
  ],
  // A little figure on a plinth: who the year made you.
  archetype: [
    box([0, 0, 0], [2, 2, 0.3], dark),
    box([0.5, 0.5, 0.3], [1, 1, 1.2], mid),
    box([0.6, 0.6, 1.5], [0.8, 0.8, 0.8], lit),
  ],
  // A lit cube coming down into a tray.
  download: [
    box([0, 0, 0], [2.4, 2.4, 0.3], dark),
    box([0.15, 0.15, 0.3], [2.1, 0.2, 0.3], faint),
    box([0.7, 0.7, 1.1], [1, 1, 1], lit),
  ],
  // A standing page with lines of text and a lit badge in front of it.
  readme: [
    box([0, 0, 0], [0.3, 2.2, 2.6], mid, [
      { face: "right", u: [0.15, 0.85], z: [2, 2.15], fill: faint.top },
      { face: "right", u: [0.15, 0.7], z: [1.6, 1.75], fill: faint.top },
      { face: "right", u: [0.15, 0.8], z: [1.2, 1.35], fill: faint.top },
    ]),
    box([0.3, 0.5, 0.2], [0.25, 1.2, 0.5], lit),
  ],
};
