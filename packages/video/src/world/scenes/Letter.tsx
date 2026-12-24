import type { RecapData } from "@wyg/schema";
import { useMemo } from "react";
import { AbsoluteFill, interpolate } from "remotion";
import { heatLevels } from "../../heat";
import { congratsLetter } from "../../letter";
import { easeOut, fontFamily, palette } from "../../theme";
import { HeadArt, Label, SceneSvg } from "./kit";
import { type LetterGeometry, type LetterLine, letterGeometry, letterSheet } from "./letter.model";

const DESK = "#2B2620";
const GRAIN = "rgba(244, 239, 227, 0.05)";
const FOLD = "#DED4BD";
/** How far below its place the sheet starts as it comes up, as a share of the frame's height. */
const RISE = 0.12;
/** Ids for the sheet's text window and its edge fades. One letter is on screen at a time. */
const CLIP = "letter-window";
const FADE_TOP = "letter-fade-top";
const FADE_FOOT = "letter-fade-foot";
/** Gap between the strip's squares, as a share of a square. */
const STRIP_GAP = 0.25;
/** Level 0 is a faint ink square on paper; 1-4 are GitHub's ramp. */
const HEAT = ["rgba(20, 19, 15, 0.08)", ...palette.heat] as const;
/** The paper's motif: cells in the side margins, as fractions of the sheet (decoration only). */
const MOTIF: { x: number; y: number; s: number; lit?: boolean }[] = [
  { x: 0.012, y: 0.34, s: 0.3 },
  { x: 0.026, y: 0.38, s: 0.2, lit: true },
  { x: 0.968, y: 0.5, s: 0.26 },
  { x: 0.955, y: 0.55, s: 0.18, lit: true },
  { x: 0.016, y: 0.8, s: 0.22 },
];

/**
 * The congratulations letter as one sheet of stationery on a desk: Cell's letterhead and the
 * person's own last weeks of contributions as the rule, then the whole letter, which scrolls under
 * the letterhead (`scroll`, in lines from its top). A slim bar on the sheet's edge says how far
 * down the reader is, and the text fades out at an edge with more beyond it. The sheet comes up
 * from below as `enter` goes from 0 to 1. Nothing slides aside: the web reader scrolls it, and a
 * video rolls it from one page's start to the next (model.ts `letterBeat`).
 */
export function Letter({
  data,
  size,
  enter,
  scroll,
}: {
  data: RecapData;
  size: { width: number; height: number };
  enter: number;
  scroll: number;
}) {
  const { width, height } = size;
  // Pure in the data and the frame size; every frame of the stop reuses it.
  const { g, lines, strip } = useMemo(() => {
    const g = letterGeometry({ width, height });
    // The strip under the letterhead: as many of the last days as fit the text column.
    const cell = g.body * 0.4;
    const days = Math.floor((g.textWidth + cell * STRIP_GAP) / (cell * (1 + STRIP_GAP)));
    return {
      g,
      lines: letterSheet(congratsLetter(data), { width, height }).lines,
      strip: heatLevels(data.contributions.calendar).slice(-days),
    };
  }, [data, width, height]);
  const t = easeOut(interpolate(enter, [0, 1], [0, 1], { extrapolateRight: "clamp" }));

  return (
    <AbsoluteFill style={{ backgroundColor: DESK }}>
      <svg
        aria-hidden
        width={size.width}
        height={size.height}
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        {[0.18, 0.41, 0.63, 0.86].map((y) => (
          <rect key={y} x={0} y={y * size.height} width={size.width} height={2} fill={GRAIN} />
        ))}
      </svg>
      <AbsoluteFill style={{ transform: `translateY(${(1 - t) * RISE * size.height}px)` }}>
        <Sheet data={data} g={g} strip={strip} lines={lines} scroll={scroll} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

/** The letter on its sheet, in scene units, with Cell's head over the letterhead. */
function Sheet({
  data,
  g,
  strip,
  lines,
  scroll,
}: {
  data: RecapData;
  g: LetterGeometry;
  /** Heat levels of the last days, one square each. */
  strip: number[];
  /** The whole letter, top to bottom. */
  lines: LetterLine[];
  /** Lines scrolled by from the top. */
  scroll: number;
}) {
  const { sheet, body } = g;
  const year = data.meta.year;
  const cell = body * 0.4;
  const gap = cell * STRIP_GAP;
  const corner = body * 1.6;
  const right = sheet.x + sheet.width;
  const bottom = sheet.y + sheet.height;
  const brand = g.head.x + g.head.size / 2 + body * 0.6;
  const stamp = { x: right - body * 2.6, y: g.head.y, r: body * 1.55 };
  // The text window: from just over the first line's capitals to just under the last line's
  // descenders, as many lines as a page holds.
  const pane = {
    top: g.firstBaseline - body * 1.1,
    bottom: g.firstBaseline + (g.linesPerPage - 1) * g.lineHeight + body * 0.45,
  };
  const max = Math.max(0, lines.length - g.linesPerPage);
  const at = Math.max(0, Math.min(max, scroll));
  const fade = g.lineHeight * 0.9;
  const track = pane.bottom - pane.top;
  const thumb = Math.max(body * 1.5, (track * g.linesPerPage) / Math.max(1, lines.length));
  const bar = { x: right - body * 0.75, width: body * 0.2 };

  return (
    <>
      <SceneSvg title="Letter from Cell">
        <rect
          x={sheet.x + body * 0.35}
          y={sheet.y + body * 0.5}
          width={sheet.width}
          height={sheet.height}
          rx={body * 0.5}
          fill="rgba(0, 0, 0, 0.35)"
        />
        <path
          d={`M ${sheet.x + body * 0.5} ${sheet.y} H ${right - body * 0.5} Q ${right} ${sheet.y} ${right} ${sheet.y + body * 0.5} V ${bottom - corner} L ${right - corner} ${bottom} H ${sheet.x + body * 0.5} Q ${sheet.x} ${bottom} ${sheet.x} ${bottom - body * 0.5} V ${sheet.y + body * 0.5} Q ${sheet.x} ${sheet.y} ${sheet.x + body * 0.5} ${sheet.y} Z`}
          fill={palette.paper}
        />
        <path
          d={`M ${right} ${bottom - corner} L ${right - corner} ${bottom - corner} L ${right - corner} ${bottom} Z`}
          fill={FOLD}
          stroke="rgba(20, 19, 15, 0.15)"
          strokeWidth={body * 0.06}
        />
        {MOTIF.map(({ x, y, s, lit }) => (
          <rect
            key={`${x}-${y}`}
            x={sheet.x + x * sheet.width}
            y={sheet.y + y * sheet.height}
            width={s * body}
            height={s * body}
            rx={s * body * 0.2}
            fill={lit ? "rgba(64, 196, 99, 0.45)" : "none"}
            stroke={lit ? "none" : "rgba(20, 19, 15, 0.12)"}
            strokeWidth={body * 0.05}
          />
        ))}

        {/* Letterhead: a green tile behind Cell's head, the sender, and a postmark. */}
        <rect
          x={g.head.x - g.head.size / 2}
          y={g.head.y - g.head.size / 2}
          width={g.head.size}
          height={g.head.size}
          rx={g.head.size * 0.22}
          fill="rgba(155, 233, 168, 0.4)"
        />
        <Label
          x={brand}
          y={g.head.y - body * 0.05}
          text="WrapYourGit"
          size={body * 1.15}
          weight={800}
          maxWidth={stamp.x - stamp.r - brand - body * 0.4}
        />
        <Label
          x={brand}
          y={g.head.y + body * 0.95}
          text={`From Cell · ${year}`}
          size={body * 0.75}
          weight={700}
          fill={palette.inkSoft}
          maxWidth={stamp.x - stamp.r - brand - body * 0.4}
        />
        <g transform={`rotate(-8 ${stamp.x} ${stamp.y})`} opacity={0.85}>
          <circle
            cx={stamp.x}
            cy={stamp.y}
            r={stamp.r}
            fill="none"
            stroke={palette.persimmon}
            strokeWidth={body * 0.08}
          />
          <circle
            cx={stamp.x}
            cy={stamp.y}
            r={stamp.r * 0.72}
            fill="none"
            stroke={palette.persimmon}
            strokeWidth={body * 0.05}
          />
          <text
            x={stamp.x}
            y={stamp.y + body * 0.25}
            textAnchor="middle"
            fill={palette.persimmon}
            fontFamily={fontFamily}
            fontSize={body * 0.7}
            fontWeight={800}
          >
            {year}
          </text>
        </g>
        {strip.map((level, i) => (
          <rect
            // biome-ignore lint/suspicious/noArrayIndexKey: one square per day, in order
            key={i}
            x={g.textX + i * (cell + gap)}
            y={g.strip.y}
            width={cell}
            height={cell}
            rx={cell * 0.2}
            fill={HEAT[level] ?? HEAT[0]}
          />
        ))}

        <defs>
          <clipPath id={CLIP}>
            <rect x={sheet.x} y={pane.top} width={sheet.width} height={pane.bottom - pane.top} />
          </clipPath>
          <linearGradient id={FADE_TOP} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={palette.paper} stopOpacity={1} />
            <stop offset="1" stopColor={palette.paper} stopOpacity={0} />
          </linearGradient>
          <linearGradient id={FADE_FOOT} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={palette.paper} stopOpacity={0} />
            <stop offset="1" stopColor={palette.paper} stopOpacity={1} />
          </linearGradient>
        </defs>
        <g clipPath={`url(#${CLIP})`}>
          <g transform={`translate(0 ${-at * g.lineHeight})`}>
            {lines.map((line, i) =>
              line.kind === "gap" ? null : (
                <Label
                  // biome-ignore lint/suspicious/noArrayIndexKey: the letter's lines, in order
                  key={i}
                  x={g.textX}
                  y={g.firstBaseline + i * g.lineHeight}
                  text={line.text}
                  size={body}
                  weight={line.kind === "body" ? 400 : 700}
                  maxWidth={g.textWidth}
                />
              ),
            )}
          </g>
        </g>
        {/* More above or below: the text fades into the paper at that edge. */}
        {at > 0.01 && (
          <rect
            x={sheet.x}
            y={pane.top}
            width={sheet.width - body * 0.6}
            height={fade}
            fill={`url(#${FADE_TOP})`}
          />
        )}
        {at < max - 0.01 && (
          <rect
            x={sheet.x}
            y={pane.bottom - fade}
            width={sheet.width - body * 0.6}
            height={fade}
            fill={`url(#${FADE_FOOT})`}
          />
        )}
        {max > 0 && (
          <>
            <rect
              x={bar.x}
              y={pane.top}
              width={bar.width}
              height={track}
              rx={bar.width / 2}
              fill="rgba(20, 19, 15, 0.1)"
            />
            <rect
              x={bar.x}
              y={pane.top + (track - thumb) * (at / max)}
              width={bar.width}
              height={thumb}
              rx={bar.width / 2}
              fill="rgba(20, 19, 15, 0.42)"
            />
          </>
        )}
      </SceneSvg>
      <HeadArt x={g.head.x} y={g.head.y} size={g.head.size * 0.9} />
    </>
  );
}
