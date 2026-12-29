/*
 * What stations share: where a station stands, its paved plaza, and the boards that carry its
 * words. Every number and word in the ride is printed on a solid like these; nothing is laid over
 * the scene (spec "Text").
 */
import type { LayoutFamily, RecapData } from "@wyg/schema";
import type { City } from "../../city";
import { stationShot } from "../camera";
import { INK, LIT, TONE } from "../palette";
import { part, spot } from "../place";
import type { Decal, FaceName, FaceText, Solid } from "../prims";
import type { V3 } from "../project";
import { frustum } from "../shapes";
import type { RideStop } from "../stops";
import { at, heading, PLAZA, PLAZA_AHEAD, PLAZA_LATERAL } from "../track";
import { type SignFrame, type SignStyle, signStand } from "./signs";

export { part } from "../place";

/** The top of a plaza's slab, where heroes stand. */
export const PLAZA_TOP = 0.25;

export type StationContext = {
  data: RecapData;
  city: City;
  stop: RideStop;
  /** The plaza's centre on the ground; for a stop without a plaza, where the train rests. */
  c: V3;
  /** The rail's heading there. */
  yaw: number;
  /** How far the hero has built: 0 before the train nears, 1 from the stop's frame on. */
  build: number;
  /** For idle motion. Everything must repeat every 60 frames at `build` 1. */
  frame: number;
  /** 0 on the ride, 1 at the city overview. */
  overview: number;
  /** The frame's layout family: a narrow frame stacks a hero that a wide one lays in a row. */
  layout: LayoutFamily;
  /** At the letter's stop: how far the envelope on the desk is open, 0 to 1. */
  letterOpen?: number;
};
export type Station = (ctx: StationContext) => Solid[];

export function stationContext(
  data: RecapData,
  city: City,
  stop: RideStop,
  build: number,
  frame: number,
  overview: number,
  layout: LayoutFamily = "landscape",
): StationContext {
  const s = stop.plaza ? stop.s + PLAZA_AHEAD : stop.s;
  return {
    data,
    city,
    stop,
    c: stop.plaza ? at(s, stop.side * PLAZA_LATERAL) : at(s),
    yaw: heading(s),
    build,
    frame,
    overview,
    layout,
  };
}

/** `text` cut to `max` characters, ending in "…" when it was longer. */
export function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

/**
 * `long` lets a station with a wide hero have a longer plaza.
 */
/** The paved slab with its green rim, a lamp on a bollard at each corner, and a step toward the rail. */
export function plaza(
  ctx: StationContext,
  long: number = PLAZA.long,
  deep: number = PLAZA.deep,
): Solid[] {
  const { c, yaw, stop } = ctx;
  const out: Solid[] = [
    part(c, yaw, 0, 0, 0, [long, deep, PLAZA_TOP], TONE.plaza, {
      tag: "plaza",
      under: 3,
      decals: [
        { on: "top", rect: [0.02, 0.04, 0.98, 0.96], fill: "#323b46" },
        { on: "all", rect: [0, 0.7, 1, 1], fill: "#26a641" },
      ],
    }),
    // The rail is on the plaza's left when the plaza is right of the rail, and the other way round.
    part(c, yaw, 0, stop.side * (deep / 2 + 0.4), 0, [3.2, 0.8, 0.12], TONE.plaza, {
      tag: "step",
      under: 3,
    }),
  ];
  for (const dx of [-(long / 2 - 0.3), long / 2 - 0.3]) {
    for (const dy of [-(deep / 2 - 0.3), deep / 2 - 0.3]) {
      const post = spot(c, yaw, dx, dy, PLAZA_TOP);
      out.push(
        frustum(post, { sides: 8, r: 0.13, top: 0.11, h: 0.5 }, TONE.dark, { tag: "bollard" }),
      );
      out.push(
        frustum(
          [post[0], post[1], post[2] + 0.5],
          { sides: 8, r: 0.14, top: 0, h: 0.16 },
          TONE.lamp,
          {
            lit: true,
            tag: "bollard",
          },
        ),
      );
    }
  }
  return out;
}

export type BoardLine = string | { text: string; tall: number; fill?: string; weight?: number };

const GAP = 0.12;
const MARGIN = 0.16;

/**
 * A board on two posts with `lines` printed on it, top to bottom. "across" stands across the
 * direction of travel and prints on its front and back; "along" runs beside the rail and prints
 * on its two long faces. A plain string's first line is the smaller lead-in. Empty lines are left
 * out.
 */
export function board(
  c: V3,
  yaw: number,
  dx: number,
  dy: number,
  wide: number,
  lines: readonly BoardLine[],
  way: "across" | "along" = "across",
  lift = 1.5,
  tag = "board",
  style?: SignStyle,
): Solid[] {
  const rows = lines
    .map((line, i) =>
      typeof line === "string"
        ? {
            text: line,
            tall: i === 0 ? 0.5 : 0.62,
            fill: i === 0 ? "#c9d1d9" : "#ffffff",
            weight: i === 0 ? 700 : 800,
          }
        : { fill: "#ffffff", weight: 800, ...line },
    )
    .filter((row) => row.text !== "");
  // A style prints in its own ink: the usual white and grey become its ink and lead-in, and a
  // colour that means something (the green of contributions) stays.
  const ink = (fill: string) =>
    !style ? fill : fill === "#ffffff" ? style.ink : fill === "#c9d1d9" ? style.lead : fill;
  const tall =
    MARGIN * 2 + rows.reduce((sum, row) => sum + row.tall, 0) + GAP * Math.max(0, rows.length - 1);
  const faces: FaceName[] = way === "across" ? ["front", "back"] : ["left", "right"];
  let top = MARGIN;
  const texts: FaceText[] = [];
  for (const row of rows) {
    const rect: [number, number, number, number] = [
      0.05,
      1 - (top + row.tall) / tall,
      0.95,
      1 - top / tall,
    ];
    for (const on of faces)
      texts.push({ on, rect, text: row.text, fill: ink(row.fill), weight: row.weight });
    top += row.tall + GAP;
  }
  const thick = style?.thick ?? Math.max(0.16, wide * 0.012);
  const size: V3 = way === "across" ? [thick, wide, tall] : [wide, thick, tall];
  const strip = Math.min(0.08, 0.1 / tall);
  const frame: SignFrame = { c, yaw, dx, dy, lift, wide, tall, thick, way };
  const look = style ?? PLAIN;
  const paint = look.paint?.(strip, frame) ?? [];
  return [
    ...signStand(frame, look, "board-post"),
    part(
      c,
      yaw,
      dx,
      dy,
      lift,
      size,
      { top: look.edge, left: look.face, right: look.face },
      {
        lit: true,
        tag,
        texts,
        decals: faces.flatMap((on) => paint.map((decal) => ({ ...decal, on }))),
      },
    ),
    ...(look.dress?.(frame) ?? []),
  ];
}

/** The ride's first sign: a dark board on two dark posts, green along its foot. */
const PLAIN: SignStyle = {
  face: INK,
  edge: "#21262d",
  ink: "#ffffff",
  lead: "#c9d1d9",
  paint: (strip) => [{ rect: [0, 0, 1, strip], fill: LIT }],
  stand: "posts",
  standTone: TONE.dark,
};

/** `text` on lines of at most `max` characters: parts joined by " · " split first, then words. */
export function wrap(text: string, max: number): string[] {
  const out: string[] = [];
  for (const part of text.split(" · ")) {
    let line = "";
    for (const word of part.split(" ")) {
      if (line !== "" && line.length + 1 + word.length > max) {
        out.push(line);
        line = word;
      } else line = line === "" ? word : `${line} ${word}`;
    }
    if (line !== "") out.push(line);
  }
  return out;
}

/** The station sign: how wide it is, and how tall one of its rows. */
const SIGN_SCALE = 1.12;
/** Where a station sign's end toward the engine is, from the plaza's middle along the rail. */
/** How far out from the plaza's edge a station sign stands, toward the rail. */
const SIGN_OUT = 3.2;
export const SIGN_END = -PLAZA_AHEAD - 0.6;
const SIGN = { wide: 6.3, row: 0.4, least: 3 };
/** About how wide one character of a sign's row is. */
const CHAR = 0.6 * SIGN.row * 0.92;

/**
 * A station's title and what explains its numbers, on a low sign on the ground between the rail
 * and the plaza, where it covers nothing but paving. Every row is the same height, tall enough to
 * read (spec "How big printed text must be"); a line too long for the sign at that size goes onto
 * two rows instead of being set smaller. It is always there, like a station's name beside a
 * platform: a sign that appeared as the train came in read as a glitch. It stands behind the plaza's middle (seen from ahead and across
 * the rail, what is nearer the rail slides forward along it).
 */
export function nameBoard(
  ctx: StationContext,
  lines: readonly BoardLine[],
  place: {
    deep: number;
    fit?: boolean;
    scale?: number;
    wide?: number;
    style?: SignStyle;
    /** How high the board stands; most sit low, under the hero. */
    lift?: number;
  },
): Solid[] {
  const { c, yaw, stop } = ctx;
  // A tall hero sets the camera further back; its sign is made larger by `scale` to read the same.
  // The usual scale leaves room over the smallest size that reads: where a station stands on the
  // rail's bends moves its sign a little nearer or further, and a sign set exactly at the limit
  // fell under it whenever a station was added or the rail changed.
  const scale = place.scale ?? SIGN_SCALE;
  // A wider sign holds a long line on one row: fewer rows make a lower sign, which stands in
  // front of less of the hero.
  // No wider than its longest line needs: a short sign turned to the camera lets the shot come in
  // closer, and everything at the stop reads larger (#321).
  const longest = Math.max(
    0,
    ...lines.map((line) => (typeof line === "string" ? line : line.text).length),
  );
  const wide = Math.min(
    place.wide ?? SIGN.wide,
    Math.max(SIGN.least, (longest * CHAR) / 0.9 + 0.3),
  );
  const max = Math.floor((wide * 0.9) / CHAR);
  const rows: BoardLine[] = lines.flatMap((line) => {
    const text = typeof line === "string" ? line : line.text;
    const look =
      typeof line === "string"
        ? { fill: "#ffffff", weight: 800 }
        : { fill: line.fill ?? "#c9d1d9", weight: line.weight ?? 700 };
    return wrap(text, max).map((piece) => ({ text: piece, tall: SIGN.row * scale, ...look }));
  });
  // Well out from the plaza toward the rail: a sign nearer the camera sits lower in the picture,
  // under the hero instead of across its foot.
  const dy = stop.side * (place.deep / 2 + SIGN_OUT);
  // With `fit` the camera keeps the sign in frame as it does the hero; without, the hero alone sets the shot.
  // The sign ends just short of where the engine rests (the plaza's middle is PLAZA_AHEAD behind
  // the train), whatever its width: further along it stood behind the chimney, and the smoke
  // rose in front of its words. Further back it sticks out past the plaza, and a narrow frame
  // has to pull away to hold it.
  const dx = SIGN_END - (wide * scale) / 2;
  // Square to the camera's rest shot, so its lines run level across the frame instead of along a
  // rail seen at a slant (#321).
  const p: V3 = [
    c[0] + dx * Math.cos(yaw) - dy * Math.sin(yaw),
    c[1] + dx * Math.sin(yaw) + dy * Math.cos(yaw),
    c[2],
  ];
  const facing = towardRestCamera(stop, p);
  return board(
    p,
    facing,
    0,
    0,
    wide * scale,
    rows,
    "across",
    place.lift ?? 0.15,
    place.fit ? "board" : "sign",
    place.style,
  );
}

/**
 * The heading from `p` to where the station shot's camera stands while the train rests at `stop`
 * (camera.ts shotPose): round the engine by the shot's angle, on the side away from the plaza.
 * The fit moves the camera nearer or further along that line, not round it.
 */
export function towardRestCamera(stop: RideStop, p: V3): number {
  const shot = stationShot(stop);
  const anchor = at(stop.s);
  const a = heading(stop.s) + shot.theta * stop.side;
  const cam = [anchor[0] + Math.cos(a) * shot.radius, anchor[1] + Math.sin(a) * shot.radius];
  return Math.atan2((cam[1] ?? 0) - p[1], (cam[0] ?? 0) - p[0]);
}

/** What travels on a line: how long one is, the least room it needs, and about how far it goes in a 60-frame loop. */
export type Flowing = { long: number; pitch: number; travel: number };

/**
 * Where `count` things are on a stretch of line from `from` to `to` at `loop` (0 to 1): spaced
 * evenly, all moving toward `to`, and each one that goes out at `to` comes in at `from`. They
 * move a whole number of spaces in a loop, so the line looks the same at its end as at its start.
 * Each is the part of it that is on the stretch: one going in or coming out is shorter, and may
 * be in two parts, one at each end. No more are put on a line than it has room for.
 */
export function flow(
  count: number,
  from: number,
  to: number,
  loop: number,
  item: Flowing,
): { mid: number; long: number; whole: boolean }[][] {
  const reach = to - from;
  const fits = Math.min(count, Math.floor(reach / item.pitch));
  if (fits <= 0) return [];
  const space = reach / fits;
  const steps = Math.max(1, Math.round(item.travel / space));
  return Array.from({ length: fits }, (_, i) => {
    const mid = (((i + 0.5 + steps * loop) * space) % reach) + from;
    const parts: { mid: number; long: number; whole: boolean }[] = [];
    for (const shift of [0, -reach, reach]) {
      const a = Math.max(from, mid + shift - item.long / 2);
      const b = Math.min(to, mid + shift + item.long / 2);
      if (b - a > 0.02)
        parts.push({ mid: (a + b) / 2, long: b - a, whole: b - a > item.long - 1e-6 });
    }
    // The larger part first: it is the one that carries the thing's tag.
    return parts.sort((x, y) => y.long - x.long);
  });
}

/** How far into the climb to the overview the fine paint and the small moving things are still drawn. */
export const NEAR_ENOUGH = 0.35;

/** A stretch of track's paint, for the top of a flat box laid along it: sleepers across, two rails along. */
export function trackPaint(long: number): Decal[] {
  const sleepers = Math.max(3, Math.round(long / 0.45));
  return [
    ...Array.from(
      { length: sleepers },
      (_, k): Decal => ({
        on: "top",
        rect: [(k + 0.3) / sleepers, 0.08, (k + 0.6) / sleepers, 0.92],
        fill: "#6e5a48",
      }),
    ),
    { on: "top", rect: [0, 0.2, 1, 0.28], fill: "#c9d1d9" },
    { on: "top", rect: [0, 0.72, 1, 0.8], fill: "#c9d1d9" },
  ];
}
