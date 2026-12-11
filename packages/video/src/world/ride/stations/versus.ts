import { formatCount } from "../../../theme";
import { MAX_TILT, seesawModel } from "../../scenes/seesaw.model";
import { GREENS, LIT, toneOf } from "../palette";
import type { Decal, Solid } from "../prims";
import { PLAZA } from "../track";
import { board, NEAR_ENOUGH, nameBoard, PLAZA_TOP, part, plaza, type Station } from "./kit";

/** How far each pan hangs from the post, along the rail. */
const ARM = 2.6;
/** The post: how high the beam turns on it, and how wide it and its foot are. */
const POST = { tall: 3.9, wide: 0.34, foot: 1.1 };
/** A pan, and how far it hangs under the beam. */
const PAN = { long: 2.4, deep: 1.9, thick: 0.16, hang: 1.35 };
/** How far an end of the beam drops at full tilt. */
const DROP = 0.55;
/** The beam between its two ends, drawn as short level steps: every face stays flat and square. */
const STEPS = 7;
/** The blocks on a pan: a grid of 4 along by 3 across, two layers at most. */
const BLOCK = { size: 0.4, gap: 0.05, along: 4, across: 3, most: 24 };
/** What one block stands for: the least of these that keeps the larger year's pile on its pan. */
const UNITS = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10_000, 25_000, 50_000, 100_000];
/** The change's plaque on the post: how high its foot is, and how tall. */
const PLAQUE = { lift: 2.45, tall: 0.95 };
/** Where the years' signs stand: before each pan, toward the rail, and how wide. */
const SIGN = { toward: 1.75, wide: 2.9, lift: 0.25 };
const BRASS = toneOf("#d4a72c");
const LAST = toneOf("#8b949e");
const THIS = toneOf(GREENS[1]);
/** The sign: long enough for "Contributions, year over year" on one row, and short enough to end before the month sign behind it. */
const SIGN_WIDE = 7.4;
const easeOut = (t: number) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 3;

/** How many contributions one block stands for, so that `most` fills no more than a pan holds. */
export const blockUnit = (most: number) =>
  UNITS.find((unit) => Math.ceil(most / unit) <= BLOCK.most) ?? (UNITS.at(-1) as number);

/**
 * This year against last year on a classic balance scale (the approved render, versus5). A brass
 * post carries a beam with a pan hung from each end; each pan holds a pile of blocks, one for
 * every so many contributions (the same for both years, so the piles compare truly), and the
 * heavier year's end hangs lower, by the model's angle. The figures are on a sign before each
 * pan: its year, and its contributions in the model's words, at headline size. The change is on
 * a board before the post; the station's sign carries the title and the span both years cover.
 * The scale grows up out of the plaza, the blocks come on one by one, then the beam tips and keeps
 * a slow sway. When last year could not be read its pan holds a covered load with no sign, the
 * beam stays level, and the sign says so: that is not a zero.
 */
export const versus: Station = (ctx) => {
  const { data, c, yaw, build, frame, stop } = ctx;
  const fine = ctx.overview < NEAR_ENOUGH;
  const model = seesawModel(data);
  const known = !("unavailable" in model);
  const side = stop.side;
  const out: Solid[] = plaza(ctx);
  out.push(
    ...nameBoard(
      ctx,
      known
        ? ["Contributions, year over year", { text: model.span, tall: 0.4 }]
        : ["Year over year", { text: "Last year couldn't be read from GitHub", tall: 0.4 }],
      // Wide enough for each line on one row: two rows stand lower than the scale.
      { deep: PLAZA.deep, fit: true, wide: SIGN_WIDE, scale: 1.25 },
    ),
  );

  // A set of small weights at the plaza's far end, largest to smallest: what a scale is kept with.
  [0.7, 0.52, 0.38].forEach((size, k) => {
    out.push(
      part(
        c,
        yaw,
        ARM + PAN.long / 2 + 0.7,
        -side * (0.9 - k * 0.75),
        PLAZA_TOP,
        [size, size, size * 0.9],
        toneOf("#545d68"),
        {
          tag: "spare-weight",
          decals: fine
            ? [
                { on: "top", rect: [0.3, 0.3, 0.7, 0.7], fill: "#e3b341", round: true },
                { on: "all", rect: [0, 0, 1, 0.14], fill: "#161b22" },
              ]
            : [],
        },
      ),
    );
  });

  const up = easeOut(build / 0.35);
  if (up <= 0) return out;

  // The beam tips once both piles are on, then sways a little; the sway repeats every 60 frames.
  const settle = easeOut((build - 0.7) / 0.3);
  const sway = build >= 1 ? Math.sin((frame / 60) * Math.PI * 2) * 0.03 : 0;
  const tilt = known ? (model.angle / MAX_TILT) * DROP * settle + sway * Math.sign(model.angle) : 0;
  /** The beam's middle, and its top at `dx` along it: this year's end (ahead) goes down when heavier. */
  const pivot = PLAZA_TOP + POST.tall * up;
  const beamTop = (dx: number) => pivot + 0.12 - tilt * (dx / ARM) * up;

  // The post: a foot on the plaza and a column up to the beam, which grow up together.
  out.push(
    part(c, yaw, 0, 0, PLAZA_TOP, [POST.foot, POST.foot, 0.24], BRASS, { tag: "fulcrum" }),
    part(
      c,
      yaw,
      0,
      0,
      PLAZA_TOP + 0.24,
      [POST.wide, POST.wide, pivot - PLAZA_TOP - 0.24 + 0.1],
      BRASS,
      {
        tag: "fulcrum",
        edge: false,
      },
    ),
  );
  const reach = ARM + 0.15;
  for (let i = 0; i < STEPS; i++) {
    const dx = -reach + ((i + 0.5) * (2 * reach)) / STEPS;
    out.push(
      part(c, yaw, dx, 0, beamTop(dx) - 0.24, [(2 * reach) / STEPS, 0.24, 0.24], BRASS, {
        tag: "beam",
        edge: false,
      }),
    );
  }

  const most = known ? Math.max(model.last.value, model.current.value) : model.current.value;
  const unit = blockUnit(most);
  const ends = [
    { dx: -ARM, year: known ? model.last : null, tone: LAST, order: 0 },
    { dx: ARM, year: model.current, tone: THIS, order: 1 },
  ];
  for (const end of ends) {
    // The pan hangs on a rod from the beam's end, a yoke, and a chain to each of its ends.
    const top = beamTop(end.dx) - 0.24;
    const pan = top - PAN.hang * up;
    const yoke = pan + PAN.hang * 0.45 * up;
    const chain = (dx: number, from: number, to: number) =>
      part(c, yaw, dx, 0, from, [0.06, 0.06, Math.max(0.01, to - from)], toneOf("#30363d"), {
        tag: "chain",
        edge: false,
      });
    out.push(
      chain(end.dx, yoke, top),
      part(c, yaw, end.dx, 0, yoke - 0.06, [PAN.long - 0.3, 0.08, 0.08], toneOf("#30363d"), {
        tag: "chain",
        edge: false,
      }),
      chain(end.dx - (PAN.long / 2 - 0.15), pan + PAN.thick, yoke),
      chain(end.dx + (PAN.long / 2 - 0.15), pan + PAN.thick, yoke),
      part(c, yaw, end.dx, 0, pan, [PAN.long, PAN.deep, PAN.thick], BRASS, {
        tag: "pan",
        decals: [{ on: "top", rect: [0.05, 0.06, 0.95, 0.94], fill: "#b08a24" }],
      }),
    );
    const floor = pan + PAN.thick;
    if (!end.year) {
      // Last year's load under its cover: something is there, and nobody could read it.
      out.push(
        part(
          c,
          yaw,
          end.dx,
          0,
          floor,
          [PAN.long - 0.4, PAN.deep - 0.4, 0.9 * up],
          toneOf("#30363d"),
          {
            tag: "covered",
            decals: [0.25, 0.5, 0.75].map(
              (v): Decal => ({
                on: "all",
                rect: [0.06, v - 0.04, 0.94, v + 0.04],
                fill: "#545d68",
              }),
            ),
          },
        ),
      );
      continue;
    }

    // The blocks, one by one, filling a layer before the next.
    const count = end.year.value > 0 ? Math.ceil(end.year.value / unit) : 0;
    const pitch = BLOCK.size + BLOCK.gap;
    for (let k = 0; k < count; k++) {
      const on = easeOut((build - 0.35 - end.order * 0.15 - k * 0.012) / 0.2);
      if (on <= 0) continue;
      const layer = Math.floor(k / (BLOCK.along * BLOCK.across));
      const at = k % (BLOCK.along * BLOCK.across);
      const ax = ((at % BLOCK.along) - (BLOCK.along - 1) / 2) * pitch;
      const ay = (Math.floor(at / BLOCK.along) - (BLOCK.across - 1) / 2) * pitch;
      out.push(
        part(
          c,
          yaw,
          end.dx + ax,
          ay,
          floor + layer * BLOCK.size,
          [BLOCK.size, BLOCK.size, BLOCK.size * on],
          end.tone,
          { tag: "load", lit: true },
        ),
      );
    }

    // Before the pile is on the figure rises (never below 1 for a year that has some); at rest it is exact.
    const { value } = end.year;
    const rising = Math.max(1, Math.round(value * Math.min(1, build) * 0.9));
    const shown = build >= 1 || value === 0 ? value : Math.min(rising, Math.max(1, value - 1));
    out.push(
      ...board(
        c,
        yaw,
        end.dx,
        side * SIGN.toward,
        SIGN.wide,
        [
          { text: String(end.year.year), tall: 0.5, fill: "#ffd866", weight: 700 },
          { text: formatCount(shown), tall: 1.05 },
        ],
        "along",
        PLAZA_TOP + SIGN.lift,
        "year-sign",
      ),
    );
  }

  // What the weighing says, on a plaque hung on the post under the beam, between the pans and
  // over the years' signs: the station's finding, at headline size. It goes up with the post.
  if (known)
    out.push(
      part(
        c,
        yaw,
        0,
        side * (POST.wide / 2 + 0.1),
        PLAZA_TOP + PLAQUE.lift * up,
        [Math.max(2.0, model.change.length * 0.42), 0.14, PLAQUE.tall],
        toneOf("#0d1117"),
        {
          tag: "board",
          lit: true,
          texts: (["left", "right"] as const).map((on) => ({
            on,
            rect: [0.06, 0.12, 0.94, 0.88] as [number, number, number, number],
            text: model.change,
            fill: LIT,
            weight: 800,
          })),
          decals: [{ on: "sides", rect: [0, 0, 1, 0.07], fill: LIT }],
        },
      ),
    );
  return out;
};
