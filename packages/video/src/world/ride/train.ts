/*
 * The train Cell drives: a small engine and two wagons of green cargo, each turned to its own
 * piece of rail so the train bends with the line. The engine takes its shape from the approved
 * render (engine2): a banded boiler, a dark smokebox at the front with the chimney on it, a sand
 * dome and a red buffer beam. Other detail is painted on the faces (a stripe, a headlamp, tail
 * lamps, the wheels), not added as more boxes.
 */
import { heat, mixHex, TONE, toneOf } from "./palette";
import { type BoxExtra, part } from "./place";
import type { Decal, Solid } from "./prims";
import type { V3 } from "./project";
import { at, heading } from "./track";

/** Where Cell sits on the engine, from its nose. */
export const CELL_SEAT = -0.35;
/** The smokebox at the front of the boiler, from the nose: its middle and its length. */
const SMOKEBOX = { at: 0.81, long: 0.28 };
/** The chimney stands on the smokebox. */
const CHIMNEY = SMOKEBOX.at;
/** The boiler runs from Cell's seat to the smokebox. */
const BOILER = { from: -0.05, to: SMOKEBOX.at - SMOKEBOX.long / 2 };
/** Dark bands round the boiler, as fractions of its length. */
const BANDS = [0.3, 0.68];

/** A wheel's size, the same on the engine and the wagons, and the skirt it is painted on. */
const WHEEL = 0.36;
const SKIRT = 0.38;
export const SKIRT_FILL = "#161b22";
/**
 * A wheel's tyre, light on the dark skirt. In INK it vanished into the skirt, and the small rim
 * left was no bigger than the sleeper ends under the train, which then read as square wheels.
 */
export const TYRE = "#8b949e";

/**
 * The lower side of a body `long` by `tall` that stands on the rail: a dark skirt with a wheel
 * painted at each of `axles` (distances from the body's middle). The wheels are paint on the
 * body's own sides, like every other detail of the train. As boxes of their own they were sorted
 * against the body face by face, and from some angles the body was painted over half a wheel, so
 * one wheel of a pair looked whole and the other cut.
 */
function running(long: number, tall: number, axles: readonly number[]): Decal[] {
  const v = (z: number) => z / tall;
  const out: Decal[] = [{ on: "all", rect: [0, 0, 1, v(SKIRT)], fill: SKIRT_FILL }];
  for (const axle of axles) {
    const u = 0.5 + axle / long;
    const disc = (share: number, fill: string): Decal => ({
      on: "sides",
      rect: [
        u - ((WHEEL / 2) * share) / long,
        v(WHEEL / 2 - (WHEEL / 2) * share),
        u + ((WHEEL / 2) * share) / long,
        v(WHEEL / 2 + (WHEEL / 2) * share),
      ],
      fill,
      round: true,
    });
    out.push(disc(1, TYRE), disc(0.64, "#30363d"), disc(0.26, TYRE));
  }
  return out;
}

/** The headlamp unlit, and lit: it warms from one to the other as the train's lamps come on. */
const LAMP_OFF = "#7d6a35";
const LAMP_ON = "#ffd866";

/**
 * The engine with its nose at `s`, and two wagons behind it. `lamps` is how far its headlamp is
 * lit, 0 to 1: it comes on at the opening (model.ts) and stays on for the rest of the ride.
 */
export function train(s: number, lamps = 1): Solid[] {
  const c = at(s);
  const yaw = heading(s);
  const e = (
    dx: number,
    dy: number,
    z: number,
    size: V3,
    tone = TONE.engine,
    extra: BoxExtra = {},
  ) => part(c, yaw, dx, dy, z, size, tone, { tag: "engine", ...extra });
  const out: Solid[] = [
    // The frame stands on the rail: its lower part is the skirt with the wheels, three axles
    // evenly spaced with the same overhang at each end, and a bright stripe above them.
    e(-0.3, 0, 0.02, [2.5, 1.1, 0.48], TONE.engine, {
      tag: "frame",
      decals: [
        ...running(2.5, 0.48, [-0.78, 0, 0.78]),
        { on: "sides", rect: [0, 0.84, 1, 0.94], fill: "#56d364" },
        // The tail lamps, on the dark skirt at the back. They used to be on a low bunker behind
        // Cell's seat, a block that read as nothing however it was shaped (issues #232, #236).
        { on: "back", rect: [0.08, 0.36, 0.21, 0.66], fill: "#ffd866", round: true },
        { on: "back", rect: [0.79, 0.36, 0.92, 0.66], fill: "#ffd866", round: true },
      ],
    }),
    e(1.0, 0, 0.2, [0.1, 1.24, 0.16], toneOf("#d9503f"), { tag: "buffer" }),
    e((BOILER.from + BOILER.to) / 2, 0, 0.5, [BOILER.to - BOILER.from, 0.8, 0.44], TONE.engine, {
      decals: BANDS.map((u) => ({
        on: "sides" as const,
        rect: [u - 0.035, 0, u + 0.035, 1] as [number, number, number, number],
        fill: "#145c26",
      })),
    }),
    e(0.15, 0, 0.94, [0.26, 0.36, 0.12], toneOf("#d8c79a"), { tag: "dome" }),
    // The smokebox's door is pale, with the headlamp at its top.
    e(SMOKEBOX.at, 0, 0.48, [SMOKEBOX.long, 0.86, 0.48], TONE.dark, {
      tag: "smokebox",
      decals: [
        { on: "front", rect: [0.2, 0.12, 0.8, 0.78], fill: "#e8dcb5", round: true },
        { on: "front", rect: [0.38, 0.5, 0.62, 0.72], fill: "#ffd866", round: true },
      ],
    }),
    // The headlamp itself, just proud of the smokebox's door where the door's lamp is painted.
    e(
      SMOKEBOX.at + SMOKEBOX.long / 2 + 0.02,
      0,
      0.72,
      [0.04, 0.2, 0.11],
      toneOf(mixHex(LAMP_OFF, LAMP_ON, lamps)),
      { tag: "headlamp", lit: true, glow: true, glowStrength: lamps, edge: false },
    ),
    e(CHIMNEY, 0, 0.96, [0.24, 0.24, 0.44], TONE.dark, { tag: "chimney" }),
    e(CHIMNEY, 0, 1.4, [0.34, 0.34, 0.08], TONE.mid, { tag: "chimney" }),
  ];
  for (const k of [0, 1]) {
    const ws = s - 2.8 - k * 1.5;
    const wc = at(ws);
    const wy = heading(ws);
    out.push(
      part(wc, wy, 0, 0, 0.02, [1.25, 1.05, 0.44], TONE.dark, {
        tag: "wagon",
        decals: running(1.25, 0.44, [-0.34, 0.34]),
      }),
    );
    out.push(
      part(wc, wy, 0, 0, 0.46, [1.05, 0.85, 0.36 + k * 0.12], heat(2 + k), {
        tag: "cargo",
        decals: [
          { on: "top", rect: [0.12, 0.12, 0.88, 0.88], fill: k ? "#7ee08f" : "#56d364" },
          { on: "all", rect: [0, 0.42, 1, 0.5], fill: "#196c2e" },
        ],
      }),
    );
  }
  return out;
}

/**
 * Smoke from the chimney: a puff every 5 frames that rises and fades over 35. The faster the
 * train goes, the further back along the rail an older puff has fallen; at rest every puff stands
 * over the chimney, so a station's rest loop repeats exactly.
 */
export function smoke(frame: number, trainS: number, speed: number): Solid[] {
  const out: Solid[] = [];
  const moving = Math.min(1, speed * 8);
  for (let k = 0; k < 8; k++) {
    const born = Math.floor(frame / 5) * 5 - k * 5;
    const age = (frame - born) / 35;
    if (age < 0 || age > 1) continue;
    const [x, y] = at(trainS + CHIMNEY - age * 35 * speed);
    out.push({
      kind: "ball",
      // At rest the column is short and faint: a tall one stood in front of the station's sign
      // for the whole stop. On the move it streams back, where it covers nothing.
      c: [x, y, 1.6 + age * (1.2 + moving * 1.2)],
      r: 0.14 + age * (0.22 + moving * 0.12),
      color: "#b1bac4",
      opacity: (1 - age) * (0.32 + moving * 0.18),
    });
  }
  return out;
}
