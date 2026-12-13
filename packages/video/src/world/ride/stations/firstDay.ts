import { MONTHS } from "../../fade";
import { mixHex, TONE, toneOf } from "../palette";
import type { Solid } from "../prims";
import { calendarPage, PLAZA_TOP, part, plaza, type Station } from "./kit";

/** The foundation: three cells a side, each this wide, on a slab this thick. */
const CELL = 1.05;
const SLAB = 0.2;
const BLOCK = { off: "#196c2e", on: "#39d353" };

/**
 * The first day with a contribution (spec stop 1): an empty foundation, three cells a side, and
 * the year's first block on one corner of it. Beside it a calendar page stands open at the date.
 * It all grows out of the ground as the train pulls in (model.ts); at rest the block breathes,
 * brightening and dimming once every 60 frames.
 */
export const firstDay: Station = (ctx) => {
  const { c, yaw, data, build, frame } = ctx;
  const out: Solid[] = [...plaza(ctx)];
  const date = data.moments.firstDay;
  if (date === null || build <= 0) return out;
  const fx = 1.6;
  const side = CELL * 3 + 0.3;
  out.push(
    part(c, yaw, fx, 0, PLAZA_TOP, [side, side, SLAB], TONE.mid, { tag: "foundation", under: 2 }),
  );
  const top = PLAZA_TOP + SLAB;
  for (const i of [-1, 0, 1])
    for (const j of [-1, 0, 1])
      out.push(
        part(c, yaw, fx + i * CELL, j * CELL, top, [CELL - 0.08, CELL - 0.08, 0.04], TONE.lamp, {
          tag: "foundation-cell",
          outline: true,
          edge: false,
        }),
      );
  // `frame % 60` rather than `frame`: a cosine of 70/60 turns is not bit-for-bit one of 10/60.
  const breath = 0.6 + 0.4 * Math.cos(((frame % 60) / 60) * Math.PI * 2);
  out.push(
    part(
      c,
      yaw,
      fx - CELL,
      -CELL,
      top,
      [CELL - 0.12, CELL - 0.12, CELL - 0.12],
      toneOf(mixHex(BLOCK.off, BLOCK.on, breath)),
      { tag: "first-block", lit: true },
    ),
  );
  const month = (MONTHS[Number(date.slice(5, 7)) - 1] ?? "").slice(0, 3);
  out.push(
    ...calendarPage(
      c,
      yaw,
      -2.6,
      0,
      PLAZA_TOP,
      { wide: 2.2, thick: 0.3, tall: 2.6, band: 0.26 },
      { month, day: String(Number(date.slice(8, 10))) },
    ),
  );
  return out;
};
