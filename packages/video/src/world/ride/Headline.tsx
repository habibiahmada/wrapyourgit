import { layoutForSize, type RecapData } from "@wyg/schema";
import { AbsoluteFill } from "remotion";
import { fontFamily } from "../../theme";
import type { HeadlineBeat } from "./headline.model";
import { HEADLINE_INK, HEADLINE_SOFT, headlineLayout, SCRIM_ALPHA } from "./headline.model";
import { headlineFor } from "./headlines";
import type { RideModel } from "./model";
import { SKY } from "./palette";

type Props = {
  model: RideModel;
  data: RecapData;
  beat: HeadlineBeat;
  size: { width: number; height: number };
};

/** The sky colour at `alpha`, for the scrim. */
function sky(alpha: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(SKY.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * The words of the stop the train rests at, over the scene (spec 2026-12-11-ride-wrapped-moments
 * "The headline layer"). A scrim of the sky's colour sits behind them so they read over any scene.
 * Everything moves from `beat`, a pure function of the frame: no CSS transitions, no springs.
 */
export function Headline({ model, data, beat, size }: Props) {
  if (!beat) return null;
  const stop = model.stops[beat.stop];
  const words = stop ? headlineFor(stop, data) : null;
  if (!words) return null;
  const l = headlineLayout(size, words);
  const short = Math.min(size.width, size.height);
  const portrait = layoutForSize(size.width, size.height) === "portrait";
  // The scrim is solid behind the block and fades out past it: down in portrait, where the words
  // run across the sky, and both down and to the right beside the scene in the other layouts.
  const solidDown = l.top + l.height;
  const fadeDown = solidDown + 0.1 * size.height;
  const solidRight = l.left + l.width;
  const fadeRight = solidRight + 0.12 * size.width;
  const down = `linear-gradient(to bottom, black ${solidDown}px, transparent ${fadeDown}px)`;
  const right = `linear-gradient(to right, black ${solidRight}px, transparent ${fadeRight}px)`;

  return (
    <AbsoluteFill style={{ opacity: beat.opacity, fontFamily }}>
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: portrait ? size.width : fadeRight,
          height: fadeDown,
          background: sky(SCRIM_ALPHA),
          maskImage: portrait ? down : `${down}, ${right}`,
          maskComposite: "intersect",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: l.left,
          top: l.top,
          width: l.width,
          transform: `translateY(${(1 - beat.rise) * 0.03 * short}px)`,
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: l.kicker,
            fontWeight: 700,
            lineHeight: 1.3,
            color: HEADLINE_SOFT,
          }}
        >
          {words.kicker}
        </p>
        <p
          style={{
            margin: `${0.012 * short}px 0`,
            fontSize: l.big,
            fontWeight: 800,
            lineHeight: 1.05,
            color: words.accent,
            fontVariantNumeric: "tabular-nums",
            // A login or a repository name has no spaces: it may break anywhere when it wraps.
            overflowWrap: "anywhere",
          }}
        >
          {words.big}
        </p>
        <p
          style={{
            margin: 0,
            fontSize: l.line,
            fontWeight: 400,
            lineHeight: 1.35,
            color: HEADLINE_INK,
          }}
        >
          {words.line}
        </p>
      </div>
    </AbsoluteFill>
  );
}
