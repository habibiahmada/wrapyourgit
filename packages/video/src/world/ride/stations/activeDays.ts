import { mixHex, TONE, toneOf } from "../palette";
import type { Solid } from "../prims";
import { PLAZA } from "../track";
import { PLAZA_TOP, part, plaza, type Station } from "./kit";

/** The graph's length on its plaza: a standard plaza, so it stays clear of the next stop. */
const GRAPH = PLAZA.long - 1;
/** GitHub's contribution greens, from a quiet day to a busy one, and an empty day. */
const LEVELS = ["#0e4429", "#006d32", "#26a641", "#39d353"] as const;
const EMPTY = "#21262d";
/** How much of the build one column's light takes to come up. */
const SWEEP = 0.15;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * The days shown up (spec stop 2): the year's contribution graph laid on the ground beside the
 * rail, a week to a column and a weekday to a row, as on a GitHub profile. The active days light
 * from the year's first week to its last as the train pulls in; at rest a soft brightening runs
 * along the weeks every 60 frames.
 */
export const activeDays: Station = (ctx) => {
  const { c, yaw, data, build, frame, stop } = ctx;
  const days = data.contributions.calendar;
  const first = days[0]?.date;
  const offset = first ? new Date(`${first}T00:00:00Z`).getUTCDay() : 0;
  const weeks = Math.ceil((days.length + offset) / 7);
  // About 0.16 a day for a whole year: small squares, as on a profile, and a busy day stands
  // up from the graph like a little tower so the year reads from the side too.
  const step = GRAPH / weeks;
  const tile = step * 0.82;
  const long = weeks * step;
  const deep = 7 * step;
  const out: Solid[] = [...plaza(ctx)];
  if (build <= 0) return out;
  // On the plaza's edge by the rail, so the camera across the rail sees it nearest.
  const by = stop.side * (PLAZA.deep / 2 - deep / 2 - 0.45);
  const busiest = Math.max(1, ...days.map((d) => d.count));
  out.push(
    part(c, yaw, 0, by, PLAZA_TOP, [long + 0.3, deep + 0.3, 0.06], TONE.dark, {
      tag: "graph-frame",
      under: 2,
    }),
  );
  days.forEach((day, i) => {
    const col = Math.floor((i + offset) / 7);
    const row = (i + offset) % 7;
    // Sunday's row is the one furthest from the rail: the graph's top, seen from across it.
    const dx = -long / 2 + (col + 0.5) * step;
    const dy = by - stop.side * (deep / 2 - (row + 0.5) * step);
    const active = day.count > 0;
    const level = Math.min(3, Math.floor((day.count / busiest) * 4));
    const light = active ? clamp01((build * (1 + SWEEP) - col / weeks) / SWEEP) : 0;
    const wave = Math.max(0, Math.cos(((frame % 60) / 60 - col / weeks) * Math.PI * 2)) ** 6;
    const lit = mixHex(LEVELS[level] ?? LEVELS[0], "#aff5b4", 0.25 * wave * light);
    out.push(
      part(
        c,
        yaw,
        dx,
        dy,
        PLAZA_TOP + 0.06,
        [tile, tile, 0.04 + (active ? (level + 1) * 0.09 : 0)],
        toneOf(active ? mixHex(EMPTY, lit, light) : EMPTY),
        { tag: "graph-day", lit: active, glowStrength: light, edge: false },
      ),
    );
  });
  return out;
};
