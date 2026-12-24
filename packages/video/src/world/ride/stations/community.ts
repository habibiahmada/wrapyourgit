import { countText, skyModel } from "../../scenes/sky.model";
import { toneOf } from "../palette";
import { spot } from "../place";
import type { Decal, Solid } from "../prims";
import type { V3 } from "../project";
import { frustum, gem, type Shape, tube } from "../shapes";
import { PLAZA } from "../track";
import {
  NEAR_ENOUGH,
  nameBoard,
  PLAZA_TOP,
  part,
  plaza,
  type Station,
  towardRestCamera,
} from "./kit";
import { SIGNS } from "./signs";

/** Long enough for "about 12.9k" at a size that reads. */
const HALL = { long: 6.4, deep: 2.8, tall: 2.2 };
/** The round drum on the hall's roof, and the dome on it: its radius and how many rings make it. */
const DRUM = { r: 1.42, tall: 0.6 };
const DOME = { r: 1.5, rings: 7 };
/** Faces round the drum and the dome: round to the eye at the station's shot. */
const ROUND = 24;
/** Half the slit's width round the dome, radians: about one of its faces. */
const SLIT = 0.2;
/** How far the slit turns from the camera, and how high the telescope looks, radians. */
const TURN_ASIDE = 0.55;
const LOOK_UP = 1.0;
const DOME_SHELL = toneOf("#e8eef4");
const SLIT_DARK = toneOf("#0d1117");

/**
 * An observatory's dome on `foot` (the middle of its base): a white shell of rings, and the slit
 * the telescope looks out of, dark from the base over to the crown on the side it faces.
 */
function observatoryDome(foot: V3, facing: number): Shape[] {
  const shell: V3[][] = [];
  const slit: V3[][] = [];
  const point = (ring: number, k: number): V3 => {
    const e = (ring / DOME.rings) * (Math.PI / 2);
    const a = (k / ROUND) * Math.PI * 2;
    return [
      foot[0] + Math.cos(a) * Math.cos(e) * DOME.r,
      foot[1] + Math.sin(a) * Math.cos(e) * DOME.r,
      foot[2] + Math.sin(e) * DOME.r,
    ];
  };
  const crown: V3 = [foot[0], foot[1], foot[2] + DOME.r];
  for (let ring = 0; ring < DOME.rings; ring++) {
    for (let k = 0; k < ROUND; k++) {
      const n = (k + 1) % ROUND;
      const face =
        ring === DOME.rings - 1
          ? [point(ring, k), point(ring, n), crown]
          : [point(ring, k), point(ring, n), point(ring + 1, n), point(ring + 1, k)];
      // How far round from the way the slit faces the middle of this face is.
      const mid = ((k + 0.5) / ROUND) * Math.PI * 2;
      const off = Math.abs(Math.atan2(Math.sin(mid - facing), Math.cos(mid - facing)));
      (off < SLIT ? slit : shell).push(face);
    }
  }
  return [
    { kind: "shape", faces: shell, tone: DOME_SHELL, lit: true, tag: "dome" },
    { kind: "shape", faces: slit, tone: SLIT_DARK, lit: true, tag: "dome" },
  ];
}
/** More small stars than this and the sky above the dome stops reading as stars. */
const SKY = 28;
const STONE = toneOf("#4a535e");
const GOLD = toneOf("#ffd866");
const easeOut = (t: number) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 3;

/**
 * The community: an observatory. Its hall carries the stars, in the model's count; the sign says
 * what they are (this year's gain, or a running total when GitHub gave no gain) and the forks.
 * One small star rises from the dome for each star, up to a sky that still reads; they drift on a
 * 60-frame loop. No stars is said in words: no figure on the hall and no small stars.
 */
export const community: Station = (ctx) => {
  const { data, c, yaw, build, frame } = ctx;
  const fine = ctx.overview < NEAR_ENOUGH;
  const model = skyModel(data);
  const out: Solid[] = plaza(ctx);
  out.push(
    ...nameBoard(
      ctx,
      [
        model.stars.label,
        {
          text: `${countText(model.forks.value, model.forks.estimated)} ${model.forks.label}`,
          tall: 0.4,
        },
      ],
      { deep: PLAZA.deep, fit: true, scale: 1.25, style: SIGNS.community },
    ),
  );
  const landed = easeOut(build / 0.4);
  if (landed <= 0) return out;
  const drop = (1 - landed) * 5;

  // Before the hall has landed the figure rises (never below 1); at rest it is the model's count.
  const rising = Math.max(1, Math.round(model.stars.value * Math.min(1, build) * 0.9));
  const shown =
    build >= 1 ? model.stars.value : Math.min(rising, Math.max(1, model.stars.value - 1));
  let z = PLAZA_TOP;
  out.push(
    part(c, yaw, 0, 0, z + drop, [HALL.long, HALL.deep, HALL.tall], STONE, {
      tag: "observatory",
      lit: true,
      decals: [
        { on: "all", rect: [0, 0, 1, 0.07], fill: "#2a3038" },
        { on: "all", rect: [0, 0.92, 1, 1], fill: "#ffd866" },
        // On its two ends, where no figure is: a door under a round window, and a lit pane each side.
        ...(fine
          ? ([
              { on: "front", rect: [0.38, 0.07, 0.62, 0.52], fill: "#0d1117" },
              { on: "front", rect: [0.4, 0.6, 0.6, 0.84], fill: "#79c0ff", round: true },
              { on: "front", rect: [0.1, 0.3, 0.26, 0.62], fill: "#ffd866" },
              { on: "front", rect: [0.74, 0.3, 0.9, 0.62], fill: "#ffd866" },
              { on: "back", rect: [0.38, 0.07, 0.62, 0.52], fill: "#0d1117" },
              { on: "back", rect: [0.4, 0.6, 0.6, 0.84], fill: "#79c0ff", round: true },
              { on: "back", rect: [0.1, 0.3, 0.26, 0.62], fill: "#ffd866" },
              { on: "back", rect: [0.74, 0.3, 0.9, 0.62], fill: "#ffd866" },
            ] satisfies Decal[])
          : []),
      ],
      texts:
        model.stars.value > 0
          ? [
              {
                on: "sides",
                rect: [0.05, 0.14, 0.95, 0.86],
                text: countText(shown, model.stars.estimated),
                fill: "#ffffff",
              },
            ]
          : [],
    }),
  );
  z += HALL.tall;
  // A drum on the roof with a band of light round it, and a dome of rings on that.
  const roof = spot(c, yaw, 0, 0, z + drop);
  out.push(
    frustum(roof, { sides: ROUND, r: DRUM.r, h: DRUM.tall }, STONE, { tag: "dome", lit: true }),
    frustum(
      [roof[0], roof[1], roof[2] + DRUM.tall * 0.55],
      { sides: ROUND, r: DRUM.r + 0.04, h: 0.12 },
      GOLD,
      { tag: "dome", lit: true },
    ),
  );
  const base = roof[2] + DRUM.tall;
  // The slit and the telescope face the station's camera, turned a little aside so the barrel
  // shows its length; the telescope leans up out of the slit at LOOK_UP.
  const facing = towardRestCamera(ctx.stop, roof) + ctx.stop.side * TURN_ASIDE;
  const local = facing - yaw;
  const lean: V3 = [
    Math.cos(local) * Math.cos(LOOK_UP),
    Math.sin(local) * Math.cos(LOOK_UP),
    Math.sin(LOOK_UP),
  ];
  out.push(...observatoryDome([roof[0], roof[1], base], facing));
  // The telescope: a white barrel out of the dome, turned up to the sky and a little toward the
  // camera, so it reads as a telescope from the station's shot.
  const crown = base + DOME.r * 0.45;
  const out3 = (k: number) => spot(c, yaw, lean[0] * k, lean[1] * k, crown - c[2] + lean[2] * k);
  out.push(
    tube(out3(DOME.r * 0.55), out3(DOME.r + 1.25), 0.27, 12, toneOf("#e6edf3"), {
      tag: "telescope",
      lit: true,
    }),
    tube(out3(DOME.r + 0.8), out3(DOME.r + 0.98), 0.3, 12, GOLD, { tag: "telescope", lit: true }),
    tube(out3(DOME.r + 1.25), out3(DOME.r + 1.32), 0.24, 12, toneOf("#1f6feb"), {
      tag: "telescope",
      lit: true,
    }),
  );

  // The small stars: out of the dome over the second half of the build.
  const up = easeOut((build - 0.5) / 0.5);
  if (up <= 0) return out;
  const count = Math.min(model.drawn, SKY);
  const loop = (((frame % 60) + 60) % 60) / 60;
  // Out of the telescope's lens and on up its line of sight, spreading as they go: the stars it
  // sees, gold and white gems.
  const n = Math.hypot(lean[0], lean[1], lean[2]);
  const w: V3 = [lean[0] / n, lean[1] / n, lean[2] / n];
  const flat = Math.hypot(w[0], w[1]) || 1;
  const p1: V3 = [-w[1] / flat, w[0] / flat, 0];
  const p2: V3 = [
    w[1] * p1[2] - w[2] * p1[1],
    w[2] * p1[0] - w[0] * p1[2],
    w[0] * p1[1] - w[1] * p1[0],
  ];
  for (let i = 0; i < count; i++) {
    const t = ((i * 7) % count) / count;
    const drift = Math.sin((loop + i / 7) * Math.PI * 2) * 0.08;
    const d = (DOME.r + 1.6 + t * 2.4 + drift) * up + DOME.r * 0.55 * (1 - up);
    const spread = (0.2 + t * 0.9) * up;
    const a = i * 2.4;
    const ox = Math.cos(a) * spread;
    const oy = Math.sin(a) * spread;
    out.push(
      gem(
        spot(
          c,
          yaw,
          w[0] * d + p1[0] * ox + p2[0] * oy,
          w[1] * d + p1[1] * ox + p2[1] * oy,
          crown - c[2] + w[2] * d + p1[2] * ox + p2[2] * oy,
        ),
        0.16,
        i % 4 === 0 ? toneOf("#ffffff") : GOLD,
        { tag: "star", lit: true },
      ),
    );
  }
  return out;
};
