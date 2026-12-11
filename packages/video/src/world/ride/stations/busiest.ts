import type { RecapData } from "@wyg/schema";
import { formatCount } from "../../../theme";
import { busiestModel } from "../../scenes/busiest.model";
import { LIT, TONE, toneOf } from "../palette";
import type { Decal, Solid } from "../prims";
import { PLAZA } from "../track";
import { nameBoard, PLAZA_TOP, part, plaza, type Station } from "./kit";

/** One day's cell on the month's page: its pitch, and the block's side on it. */
const PITCH = 0.98;
const BLOCK = 0.74;
/** The page lies a little above the plaza; the band with the month's name stands at its back. */
const PAGE = { tall: 0.12, margin: 0.2, band: 1.0 };
/** The plaza is deeper than most, so a six-week month fits on it. */
const DEEP = 6.6;
/** The plaza is longer too, so the count's block stands beside the page. */
const LONG = 12.6;
/** How tall the block of a day with nothing like the busiest day's count is, and of one with as much. */
const LOW = 0.12;
const HIGH = 0.75;
/** The tower's tiers from the page up: how wide and how tall each is, and its green. */
const TIERS = [
  { wide: 0.9, tall: 2.4, tone: toneOf("#238636") },
  { wide: 0.74, tall: 1.6, tone: toneOf("#2ea043") },
  { wide: 0.58, tall: 1.0, tone: toneOf("#3fb950") },
];
/** A storey of the tower: how tall, and how tall its band of glass is. */
const STOREY = 0.42;
const GLASS = 0.22;
/** The block with the count, standing at the page's end: how far along, how tall and how deep, and its width per character. */
const TAG = { at: 5.35, tall: 1.9, deep: 0.9, char: 0.62, pad: 0.7 };
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const easeOut = (t: number) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 3;

/**
 * The busiest day's month as GitHub's graph counts it: every day of that month with its count,
 * in its weekday's column (Sunday first) and its week's row. Empty when the year has no busiest
 * day.
 */
export function monthDays(
  data: RecapData,
): { date: string; count: number; col: number; row: number }[] {
  const busy = data.contributions.busiestDay?.date;
  if (!busy) return [];
  const month = busy.slice(0, 7);
  const first = new Date(`${month}-01T00:00:00Z`).getUTCDay();
  const length = new Date(
    Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0),
  ).getUTCDate();
  const counts = new Map(data.contributions.calendar.map((day) => [day.date, day.count]));
  return Array.from({ length }, (_, k) => {
    const date = `${month}-${String(k + 1).padStart(2, "0")}`;
    return {
      date,
      count: counts.get(date) ?? 0,
      col: (k + first) % 7,
      row: Math.floor((k + first) / 7),
    };
  });
}

/** The windows of one tier: a dark band to each storey, and the panes that are lit, the same every frame. */
function windows(tier: number, wide: number, tall: number): Decal[] {
  const decals: Decal[] = [];
  const cols = Math.max(2, Math.round(wide / 0.42));
  for (let floor = 0; 0.14 + floor * STOREY + GLASS < tall - 0.08; floor++) {
    const v0 = (0.14 + floor * STOREY) / tall;
    const v1 = (0.14 + floor * STOREY + GLASS) / tall;
    decals.push({ on: "all", rect: [0.08, v0, 0.92, v1], fill: "#0b2e17" });
    for (let k = 0; k < cols; k++) {
      // Lit by the pane's place, never by chance: the same tower on every frame.
      if ((tier * 5 + floor * 3 + k * 4) % 7 > 3) continue;
      const u0 = 0.1 + (k * 0.8) / cols;
      decals.push({
        on: "all",
        rect: [u0 + 0.02, v0, u0 + 0.8 / cols - 0.02, v1],
        fill: (tier + floor + k) % 4 === 0 ? "#ffd866" : "#d2f5da",
      });
    }
  }
  decals.push({ on: "top", rect: [0.1, 0.1, 0.9, 0.9], fill: "#0e4429" });
  return decals;
}

/**
 * The busiest day, on the page of its month. The month lies on the plaza as a pale page, its name
 * on a red band behind, and every day with contributions stands on it as a green block, as tall
 * as its share of the busiest day. As the train comes in the blocks are lowered on, and the
 * busiest day goes up as a tower tier by tier, its windows lit, with its count on a block beside
 * the page; last, a
 * gold plate marked "#1" is set on its top and turns once every 60 frames. The sign carries which
 * day it was. A year with no busiest day has no such stop; without one this draws the bare plaza.
 */
export const busiest: Station = (ctx) => {
  const { data, c, yaw, build, frame, stop } = ctx;
  const model = busiestModel(data);
  const out: Solid[] = plaza(ctx, LONG, DEEP);
  if (!model) return out;
  out.push(
    ...nameBoard(ctx, [model.headline, model.detail], {
      deep: DEEP,
      fit: true,
      scale: 1.3,
    }),
  );
  const down = easeOut(build / 0.3);
  if (down <= 0) return out;
  const days = monthDays(data);
  const rows = Math.max(...days.map((day) => day.row)) + 1;
  // A day's place: weeks run away from the rail, so the first week is at the back.
  const place = (col: number, row: number): [number, number] => [
    (col - 3) * PITCH,
    stop.side * (row - (rows - 1) / 2) * PITCH,
  ];
  const lift = (1 - down) * 5;
  const deep = rows * PITCH + PAGE.margin * 2;
  const long = 7 * PITCH + PAGE.margin * 2;
  out.push(
    part(c, yaw, 0, 0, PLAZA_TOP + lift, [long, deep, PAGE.tall], toneOf("#d0d7de"), {
      tag: "month-floor",
      lit: true,
    }),
  );
  const month = MONTHS[Number(data.contributions.busiestDay?.date.slice(5, 7)) - 1] ?? "";
  out.push(
    part(
      c,
      yaw,
      0,
      -stop.side * (deep / 2 - 0.09),
      PLAZA_TOP + PAGE.tall + lift,
      [long, 0.18, PAGE.band],
      toneOf("#da3633"),
      {
        tag: "calendar",
        lit: true,
        texts: (["left", "right"] as const).map((on) => ({
          on,
          rect: [0.08, 0.14, 0.92, 0.86] as [number, number, number, number],
          text: month.toUpperCase(),
          fill: "#ffffff",
          weight: 800,
        })),
      },
    ),
  );
  const top = PLAZA_TOP + PAGE.tall;
  const busy = data.contributions.busiestDay?.date;
  for (const day of days) {
    if (day.count <= 0 || day.date === busy) continue;
    const [dx, dy] = place(day.col, day.row);
    const share = Math.min(1, day.count / model.count);
    out.push(
      part(c, yaw, dx, dy, top + lift, [BLOCK, BLOCK, LOW + (HIGH - LOW) * share], heatOf(share), {
        tag: "day-block",
        lit: true,
      }),
    );
  }

  /** How far piece `k` of the tower has come down: each is lowered on after the one before it. */
  const landed = (k: number) => easeOut((build - 0.25 - k * 0.12) / 0.2);
  const home = days.find((day) => day.date === busy);
  const [tx, ty] = home ? place(home.col, home.row) : [0, 0];
  let z = top;
  TIERS.forEach((tier, k) => {
    const on = landed(k);
    if (on > 0) {
      out.push(
        part(c, yaw, tx, ty, z + (1 - on) * 5, [tier.wide, tier.wide, tier.tall], tier.tone, {
          tag: "record-tower",
          lit: true,
          decals: windows(k, tier.wide, tier.tall),
        }),
      );
    }
    z += tier.tall;
  });

  // The count on a block beside the page, lowered on with the tower's first tier.
  const first = landed(0);
  if (first > 0) {
    const figure = formatCount(model.count);
    const wide = Math.max(2.3, figure.length * TAG.char + TAG.pad);
    out.push(
      part(c, yaw, TAG.at, 0, PLAZA_TOP + (1 - first) * 5, [wide, TAG.deep, TAG.tall], TONE.ink, {
        tag: "count-tag",
        lit: true,
        decals: [{ on: "sides", rect: [0, 0.93, 1, 1], fill: LIT }],
        texts: (["left", "right"] as const).map((on) => ({
          on,
          rect: [0.08, 0.12, 0.92, 0.86] as [number, number, number, number],
          text: figure,
          fill: "#ffffff",
          weight: 800,
        })),
      }),
    );
  }

  // The plate on the tower's top: one turn every 60 frames, so a rest loop ends where it began.
  const plate = landed(3);
  if (plate > 0) {
    const turn = (((frame % 60) + 60) % 60) / 60;
    const drop = (1 - plate) * 5;
    out.push(
      part(c, yaw, tx, ty, z + drop, [0.12, 0.12, 0.3], TONE.dark, {
        tag: "record-tower",
        edge: false,
      }),
    );
    // Its own pivot: it turns about the tower's middle, not the plaza's.
    const post = part(c, yaw, tx, ty, z + 0.3 + drop, [0.95, 0.16, 0.95], TONE.lamp, {
      tag: "medal",
      lit: true,
      decals: [{ on: "sides", rect: [0.08, 0.08, 0.92, 0.92], fill: "#e3b341" }],
      texts: [
        { on: "sides", rect: [0.14, 0.2, 0.86, 0.8], text: "#1", fill: "#0d1117", weight: 800 },
      ],
    });
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const mid: [number, number] = [c[0] + tx * cos - ty * sin, c[1] + tx * sin + ty * cos];
    out.push({
      ...post,
      at: [mid[0] - post.size[0] / 2, mid[1] - post.size[1] / 2, post.at[2]],
      pivot: mid,
      yaw: yaw + turn * Math.PI * 2,
    });
  }
  return out;
};

/** A day's green: the share of the busiest day's count picks one of the graph's greens. */
function heatOf(share: number) {
  return toneOf(share > 0.66 ? "#39d353" : share > 0.33 ? "#26a641" : "#006d32");
}
