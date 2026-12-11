import type { LayoutFamily } from "@wyg/schema";
import { gardenModel } from "../../scenes/garden.model";
import { LIT, TONE, toneOf } from "../palette";
import type { Decal, FaceName, FaceText, Solid } from "../prims";
import { PLAZA } from "../track";
import { clip, NEAR_ENOUGH, nameBoard, PLAZA_TOP, part, plaza, type Station } from "./kit";

/** The screen: how wide in each frame shape, how thick, and how high its foot stands. */
const SCREEN = {
  wide: { landscape: 8.4, portrait: 7.2, compact: 6.4 } satisfies Record<LayoutFamily, number>,
  thick: 0.32,
  lift: 1.05,
};
/** Down the screen from its top, in world units: the margin, the title, the bar and the rows. */
const MARGIN = 0.3;
const TITLE = 0.62;
const BAR = { gap: 0.2, tall: 0.32 };
/** The top language's row is the stop's headline, so it is taller than the rest. */
const ROW = { first: 1.0, other: 0.62, gap: 0.08 };
/** Across the screen, as shares of its width: the colour square, the name and the share. */
const ACROSS = { square: 0.05, name: [0.12, 0.6], share: [0.64, 0.95] } as const;
/** The panel's grey for languages past the top five, as GitHub shows "Other". */
const OTHER = "#8b949e";
/** Where the screen stands across the plaza (away from the rail), and the keyboard (toward it). */
const BACK = 1.1;
const FRONT = 1.1;
/** How deep the plaza is in a narrow frame. */
const DEEP_NARROW = 6.4;
const easeOut = (t: number) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 3;

/** A language's name as the screen prints it. */
export const blockName = (name: string) => clip(name, 10);

/** How tall the screen is with `rows` languages on it. */
const screenTall = (rows: number) =>
  MARGIN * 2 +
  TITLE +
  BAR.gap +
  BAR.tall +
  BAR.gap +
  (rows > 0 ? ROW.first + (rows - 1) * (ROW.other + ROW.gap) : ROW.first);

/**
 * The languages of the year as GitHub's own Languages panel, on a monitor on the plaza (the
 * approved render, languages4): under its title a bar split by share, the rest of the code in
 * grey, and a row for each language with its colour square, its name and its share. The top
 * language's row is the largest, the stop's headline. A keyboard and a mouse sit in front. The
 * monitor grows up out of the plaza as the train comes, like every hero; nothing on it moves. A year with no languages leaves
 * the screen off, and the sign says why.
 */
export const languages: Station = (ctx) => {
  const { data, c, yaw, build, layout } = ctx;
  const model = gardenModel(data);
  const side = ctx.stop.side;
  // A narrow frame paints the station's name on the floor in front of the monitor, which needs room.
  const deep = layout === "landscape" ? PLAZA.deep : DEEP_NARROW;
  const out: Solid[] = plaza(ctx, PLAZA.long, deep);
  const wide = SCREEN.wide[layout];
  const rows = model.empty ? 0 : model.trees.length;
  const tall = screenTall(rows);
  const up = easeOut(build / 0.6);
  const fine = ctx.overview < NEAR_ENOUGH;
  const board = nameBoard(
    ctx,
    model.empty
      ? [model.title, { text: model.caption, tall: 0.34, fill: "#c9d1d9", weight: 700 }]
      : [model.title, { text: model.otherNote ?? "", tall: 0.36, fill: "#c9d1d9", weight: 700 }],
    { deep, fit: true, scale: 1.35 },
  );
  if (up <= 0) return [...out, ...board];

  // The stand: a foot on the plaza and a neck up to the screen.
  out.push(
    part(c, yaw, 0, -side * BACK, PLAZA_TOP, [2.2, 1.3, 0.12], TONE.dark, {
      tag: "monitor-stand",
    }),
    part(
      c,
      yaw,
      0,
      -side * BACK,
      PLAZA_TOP + 0.12,
      [0.5, 0.3, (SCREEN.lift - 0.12) * up],
      TONE.dark,
      {
        tag: "monitor-stand",
        edge: false,
      },
    ),
  );

  // The keyboard and the mouse, toward the rail.
  const keys: Decal[] = fine
    ? [0.18, 0.38, 0.58, 0.78].flatMap((v) =>
        Array.from({ length: 12 }, (_, k): Decal => {
          const u = 0.05 + k * 0.075;
          return { on: "top", rect: [u, v - 0.07, u + 0.06, v + 0.07], fill: "#6e7681" };
        }),
      )
    : [];
  out.push(
    part(c, yaw, -0.4, side * FRONT, PLAZA_TOP, [3.8, 1.2, 0.16], TONE.dark, {
      tag: "keyboard",
      decals: keys,
    }),
    part(c, yaw, 2.2, side * FRONT, PLAZA_TOP, [0.36, 0.52, 0.14], TONE.dark, {
      tag: "keyboard-mouse",
    }),
  );

  // The face toward the rail carries the panel; the back is the monitor's plain shell.
  const near: FaceName = side === 1 ? "left" : "right";
  const z = PLAZA_TOP + 0.12 + (SCREEN.lift - 0.12) * up;
  const v = (fromTop: number) => 1 - fromTop / tall;
  const decals: Decal[] = [
    { on: near, rect: [0.025, 0.04, 0.975, 0.96], fill: "#161b22" },
    { on: near, rect: [0.47, 0.012, 0.53, 0.025], fill: LIT },
  ];
  if (model.empty) {
    out.push(
      part(c, yaw, 0, -side * BACK, z, [wide, SCREEN.thick, tall * up], toneOf("#0d1117"), {
        tag: "covered",
        decals,
      }),
    );
    return [...out, ...board];
  }

  const texts: FaceText[] = [
    {
      on: near,
      rect: [0.06, v(MARGIN + TITLE), 0.6, v(MARGIN)],
      text: "Languages",
      fill: "#e6edf3",
      weight: 800,
    },
  ];
  // The bar: each language as wide as its share, then the rest in grey.
  const barTop = MARGIN + TITLE + BAR.gap;
  const span = 1 - ACROSS.square * 2 + 0.02;
  let u = ACROSS.square - 0.01;
  for (const tree of model.trees) {
    const w = tree.share * span;
    decals.push({ on: near, rect: [u, v(barTop + BAR.tall), u + w, v(barTop)], fill: tree.color });
    u += w;
  }
  if (model.other > 0)
    decals.push({
      on: near,
      rect: [u, v(barTop + BAR.tall), u + model.other * span, v(barTop)],
      fill: OTHER,
    });

  // A row to each language, the first the largest.
  let y = barTop + BAR.tall + BAR.gap;
  model.trees.forEach((tree, i) => {
    const h = i === 0 ? ROW.first : ROW.other;
    const square = (h * 0.5) / wide;
    decals.push({
      on: near,
      rect: [ACROSS.square - 0.01, v(y + h * 0.75), ACROSS.square - 0.01 + square, v(y + h * 0.25)],
      fill: tree.color,
    });
    texts.push(
      {
        on: near,
        rect: [ACROSS.name[0], v(y + h), ACROSS.name[1], v(y)],
        text: blockName(tree.name),
        fill: "#e6edf3",
        weight: i === 0 ? 800 : 700,
      },
      {
        on: near,
        rect: [ACROSS.share[0], v(y + h), ACROSS.share[1], v(y)],
        text: tree.label,
        fill: i === 0 ? "#ffd866" : "#c9d1d9",
        weight: 800,
      },
    );
    y += h + ROW.gap;
  });
  out.push(
    part(c, yaw, 0, -side * BACK, z, [wide, SCREEN.thick, tall * up], toneOf("#0d1117"), {
      tag: "language",
      lit: true,
      texts,
      decals,
    }),
  );

  out.push(...board);
  return out;
};
