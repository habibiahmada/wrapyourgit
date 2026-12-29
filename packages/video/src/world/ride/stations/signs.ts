/*
 * How each station's sign looks. Every sign keeps the same place and the same size of words
 * (kit.ts nameBoard sets those for the camera); a style changes only its face, its paint, how it
 * stands and the small things round it, so each station's sign belongs to its station instead of
 * the whole ride repeating one dark board.
 */
import { GREENS, INK, LIT, type Tone, toneOf } from "../palette";
import { part, spot } from "../place";
import type { Decal, Solid } from "../prims";
import type { V3 } from "../project";
import { frustum, gable, gem, tube } from "../shapes";

/** Where a board is, for what dresses it. */
export type SignFrame = {
  c: V3;
  yaw: number;
  dx: number;
  dy: number;
  /** Height of the board's foot over `c`. */
  lift: number;
  wide: number;
  tall: number;
  thick: number;
  way: "across" | "along";
};

/** A decal on each printed face, given the height of a thin strip as a share of the face. */
type Paint = (strip: number, frame: SignFrame) => Omit<Decal, "on">[];

export type SignStyle = {
  /** The face the words are printed on. */
  face: string;
  /** The board's top and ends. */
  edge: string;
  /** The words, and the smaller lead-in and notes. Both read on `face` at 4.5:1 or better. */
  ink: string;
  lead: string;
  /** How deep the board is; the usual depth when left out. */
  thick?: number;
  paint?: Paint;
  /** Square posts, round posts, one block under the whole board, or nothing (dress holds it up). */
  stand: "posts" | "round" | "plinth" | "none";
  standTone: Tone;
  dress?: (frame: SignFrame) => Solid[];
};

/** Not a hero: what dresses a sign is left out when the camera frames a station. */
export const DRESS = "sign-dress";
const HAND = toneOf("#1b1f24");

/**
 * The world point `w` along a board's width from its middle, `n` out from its face toward the
 * camera, `z` over the board's ground.
 */
export function onBoard(f: SignFrame, w: number, n: number, z: number): V3 {
  return f.way === "across"
    ? spot(f.c, f.yaw, f.dx + n, f.dy + w, z)
    : spot(f.c, f.yaw, f.dx + w, f.dy + n, z);
}

/** The heading the board's width runs along. */
const widthYaw = (f: SignFrame) => (f.way === "across" ? f.yaw + Math.PI / 2 : f.yaw);

/**
 * A step `rise` high and `tread` deep all round a plinth's foot, as four boxes that meet at its
 * sides instead of one under it: a box half buried in another is painted in the wrong order.
 */
function ring(f: SignFrame, tread: number, rise: number, tone: Tone): Solid[] {
  const w = f.wide + 0.24;
  const n = f.thick + 0.3;
  const piece = (dw: number, dn: number, sw: number, sn: number): Solid => {
    const [dx, dy, sx, sy] =
      f.way === "across" ? [f.dx + dn, f.dy + dw, sn, sw] : [f.dx + dw, f.dy + dn, sw, sn];
    return part(f.c, f.yaw, dx, dy, 0, [sx, sy, rise], tone, { tag: DRESS });
  };
  const long = w + tread * 2;
  return [
    piece(0, n / 2 + tread / 2, long, tread),
    piece(0, -n / 2 - tread / 2, long, tread),
    piece(w / 2 + tread / 2, 0, tread, n),
    piece(-w / 2 - tread / 2, 0, tread, n),
  ];
}

const head =
  (fill: string): Paint =>
  (h) => [{ rect: [0, 1 - h, 1, 1], fill }];
const foot =
  (fill: string): Paint =>
  (h) => [{ rect: [0, 0, 1, h], fill }];
const both =
  (fill: string): Paint =>
  (h, f) => [...head(fill)(h, f), ...foot(fill)(h, f)];
/** A strip all round the face: across its top and foot and up both ends. */
const frame =
  (fill: string): Paint =>
  (h, f) => {
    const side = Math.min(0.04, (h * f.tall) / f.wide);
    return [
      ...both(fill)(h, f),
      { rect: [0, 0, side, 1], fill },
      { rect: [1 - side, 0, 1, 1], fill },
    ];
  };

/** Alternating stripes along the foot, `count` of each colour. */
const stripes =
  (fills: readonly string[], count: number): Paint =>
  (h) =>
    Array.from({ length: count * fills.length }, (_, k) => ({
      rect: [k / (count * fills.length), 0, (k + 0.6) / (count * fills.length), h * 1.2],
      fill: fills[k % fills.length] ?? INK,
    }));

/** A gem standing over each top corner. */
const cornerGems = (tone: Tone, r: number) => (f: SignFrame) =>
  [-1, 1].map((end) =>
    gem(onBoard(f, end * (f.wide / 2 - r * 0.6), 0, f.lift + f.tall + r * 0.9), r, tone, {
      tag: DRESS,
    }),
  );

const GOLD = "#e3b341";

export const SIGNS = {
  /** The first contribution: a stone tablet on a plinth, like a foundation stone. */
  firstDay: {
    face: "#c4bcae",
    edge: "#9c9384",
    ink: INK,
    lead: "#3d3730",
    thick: 0.34,
    paint: (h) => [{ rect: [0.03, 1 - h * 1.6, 0.97, 1 - h * 0.8], fill: "#a39a8b" }],
    stand: "plinth",
    standTone: toneOf("#7d7466"),
  },
  /** The observatory: white like its dome, banded in gold, a star on each corner. */
  community: {
    face: "#e8eef4",
    edge: "#b9c3cf",
    ink: INK,
    lead: "#3b4a5c",
    paint: both(GOLD),
    stand: "round",
    standTone: toneOf("#2d3a4f"),
    dress: cornerGems(toneOf(GOLD), 0.2),
  },
  /** The record: black glass framed in gold, as on a tower's name over its door. */
  busiest: {
    face: "#0a0d12",
    edge: "#161b22",
    ink: "#ffffff",
    lead: "#ffd866",
    paint: frame("#ffd866"),
    stand: "posts",
    standTone: toneOf("#161b22"),
  },
  /** The letter: an envelope, its flap up, sealed in red, with an airmail border. */
  letter: {
    face: "#f3ead8",
    edge: "#d9cdb4",
    ink: INK,
    lead: "#5a4a35",
    paint: stripes(["#cf3b3b", "#2f5fb3"], 9),
    stand: "posts",
    standTone: toneOf("#8a7a60"),
    dress: (f) => {
      const top = onBoard(f, 0, 0, f.lift + f.tall);
      return [
        gable(top, { w: f.wide, d: f.thick, h: 0.32, yaw: widthYaw(f) }, toneOf("#e6dcc5"), {
          tag: DRESS,
        }),
        gem(onBoard(f, 0, f.thick / 2, f.lift + f.tall + 0.12), 0.14, toneOf("#b62324"), {
          tag: DRESS,
        }),
      ];
    },
  },
  /** The projects: a site board, hazard stripes along its foot, a cone at each end. */
  projects: {
    face: "#f2cc60",
    edge: "#c9a43c",
    ink: INK,
    lead: "#4d3b00",
    paint: stripes([INK], 10),
    stand: "posts",
    standTone: toneOf("#9a7550"),
    dress: (f) =>
      [-1, 1].map((end) =>
        frustum(
          onBoard(f, end * (f.wide / 2 + 0.4), 0, 0),
          { sides: 10, r: 0.22, top: 0.03, h: 0.55 },
          toneOf("#f0883e"),
          { tag: DRESS },
        ),
      ),
  },
  /** The languages: a railway station's name board, white-ruled blue, with its clock. */
  languages: {
    face: "#1d4f91",
    edge: "#163d70",
    ink: "#ffffff",
    lead: "#cfe0f5",
    paint: both("#ffffff"),
    stand: "round",
    standTone: toneOf("#545d68"),
    dress: (f) => {
      const w = -(f.wide / 2 + 0.5);
      const z = f.lift + f.tall * 0.55;
      return [
        frustum(onBoard(f, w, 0, 0), { sides: 8, r: 0.07, h: z - 0.3 }, toneOf("#545d68"), {
          tag: DRESS,
        }),
        tube(onBoard(f, w, -0.06, z), onBoard(f, w, 0.04, z), 0.36, 16, toneOf("#2d333b"), {
          tag: DRESS,
        }),
        tube(onBoard(f, w, 0.04, z), onBoard(f, w, 0.07, z), 0.3, 16, toneOf("#f6f8fa"), {
          tag: DRESS,
        }),
        // The hands, at ten past two: a dial with none read as a blank plate.
        tube(onBoard(f, w, 0.09, z), onBoard(f, w + 0.1, 0.09, z + 0.14), 0.03, 6, HAND, {
          tag: DRESS,
        }),
        tube(onBoard(f, w, 0.09, z), onBoard(f, w - 0.2, 0.09, z + 0.13), 0.022, 6, HAND, {
          tag: DRESS,
        }),
      ];
    },
  },
  /** The weekly rhythm: a graph's row of green squares along its foot. */
  rhythm: {
    face: "#1b222b",
    edge: "#141a21",
    ink: "#ffffff",
    lead: "#c9d1d9",
    paint: (h) =>
      Array.from({ length: 14 }, (_, k) => ({
        rect: [(k + 0.12) / 14, h * 0.3, (k + 0.88) / 14, h * 2.2],
        fill: GREENS[[0, 1, 3, 2, 1, 3, 2][k % 7] ?? 0] ?? LIT,
      })),
    stand: "plinth",
    standTone: toneOf("#2d333b"),
  },
  /** Year over year: a beam on a fulcrum, last year's half grey and this year's green. */
  versus: {
    face: "#30363d",
    edge: "#21262d",
    ink: "#ffffff",
    lead: "#c9d1d9",
    paint: (h) => [
      { rect: [0.5, 0, 1, 1], fill: "#0f3d24" },
      { rect: [0, 0, 1, h], fill: LIT },
    ],
    stand: "none",
    standTone: toneOf("#30363d"),
    // A seesaw: a broad pale fulcrum on a base slab, so the board plainly rests on it.
    dress: (f) => {
      const d = Math.max(1.2, f.wide * 0.22);
      const base = 0.14;
      const along = f.way === "across";
      return [
        part(
          f.c,
          f.yaw,
          f.dx,
          f.dy,
          0,
          along ? [f.thick + 0.9, d + 0.6, base] : [d + 0.6, f.thick + 0.9, base],
          toneOf("#484f58"),
          { tag: DRESS },
        ),
        gable(
          onBoard(f, 0, 0, base),
          {
            w: f.thick + 0.3,
            d,
            h: Math.max(0.05, f.lift - base),
            yaw: along ? f.yaw : f.yaw + Math.PI / 2,
          },
          toneOf("#8b949e"),
          { tag: DRESS },
        ),
      ];
    },
  },
  /** Private work: a steel-rimmed plate with a padlock on top. */
  private: {
    face: "#22272e",
    edge: "#1c2128",
    ink: "#ffffff",
    lead: "#adbac7",
    paint: frame("#768390"),
    stand: "posts",
    standTone: toneOf("#2d333b"),
    dress: (f) => {
      const z = f.lift + f.tall;
      const steel = toneOf("#adbac7");
      const leg = (w: number) => [onBoard(f, w, 0, z + 0.2), onBoard(f, w, 0, z + 0.4)] as const;
      const [l0, l1] = leg(-0.11);
      const [r0, r1] = leg(0.11);
      return [
        frustum(
          onBoard(f, 0, 0, z),
          { sides: 4, r: 0.2, h: 0.24, yaw: widthYaw(f) + Math.PI / 4, squash: 0.6 },
          toneOf(GOLD),
          { tag: DRESS },
        ),
        tube(l0, l1, 0.035, 6, steel, { tag: DRESS }),
        tube(r0, r1, 0.035, 6, steel, { tag: DRESS }),
        tube(l1, r1, 0.035, 6, steel, { tag: DRESS }),
      ];
    },
  },
  /** The welcome: a green board, a lighter green along its head. */
  hello: {
    face: "#0e4429",
    edge: "#0a3320",
    ink: "#ffffff",
    lead: "#c9d1d9",
    paint: head(LIT),
    stand: "round",
    standTone: toneOf("#2d333b"),
  },
  /**
   * The year's total: framed in green, on a stone plinth as wide as the board, ringed by a broad
   * step, so it stands over the town as a monument rather than a board on two legs (#331).
   */
  city: {
    face: "#12171f",
    edge: "#0d1117",
    ink: "#ffffff",
    lead: "#c9d1d9",
    paint: frame(LIT),
    thick: 1.2,
    stand: "plinth",
    standTone: toneOf("#2d333b"),
    dress: (f) => ring(f, 1.3, 0.9, toneOf("#3b434d")),
  },
} satisfies Record<string, SignStyle>;

export type Quarter = { face: string; mark: string };

/**
 * A colour for each quarter of the year, not a season: the seasons turn the other way round south
 * of the equator. Every face reads white and the green "so far" line at 4.5:1 or better.
 */
export const QUARTERS: readonly Quarter[] = [
  { face: "#173250", mark: "#9ecbff" },
  { face: "#1f3d26", mark: "#f4a6c8" },
  { face: "#4a3510", mark: "#ffd866" },
  { face: "#4d2412", mark: "#f0883e" },
];

/** The quarter of month `month` (0 to 11). */
export function quarterOf(month: number): Quarter {
  return QUARTERS[Math.max(0, Math.min(3, Math.floor(month / 3)))] ?? (QUARTERS[0] as Quarter);
}

/** A board's posts, plinth or nothing, as its style says. */
export function signStand(f: SignFrame, style: SignStyle, tag: string): Solid[] {
  if (style.stand === "none" || f.lift <= 0) return [];
  if (style.stand === "plinth") {
    const size: V3 =
      f.way === "across"
        ? [f.thick + 0.3, f.wide + 0.24, f.lift]
        : [f.wide + 0.24, f.thick + 0.3, f.lift];
    return [part(f.c, f.yaw, f.dx, f.dy, 0, size, style.standTone, { tag })];
  }
  const post = Math.max(0.14, f.thick);
  return [-1, 1].map((end) => {
    const p = onBoard(f, end * f.wide * 0.36, 0, 0);
    if (style.stand === "round")
      return frustum(p, { sides: 8, r: post * 0.6, h: f.lift }, style.standTone, { tag });
    const local = onBoard({ ...f, c: [0, 0, 0], yaw: 0 }, end * f.wide * 0.36, 0, 0);
    return part(f.c, f.yaw, local[0], local[1], 0, [post, post, f.lift], style.standTone, {
      edge: false,
      tag,
    });
  });
}
