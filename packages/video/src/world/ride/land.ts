/*
 * The land the train crosses: the year's squares on both sides of the rail, the rail itself, a
 * gate for every month, lamps and trees beyond the squares, and a beacon on the first and the
 * busiest day. Only what lies inside the view is built.
 */
import { random } from "remotion";
import { heatLevels } from "../../heat";
import type { City } from "../city";
import type { Gate } from "./gates.model";
import { heat, mixHex, TONE, toneOf } from "./palette";
import { part, railBox } from "./place";
import type { FaceText, Solid } from "./prims";
import { frustum, gem, pine } from "./shapes";
import { building } from "./stations/scenery";
import { quarterOf } from "./stations/signs";
import type { RideStop } from "./stops";
import {
  at,
  dayPlace,
  FIRST_ROW,
  heading,
  PLAZA,
  PLAZA_AHEAD,
  PLAZA_LATERAL,
  ROW_PITCH,
  railEnd,
  SQUARE,
  TURN,
  turning,
  weekS,
} from "./track";

/** A day lights when the train is this close behind it. */
export const LIGHT_AHEAD = 15;
/** A beacon: a lamp set into the top of its day's square, this wide and this tall. */
const BEACON = { side: 0.42, tall: 0.12 };
/** Gates and props keep this far from a plaza, so nothing stands between the camera and a hero. */
const CLEAR = 8;
/**
 * The avenue runs this far from the rail's middle: just behind a plaza of the usual depth, where
 * a station's town has its street. Behind a deeper plaza it eases further out.
 */
const AVENUE_LATERAL = PLAZA_LATERAL + PLAZA.deep / 2 + 1.25;
/** The avenue's pieces: long on a straight, short where it bends. A building stands every so often. */
const AVENUE_LONG = 6;
const AVENUE_SHORT = 1.5;
const BUILDING_STEP = 6;
/** How far along the rail the avenue takes to ease out to a deeper plaza's street and back. */
const AVENUE_EASE = 4;
const AVENUE_TONE = toneOf("#262c36");
const AVENUE_WALLS = ["#3b4a5c", "#4a535e", "#30476b", "#5a4634", "#2f5d50"];
/** How far from the rail's middle a month sign stands: clear of the train, and of the camera that rides behind it. */
export const SIGN_LATERAL = 3;
/**
 * How far behind and ahead of where the train rests a station's own sign reaches: its widest is
 * about nine long and ends just behind the engine. A month sign there crosses the rail.
 */
export const SIGN_ZONE = [10, 1] as const;
const SLEEPER = 0.7;

export type View = {
  trainS: number;
  /** Only what lies between these distances along the rail is built. */
  from: number;
  to: number;
  /** 0 on the ride; 1 at the overview, where every day with data is lit and small things are left out. */
  overview: number;
  /**
   * The stretch of rail drawn with its sleepers. Outside it the rail is long plain strips, as at
   * the overview. Left out, the whole view has sleepers.
   */
  detail?: [number, number];
};
export type Land = { ground: Solid[]; objects: Solid[] };

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function land(
  city: City,
  gates: readonly Gate[],
  stops: readonly RideStop[],
  view: View,
): Land {
  const ground: Solid[] = [];
  const objects: Solid[] = [];
  const weeks = Math.max(...city.plots.map((plot) => plot.col)) + 1;
  const end = railEnd(weeks);
  const inView = (s: number) => s >= view.from && s <= view.to;
  const plazas = stops.filter((stop) => stop.plaza).map((stop) => stop.s + PLAZA_AHEAD);
  const byPlaza = (s: number) => plazas.some((p) => Math.abs(s - p) < CLEAR);
  const far = view.overview > 0.5;

  // The year: one square per day.
  const levels = heatLevels(city.plots);
  for (const plot of city.plots) {
    const { s, lateral } = dayPlace(plot);
    if (!inView(s)) continue;
    if (plot.state === "not-yet") {
      // An outline, never a dim square: a day that has not happened is not a day with zero.
      ground.push(
        railBox(s, lateral, 0, [SQUARE, SQUARE, 0.04], TONE.dim, { outline: true, tag: "day" }),
      );
      continue;
    }
    const level = levels[plot.index] ?? 0;
    const riding = clamp01((view.trainS + LIGHT_AHEAD - s) / 2.5);
    const lit = riding + (1 - riding) * clamp01(view.overview);
    if (plot.state !== "active" || level === 0 || lit <= 0) {
      ground.push(
        railBox(s, lateral, 0, [SQUARE, SQUARE, 0.04], TONE.dim, { edge: false, tag: "day" }),
      );
      continue;
    }
    const tone = heat(level - 1);
    ground.push(
      railBox(s, lateral, 0, [SQUARE, SQUARE, 0.05 + lit * level * 0.06], tone, {
        tag: "day",
        decals: [
          { on: "top", rect: [0.16, 0.16, 0.84, 0.84], fill: mixHex(tone.top, "#ffffff", 0.16) },
        ],
      }),
    );
  }

  // The rail on its ballast. Near the train it has sleepers; further off, and from far away, it
  // is long strips. The rail doubles back, so a run the train is not on can be in the picture:
  // it is always drawn, only plainer. The ballast and the sleepers are wider than the gauge, so
  // their middles are nearer the camera than the far rail: sorted by them they were painted over
  // it and only one rail showed (issue #143). Like a plaza, the bed is painted before what is on it.
  const strip = (s: number, piece: number, sleepers: boolean) => {
    const mid = s + piece / 2;
    ground.push(
      railBox(mid, 0, 0, [piece + 0.02, 2.3, 0.02], TONE.gravel, {
        edge: false,
        tag: "ballast",
        under: 2,
      }),
    );
    if (sleepers)
      ground.push(
        railBox(s, 0, 0.02, [0.22, 1.5, 0.05], TONE.soil, {
          edge: false,
          tag: "sleeper",
          under: 1,
        }),
      );
    for (const lateral of [-0.5, 0.5]) {
      ground.push(
        railBox(mid, lateral, 0.07, [piece + 0.02, 0.08, 0.08], TONE.rail, {
          edge: false,
          tag: "rail",
        }),
      );
    }
  };
  const railFrom = Math.max(0, view.from);
  const railTo = Math.min(view.to, end);
  const [nearFrom, nearTo] = far
    ? [railTo, railTo]
    : [
        Math.max(railFrom, Math.floor((view.detail?.[0] ?? railFrom) / SLEEPER) * SLEEPER),
        Math.min(railTo, view.detail?.[1] ?? railTo),
      ];
  const COARSE = 4;
  for (let s = Math.floor(railFrom / COARSE) * COARSE; s + COARSE <= nearFrom; s += COARSE) {
    strip(Math.max(0, s), COARSE, false);
  }
  if (!far) for (let s = nearFrom; s <= nearTo; s += SLEEPER) strip(s, SLEEPER, true);
  for (let s = nearTo + (far ? 0 : SLEEPER); s <= railTo; s += COARSE) strip(s, COARSE, false);

  // A sign per month beside the rail, with its name and the contributions made before it. It is
  // low, so it never stands in front of a station's hero. A gate over the rail had to fold away
  // at every station once the stations stood close together.
  const plazaStops = stops.filter((stop) => stop.plaza);
  for (const gate of gates) {
    const s = weekS(gate.col) - 0.8;
    if (!inView(s)) continue;
    // Between two stations it keeps to the side of the one behind it: the shot in the middle of
    // a move is on the other side, and a sign there would pass between the camera and the train.
    // Where a station's own sign stands between the rail and its plaza, it crosses over.
    const behind = plazaStops.findLast((stop) => stop.s <= s);
    const ahead = plazaStops.find((stop) => stop.s > s);
    const kept = behind ? behind.side : ahead ? -ahead.side : 1;
    const beside = plazaStops.some(
      (stop) => stop.side === kept && s > stop.s - SIGN_ZONE[0] && s < stop.s + SIGN_ZONE[1],
    );
    const lateral = (beside ? -kept : kept) * SIGN_LATERAL;
    // Coloured by the quarter it opens: the signs along the year change as the year does.
    const quarter = quarterOf(gate.month);
    for (const dy of [-0.8, 0.8]) {
      objects.push(
        frustum(at(s, lateral + dy), { sides: 8, r: 0.08, top: 0.06, h: 0.6 }, TONE.dark, {
          tag: "gate-post",
        }),
      );
    }
    const [mx, my] = at(s, lateral);
    objects.push(
      gem([mx, my, 0.6 + 1.25 + 0.22], 0.18, toneOf(quarter.mark), { tag: "gate-mark" }),
    );
    const texts: FaceText[] = (["front", "back"] as const).flatMap((on): FaceText[] =>
      gate.line
        ? [
            { on, rect: [0.06, 0.54, 0.94, 0.94], text: gate.name, fill: "#ffffff" },
            // As tall as the month: the total is what the sign is for.
            { on, rect: [0.04, 0.1, 0.96, 0.52], text: gate.line, fill: "#7ee08f" },
          ]
        : [{ on, rect: [0.08, 0.2, 0.92, 0.8], text: gate.name, fill: "#ffffff" }],
    );
    objects.push(
      railBox(
        s,
        lateral,
        0.6,
        [0.12, 2.4, 1.25],
        // Printed flat, as a station's sign is, so its words read the same on either face.
        { top: quarter.face, left: quarter.face, right: quarter.face },
        {
          lit: true,
          tag: "gate-sign",
          texts,
          decals: [{ on: "all", rect: [0, 0, 1, 0.07], fill: quarter.mark }],
        },
      ),
    );
  }

  // Lamps, trees, rocks and bushes beyond the squares: the land around the line.
  if (!far) {
    const outer = FIRST_ROW + 3 * ROW_PITCH + SQUARE;
    for (let k = Math.max(0, Math.ceil(view.from / 4.5)); k * 4.5 <= Math.min(view.to, end); k++) {
      const s = k * 4.5;
      if (byPlaza(s)) continue;
      for (const side of [-1, 1] as const) {
        if (k % 2 === 0 && side === (k % 4 === 0 ? 1 : -1)) {
          const c = at(s, side * (outer + 0.7));
          objects.push(
            part(c, 0, 0, 0, 0, [0.34, 0.34, 0.14], TONE.mid, { edge: false, tag: "prop" }),
          );
          objects.push(
            part(c, 0, 0, 0, 0.14, [0.12, 0.12, 2.3], TONE.dark, { edge: false, tag: "prop" }),
          );
          objects.push(
            part(c, 0, 0, 0, 2.44, [0.36, 0.36, 0.24], TONE.lamp, { lit: true, tag: "prop" }),
          );
        }
        const kind = random(`prop-${k}-${side}`);
        // Clear of the avenue and what stands on it: near the squares, or out beyond them.
        const roll = random(`prop-lat-${k}-${side}`);
        const c = at(s, side * (roll < 0.45 ? outer + 1.4 + roll * 3.6 : outer + 9.6 + roll * 5));
        const size = 0.8 + random(`prop-size-${k}-${side}`) * 0.5;
        if (kind < 0.5) {
          objects.push(...pine(c, size, TONE.leaf, TONE.leafTop, TONE.wood, "prop"));
        } else if (kind < 0.75) {
          objects.push(part(c, kind * 6, 0, 0, 0, [0.7, 0.5, 0.32], TONE.rock, { tag: "prop" }));
        } else {
          objects.push(
            part(c, 0, 0, 0, 0, [0.8, 0.8, 0.42], TONE.leaf, {
              tag: "prop",
              decals: [{ on: "top", rect: [0.15, 0.15, 0.85, 0.85], fill: TONE.leafTop.left }],
            }),
          );
        }
      }
    }
  }

  // A beacon on the first active day and on the busiest day: real dates, marked where they are.
  // It is a lamp set into the square, not on a post: these days have a station of their own just
  // beyond the squares, and anything standing on the square stood in front of it.
  for (const index of new Set([city.firstActiveIndex, city.busiestIndex])) {
    const plot = index === null ? undefined : city.plots[index];
    if (!plot) continue;
    const { s, lateral } = dayPlace(plot);
    if (!inView(s)) continue;
    objects.push(
      railBox(s, lateral, 0.3, [BEACON.side, BEACON.side, BEACON.tall], TONE.lamp, {
        lit: true,
        tag: "beacon",
      }),
    );
  }

  // The avenue: one road on each side of the rail, the rail's whole length, round the inside of
  // every turn as well as the outside, and joined across both ends of the rail, so the town is one
  // street network. Through a station's town it runs just behind that plaza, however deep the
  // station built it, easing out and back over a few pieces. Between towns a building stands on
  // it now and then.
  const towns = stops
    .filter((stop) => stop.plaza)
    .map((stop) => {
      const [long, deep] = stop.plazaSize ?? [PLAZA.long, PLAZA.deep];
      return {
        side: stop.side,
        centre: stop.s + PLAZA_AHEAD,
        half: (long + 7) / 2,
        lateral: PLAZA_LATERAL + deep / 2 + 1.25,
      };
    });
  /** How far out the avenue runs at `s` on `side`, and whether a town stands there. */
  const avenueAt = (s: number, side: 1 | -1) => {
    let lateral = AVENUE_LATERAL;
    let inTown = false;
    for (const town of towns) {
      if (town.side !== side) continue;
      const off = Math.abs(s - town.centre) - town.half;
      if (off < 0) inTown = true;
      const ease = Math.max(0, Math.min(1, 1 - off / AVENUE_EASE));
      lateral = Math.max(lateral, AVENUE_LATERAL + (town.lateral - AVENUE_LATERAL) * ease);
    }
    return { lateral, inTown };
  };
  // Long pieces on the straights, short ones where the road bends: round a turn, and where it
  // eases out to a deeper plaza's street. Seen from the overview, three times as long: too small there
  // for the corners to show, and the frame keeps inside its polygon budget.
  const short = far ? AVENUE_SHORT * 3 : AVENUE_SHORT;
  const long = far ? AVENUE_LONG * 3 : AVENUE_LONG;
  const bends = (s: number) =>
    [-short, 0, long].some((d) => turning(s + d) !== 0) ||
    towns.some((town) => {
      const off = Math.abs(Math.abs(s - town.centre) - town.half);
      return town.lateral !== AVENUE_LATERAL && off < AVENUE_EASE + long;
    });
  const start = Math.max(-AVENUE_SHORT, view.from - long);
  const stop = Math.min(view.to, end) + AVENUE_SHORT;
  const pieces: { s: number; step: number }[] = [];
  for (let s = start; s < stop; ) {
    const step = Math.min(bends(s) ? short : long, stop - s);
    pieces.push({ s: s + step / 2, step });
    s += step;
  }
  for (const { s, step } of pieces) {
    const turn = turning(s);
    for (const side of [-1, 1] as const) {
      const { lateral } = avenueAt(s, side);
      // Round a turn the road is longer than the rail on the outside and shorter on the inside.
      const inside = turn !== 0 && side !== turn;
      const stretch = turn === 0 ? 1 : inside ? 1 - lateral / TURN : 1 + lateral / TURN;
      ground.push(
        railBox(s, side * lateral, 0, [step * stretch + 0.2, 1.5, 0.06], AVENUE_TONE, {
          tag: "avenue",
          under: 2,
          edge: false,
          decals: far ? [] : [{ on: "top", rect: [0.3, 0.46, 0.7, 0.54], fill: "#8b949e" }],
        }),
      );
    }
  }
  // Now and then a building on it between the towns: never in a town (it has its own rows),
  // inside a turn (no room) or past the rail.
  for (
    let k = Math.max(0, Math.ceil(view.from / BUILDING_STEP));
    k * BUILDING_STEP <= Math.min(view.to, end);
    k++
  ) {
    const s = k * BUILDING_STEP;
    const turn = turning(s);
    for (const side of [-1, 1] as const) {
      const { lateral, inTown } = avenueAt(s, side);
      if (inTown || (turn !== 0 && side !== turn)) continue;
      const wide = 2.2 + random(`avenue-wide-${k}-${side}`) * 0.9;
      objects.push(
        building(
          { c: at(s, side * (lateral + 2.3)), yaw: heading(s), overview: view.overview },
          0,
          0,
          [wide, 2.0],
          2 + Math.floor(random(`avenue-floors-${k}-${side}`) * 3),
          AVENUE_WALLS[k % AVENUE_WALLS.length] ?? "#3b4a5c",
          0.3,
          `avenue-${k}-${side}`,
          false,
        ),
      );
    }
  }
  // A street across each end of the rail joins the two sides into one loop.
  for (const s of [-AVENUE_SHORT, end + AVENUE_SHORT]) {
    if (s > view.to + AVENUE_LONG || s < view.from - AVENUE_LONG) continue;
    ground.push(
      railBox(s, 0, 0, [1.5, AVENUE_LATERAL * 2 + 1.5, 0.06], AVENUE_TONE, {
        tag: "avenue",
        under: 2,
        edge: false,
      }),
    );
  }

  return { ground, objects };
}
