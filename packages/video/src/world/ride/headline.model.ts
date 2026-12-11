import { layoutForSize } from "@wyg/schema";
import { easeOut } from "../../theme";
import type { Headline } from "./headlines";
import type { RideModel } from "./model";
import { SKY } from "./palette";
import { REST_SECONDS } from "./timeline";

/** What the headline layer shows at a frame: which stop's words, how faded in, how far risen. */
export type HeadlineBeat = { stop: number; opacity: number; rise: number } | null;

/** Seconds the words take to fade in, ending as the train stops. */
const IN_SECONDS = 0.5;
/** Seconds the words take to fade out, from the moment the train leaves. */
const OUT_SECONDS = 0.4;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/**
 * The stop whose words are up at `frame`. They fade in over the last half second of the move in,
 * so they are whole when the train stops, stay through the rest (the hold in a video, the whole
 * rest loop on the web, which loops inside it), and fade out as the train leaves. The letter has
 * its own sheet of paper and no headline.
 */
export function headlineBeat(model: RideModel, frame: number): HeadlineBeat {
  const { stops, timeline } = model;
  // The model keeps no fps of its own; a rest loop is REST_SECONDS long at any rate.
  const fps = timeline.restFrames / REST_SECONDS;
  const inFrames = Math.max(1, Math.round(IN_SECONDS * fps));
  const outFrames = Math.max(1, Math.round(OUT_SECONDS * fps));
  let best: HeadlineBeat = null;
  stops.forEach((stop, i) => {
    if (stop.kind === "letter") return;
    const at = timeline.stopFrames[i] ?? 0;
    const start = at - inFrames;
    const leaves = at + timeline.holdFrames;
    if (frame < start || frame >= leaves + outFrames) return;
    const shown = clamp01((frame - start) / inFrames);
    const going = frame > leaves ? 1 - (frame - leaves) / outFrames : 1;
    const opacity = Math.min(shown, going);
    if (opacity > 0 && (best === null || opacity > best.opacity)) {
      best = { stop: i, opacity, rise: easeOut(shown) };
    }
  });
  return best;
}

/** Sizes and place of the headline block, in px of the frame. */
export type HeadlineLayout = {
  kicker: number;
  big: number;
  /** Lines the big value is set on: a long name wraps before it shrinks below the floor. */
  bigLines: number;
  line: number;
  top: number;
  left: number;
  width: number;
  /** About how tall the block is, for the scrim behind it. */
  height: number;
};

/** An average glyph of Bricolage Grotesque at 800, in em: a little wide, so a fit never overflows. */
const GLYPH = 0.62;
/** No printed value is smaller than this share of the short side (readable.test.ts HEADLINE). */
const BIG_FLOOR = 0.04;

/**
 * Where the words go. Portrait sets them across the top third, over the sky; compact and landscape
 * keep them in the left 55%, so the scene has the rest. Sizes come from the short side, and the big
 * value shrinks to fit its width, wrapping onto another line rather than going under the floor.
 */
export function headlineLayout(
  size: { width: number; height: number },
  headline: Headline,
): HeadlineLayout {
  const { width: w, height: h } = size;
  const short = Math.min(w, h);
  const portrait = layoutForSize(w, h) === "portrait";
  const left = (portrait ? 0.07 : 0.06) * w;
  const width = portrait ? 0.86 * w : 0.55 * w - left;
  // Below the progress bar, and in portrait inside the middle 80% of the height (DESIGN.md).
  const top = (portrait ? 0.12 : 0.15) * h;
  const kicker = 0.032 * short;
  const line = 0.036 * short;
  const base = (portrait ? 0.14 : 0.12) * short;
  const chars = Math.max(1, headline.big.length);
  let bigLines = 1;
  let big = base;
  for (; bigLines <= 3; bigLines++) {
    big = Math.min(base, width / (GLYPH * Math.ceil(chars / bigLines)));
    if (big >= BIG_FLOOR * short) break;
  }
  bigLines = Math.min(bigLines, 3);
  const height = kicker * 1.3 + big * 1.05 * bigLines + line * 1.35 * 2 + 0.03 * short;
  return { kicker, big, bigLines, line, top, left, width, height };
}

/** How dark the scrim is behind the words: the share of sky colour laid over the scene. */
export const SCRIM_ALPHA = 0.8;
/** The words' colours: white for the line, a softer grey for the kicker. */
export const HEADLINE_INK = "#f0f6fc";
export const HEADLINE_SOFT = "#c9d1d9";

/** The scrim over the brightest scene there could be (white): what contrast is checked against. */
export const SCRIM_WORST = (() => {
  const mix = (i: number) =>
    Math.round(Number.parseInt(SKY.slice(i, i + 2), 16) * SCRIM_ALPHA + 255 * (1 - SCRIM_ALPHA));
  return `#${[1, 3, 5].map((i) => mix(i).toString(16).padStart(2, "0")).join("")}`;
})();
