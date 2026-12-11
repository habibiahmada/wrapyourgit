import { commitsText, projectsModel } from "../../scenes/projects.model";
import { TONE, toneOf } from "../palette";
import type { Decal, FaceText, Solid } from "../prims";
import { PLAZA } from "../track";
import { clip, NEAR_ENOUGH, nameBoard, PLAZA_TOP, part, plaza, type Station } from "./kit";

/** A shelf level: how long and deep every one is, and how tall the first and the others are. */
const LONG = 8;
const DEEP = 2;
const FIRST = { tall: 2.1, name: [0.17, 0.8], figure: [0.84, 1.98] } as const;
const REST = { tall: 1.5 } as const;
/** The boards between the levels stand proud of them; the posts stand at their corners. */
const BOARD = { thick: 0.1, over: 0.25 };
const POST = 0.14;
/** Above each folder a dark gap, which its tab rises into; under it the board's shadow. */
const GAP = { top: 0.14, tab: 0.09, foot: 0.07 };
const MANILA = "#e2bf7d";
const TAB = "#d3a95e";
const INK = "#24292f";
const SIGN_SCALE = 1.3;
const LEVEL = { top: "#2d333b", left: "#22272e", right: "#1c2128" };
const easeOut = (t: number) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 3;

/**
 * A shelf with one manila folder per repository, the one with the most commits at the bottom (the
 * approved render, projects4). Every level is as long as the largest; the folder on it is as long
 * as the repository's share of the largest, so the lengths compare truly, from zero. Name and
 * commits are printed on the folder, or on the shelf beside it where the folder is too short.
 * The shelf grows up out of the plaza, then the folders slide in one after another; a figure
 * rises as its folder slides and is exact when the train stops, and a folder that has not come in
 * is not there, so nothing ever reads zero.
 */
export const projects: Station = (ctx) => {
  const { data, c, yaw, build } = ctx;
  const model = projectsModel(data);

  if (model.empty) {
    // An empty shelf is not zero commits to show: the bases stand shuttered, and the board says so.
    const out: Solid[] = plaza(ctx);
    for (const slot of [-1, 0, 1]) {
      out.push(
        part(c, yaw, slot * 2.6, 0, PLAZA_TOP, [1.7, 1.7, 0.9], TONE.dark, {
          tag: "shuttered",
          decals: [0.2, 0.4, 0.6, 0.8].map(
            (v): Decal => ({ on: "all", rect: [0.1, v - 0.03, 0.9, v + 0.03], fill: "#545d68" }),
          ),
        }),
      );
    }
    out.push(...nameBoard(ctx, [model.title], { deep: PLAZA.deep, fit: true, scale: SIGN_SCALE }));
    return out;
  }

  const out: Solid[] = plaza(ctx);
  const fine = ctx.overview < NEAR_ENOUGH;
  const n = model.stacks.length;
  const most = Math.max(...model.stacks.map((stack) => stack.commits));
  const total =
    model.stacks.reduce((sum, _, i) => sum + (i === 0 ? FIRST : REST).tall, 0) +
    (n + 1) * BOARD.thick;
  // How high the shelf has grown: everything above it is not there yet.
  const reach = total * easeOut(build / 0.4);
  if (reach <= 0) {
    out.push(...nameBoard(ctx, [model.title], { deep: PLAZA.deep, fit: true, scale: SIGN_SCALE }));
    return out;
  }
  const grown = (from: number, tall: number) => Math.max(0, Math.min(tall, reach - from));
  const shelf = toneOf("#3b4448");
  const board = (from: number) => {
    const thick = grown(from, BOARD.thick);
    if (thick > 0)
      out.push(
        part(c, yaw, 0, 0, PLAZA_TOP + from, [LONG + POST * 2, DEEP + BOARD.over, thick], shelf, {
          tag: "shelf-board",
        }),
      );
  };
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      out.push(
        part(
          c,
          yaw,
          sx * (LONG / 2 + POST / 2),
          sy * (DEEP / 2 + BOARD.over / 2 - POST / 2),
          PLAZA_TOP,
          [POST, POST, reach],
          toneOf("#15191d"),
          { tag: "shelf-post", edge: false },
        ),
      );
    }
  }

  let from = 0;
  model.stacks.forEach((stack, i) => {
    const rows = i === 0 ? FIRST : REST;
    board(from);
    from += BOARD.thick;
    const base = from;
    from += rows.tall;
    const tall = grown(base, rows.tall);
    if (tall <= 0) return;
    const slid = (build - 0.3 - (n === 1 ? 0 : 0.4 * (i / (n - 1)))) / 0.3;
    const decals: Decal[] = [{ on: "all", rect: [0, 0, 1, GAP.foot / rows.tall], fill: "#161b22" }];
    const texts: FaceText[] = [];
    if (slid > 0) {
      const share = stack.commits / most;
      const length = share * easeOut(slid);
      const lid = 1 - GAP.top / rows.tall;
      decals.push({ on: "sides", rect: [0, GAP.foot / rows.tall, length, lid], fill: MANILA });
      // The tab rises from the folder's far end into the gap above it.
      if (fine)
        decals.push({
          on: "sides",
          rect: [
            Math.max(0.005, length - 0.16),
            lid,
            Math.max(0.01, length - 0.03),
            lid + GAP.tab / rows.tall,
          ],
          fill: TAB,
        });
      // Before it has come in the figure rises (never below 1); at rest it is the model's exact words.
      const rising = Math.max(1, Math.round(stack.commits * Math.min(1, slid) * 0.9));
      const figure = commitsText(
        build >= 1 ? stack.commits : Math.min(rising, stack.commits - 1 || 1),
      );
      const row = ([top, bottom]: readonly [number, number]): [number, number] => [
        1 - bottom / rows.tall,
        1 - top / rows.tall,
      ];
      const name = clip(stack.label, 14);
      // A long folder carries its own words in ink; a short one has them printed on the shelf
      // beside it, light on dark, so no word ever sits half on the folder and half off it.
      const on = share >= 0.5;
      const u: [number, number] = on ? [0.03, share - 0.03] : [share + 0.03, 0.97];
      const ink = on ? INK : "#f0f3f6";
      const spans: { text: string; v: [number, number]; weight: number }[] =
        i === 0
          ? [
              { text: name, v: row(FIRST.name), weight: 700 },
              { text: figure, v: row(FIRST.figure), weight: 800 },
            ]
          : // Two lines, the name over the commits, as a folder's label reads.
            [
              { text: name, v: [0.52, lid - 0.02], weight: 700 },
              { text: figure, v: [0.08, 0.48], weight: 800 },
            ];
      for (const face of ["left", "right"] as const) {
        for (const { text, v, weight } of spans)
          texts.push({ on: face, rect: [u[0], v[0], u[1], v[1]], text, fill: ink, weight });
      }
    }
    out.push(
      part(c, yaw, 0, 0, PLAZA_TOP + base, [LONG, DEEP, tall], LEVEL, {
        tag: "folder",
        lit: slid > 0,
        texts: tall < rows.tall ? [] : texts,
        decals,
      }),
    );
  });
  board(from);

  out.push(...nameBoard(ctx, [model.title], { deep: PLAZA.deep, fit: true, scale: SIGN_SCALE }));
  return out;
};
