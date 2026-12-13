import { TONE, toneOf } from "../palette";
import type { Solid } from "../prims";
import { PLAZA } from "../track";
import { PLAZA_TOP, part, plaza, type Station } from "./kit";

/** More days than this stand as this many posts; the headline says the real number. */
export const STREAK_POSTS = 60;
/** The lane is never longer than a standard plaza, so it stays clear of the next stop. */
const LANE = PLAZA.long - 1.2;
const POST = 1.5;
const UNLIT = toneOf("#3d3a2a");
/** How much of the build one lamp's light takes to come up. */
const RAMP = 0.2;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * The longest streak (spec stop 3): a lane of lamp posts along the rail, one per day of it. The
 * lamps light in order as the train pulls in, the last one the largest. At rest a light runs
 * along the lane from the first day to the last, once every 60 frames.
 */
export const streak: Station = (ctx) => {
  const { c, yaw, data, build, frame } = ctx;
  const n = Math.min(STREAK_POSTS, data.contributions.longestStreak.days);
  const gap = n > 1 ? Math.min(0.6, LANE / (n - 1)) : 0;
  const long = gap * Math.max(0, n - 1);
  const out: Solid[] = [...plaza(ctx)];
  if (build <= 0) return out;
  const top = PLAZA_TOP + POST;
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    const dx = -long / 2 + i * gap;
    const light = clamp01((build * (1 + RAMP) - i / n) / RAMP);
    const run = Math.max(0, Math.cos(((frame % 60) / 60 - i / n) * Math.PI * 2)) ** 4;
    const glow = light * (last ? 1 : 0.5 + 0.5 * run);
    const lamp = last ? 0.42 : 0.24;
    out.push(
      part(c, yaw, dx, 0, PLAZA_TOP, [0.1, 0.1, POST], TONE.dark, {
        tag: "streak-post",
        edge: false,
      }),
      // Only a lamp's own colour may glow (stations.test.ts), so an unlit lamp is dark glass
      // and a lit one is the lamp tone, its halo as bright as the light running past it.
      part(c, yaw, dx, 0, top, [lamp, lamp, last ? 0.38 : 0.2], glow > 0 ? TONE.lamp : UNLIT, {
        tag: "streak-lamp",
        lit: glow > 0,
        glow: glow > 0,
        glowStrength: glow,
        edge: false,
      }),
    );
  }
  return out;
};
