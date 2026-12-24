/*
 * From solids to a picture: boxes (with detail and words painted on their faces) and balls go
 * through the camera and come out as flat primitives, far to near, ready to paint in order.
 * A box face is dropped when it looks away or crosses the lens; what is left keeps the landing's
 * crisp edges and fog with distance, lit at dusk (ADR-0041): an upright face takes its colour from
 * how it turns to the light and darkens toward its foot, standing boxes cast shadows on the floors
 * they stand on, and lamps and lit windows glow.
 */
import { type Light, lightFor, litShare } from "./light";
import { LAMP_LIGHT, mixHex, SHADOW, SHADOW_ALPHA, TONE, type Tone } from "./palette";
import { type Frame, NEAR, projector, type RideCamera, type V3 } from "./project";
import type { Shape } from "./shapes";

/** `front` is the box's +x face, `back` its -x, `left` its +y, `right` its -y. */
export type FaceName = "top" | "front" | "back" | "left" | "right";
/** `sides` is left and right; `all` is the four upright faces. */
export type FaceSet = FaceName | "sides" | "all";
type Rect = [u0: number, v0: number, u1: number, v1: number];

/**
 * A rectangle (or the disc inside it) on a face, in the face's own 0..1 units: `u` runs left to
 * right as seen from outside, `v` runs up. On the top face `u` runs along +x and `v` along +y.
 */
export type Decal = { on: FaceSet; rect: Rect; fill: string; round?: boolean };
/** One line of text fitted inside `rect` on a face, lying on the face. */
export type FaceText = {
  on: FaceSet;
  rect: Rect;
  text: string;
  fill: string;
  weight?: number;
  /** Turn the text half round in its rect: for words on the ground read from the other side. */
  flip?: boolean;
  /**
   * How much of the text shows, 0 to 1 (default 1). While the train rests at a stop, the words of
   * every other stop and of the month signs fade, so the stop's own are the ones that read.
   */
  alpha?: number;
};

export type Box = {
  kind: "box";
  at: V3;
  size: V3;
  tone: Tone;
  /** Turn about the vertical through `pivot` (the box's centre when left out), radians. */
  yaw?: number;
  pivot?: [number, number];
  /** A hairline edge in a lighter shade of the face. Default true. */
  edge?: boolean;
  /** Skip the fog: lit things stay bright far away. */
  lit?: boolean;
  /** Edges only, no fill: a day that has not happened. */
  outline?: boolean;
  decals?: Decal[];
  texts?: FaceText[];
  /** An image printed near the top of each upright face that is tall enough for it. */
  logo?: string;
  /** The logo's side in world units; by default 62% of the face's shorter side. */
  logoSide?: number;
  /** What this box is ("day", "sleeper", "gate-sign"), for tests and debugging; never drawn. */
  tag?: string;
  /**
   * For a wide slab that others stand on (a plaza, a tier, a plinth). Faces are sorted by their
   * middles, and a wide floor's middle can be nearer the camera than a block on its far half, so
   * it would be painted over the block's foot. A box with `under` is painted before every box
   * without it; among slabs the higher number goes first (the plaza under the tier under a plinth).
   */
  under?: number;
};
export type Ball = { kind: "ball"; c: V3; r: number; color: string; opacity?: number };
/**
 * A flat picture standing in the world, always square to the screen, like a cut-out. `c` is
 * where it stands; `anchor` is the point of the picture (0 to 1 across and down) that stands
 * there; `wide` and `tall` are its size in world units at that distance.
 */
export type Picture = {
  kind: "picture";
  c: V3;
  href: string;
  wide: number;
  tall: number;
  anchor: [number, number];
  /**
   * How high over `c` what the picture shows stands, when that is less than the picture itself
   * (a figure in the middle of a wider sheet). The camera frames this, as it frames a hero's top.
   */
  reach?: number;
  /**
   * How far to each side of `c` what the picture shows reaches on screen, when it is wider than
   * the boxes round it (a whole city block on one sheet). The camera keeps this in frame too.
   */
  spread?: number;
};
export type Solid = Box | Ball | Picture | Shape;
export type Fog = { color: string; near: number; far: number };

type Matrix = [number, number, number, number, number, number];
/** Colour stops of a gradient: where along it (0 to 1), and a CSS colour. */
export type Stops = [number, string][];
/**
 * A straight gradient painted over a polygon's own fill, on the same path, from `from` to `to` on
 * screen: the dark at a wall's foot, the warm sheen on a top, the dusk in the sky.
 */
export type Wash = {
  from: [number, number];
  to: [number, number];
  stops: Stops;
  /** "lighter" adds light; "source-over" lays the colour over. */
  blend: "lighter" | "source-over";
};
export type Prim =
  | {
      kind: "poly";
      pts: [number, number][];
      fill: string | null;
      stroke: string | null;
      wash?: Wash;
      depth: number;
    }
  | {
      kind: "circle";
      x: number;
      y: number;
      r: number;
      fill: string;
      opacity: number;
      depth: number;
    }
  | { kind: "image"; matrix: Matrix; href: string; depth: number }
  | {
      kind: "text";
      matrix: Matrix;
      text: string;
      /** Where the text is centred, in world units along and down the face from the rect's top left. */
      x: number;
      y: number;
      /** Font size in world units. */
      size: number;
      fill: string;
      weight: number;
      /** How tall a capital letter is on screen, for checking that it can be read. */
      capHeightPx: number;
      /** How much of it shows, 0 to 1. */
      alpha: number;
      depth: number;
    }
  | {
      /** A soft round light (or dark), its height squashed by `squash` about its centre. */
      kind: "glow";
      x: number;
      y: number;
      r: number;
      squash: number;
      stops: Stops;
      blend: "lighter" | "source-over";
      depth: number;
    }
  | {
      /** Every cast shadow of a layer, filled at once so where two overlap it is no darker. */
      kind: "shadow";
      paths: [number, number][][];
      fill: string;
      alpha: number;
      depth: number;
    };

/** Further than anything in the scene: what `under` adds to a slab's place in the painting order. */
const UNDER = 10_000;
/**
 * Where a layer's shadows come in the painting order: after every slab marked `under` (at UNDER
 * and past it) and every floor (just past this), before everything that stands on them.
 */
const SHADOWS_AT = UNDER / 2;
/** A thin box on the ground this wide or wider is a floor: it takes shadows and casts none. */
const FLOOR = { tall: 0.25, high: 0.6, area: 1 };
/** A lamp's glow, as a share of the focal length over its distance. */
const LAMP_GLOW = 1.1;
/** A lit window's glow, as a share of the window's size; none below this many pixels across. */
const WINDOW_GLOW = 1;
const LEAST_GLOW_PX = 7;
/** A shape whose reach is less than this many pixels on screen is drawn as one outline. */
const WHOLE_BELOW_PX = 16;
/**
 * At most this many glows in a layer, the biggest kept: a far view of the city has hundreds of lit
 * windows, each too small to light anything, and each glow is a gradient to paint.
 */
const MOST_GLOWS = 160;
/** The dark at a wall's foot: how strong, and how far up it fades (world units, at most). */
const FOOT_DARK = 0.58;
const FOOT_REACH = 1.6;
/** A top at least this big gets the warm sheen from the light's side. */
const SHEEN_AREA = 0.6;
/**
 * A wash shorter than this on screen is left off: a far face's gradient cannot be seen, and each
 * one costs a gradient to paint (about a sixth of a frame's paint time when every face had one).
 */
const LEAST_WASH_PX = 20;

/** The convex hull of screen points, counter-clockwise, so a nonzero fill unites several hulls. */
function hull(points: [number, number][]): [number, number][] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (run: [number, number][]) => {
    const out: [number, number][] = [];
    for (const p of run) {
      while (out.length >= 2) {
        const a = out[out.length - 2];
        const b = out[out.length - 1];
        if (!a || !b || cross(a, b, p) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(pts), ...half([...pts].reverse())];
}
/**
 * How far toward white a face's hairline is from the face: a light line round every face, as on
 * the landing's isometric kit (isokit.tsx Tone.edge), so a box reads as a drawn block.
 */
const EDGE_LIGHT = 0.2;
/** A puff nearer than this would cover the view. */
const BALL_NEAR = 3;
const CAP_HEIGHT = 0.7;
const CHAR_WIDTH = 0.6;

/** The font size (world units) at which `text` fills a `wide` by `tall` rect. */
export function fitText(text: string, wide: number, tall: number): number {
  return Math.min(tall * 0.92, wide / (CHAR_WIDTH * Math.max(1, text.length)));
}

/** Corners run bottom-left, bottom-right, top-right, top-left as seen from outside the face. */
const FACES: { name: FaceName; normal: V3; corners: [V3, V3, V3, V3] }[] = [
  {
    name: "top",
    normal: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
  },
  {
    name: "front",
    normal: [1, 0, 0],
    corners: [
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
      [1, 0, 1],
    ],
  },
  {
    name: "back",
    normal: [-1, 0, 0],
    corners: [
      [0, 1, 0],
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
    ],
  },
  {
    name: "left",
    normal: [0, 1, 0],
    corners: [
      [1, 1, 0],
      [0, 1, 0],
      [0, 1, 1],
      [1, 1, 1],
    ],
  },
  {
    name: "right",
    normal: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
  },
];

/**
 * How much wider, as a share, one face must look than another for a line printed on both to show
 * on it alone: within this the line fades across from one face to the other.
 */
const FACE_BLEND = 0.3;

const isOn = (set: FaceSet, face: FaceName) =>
  set === face ||
  (set === "all" && face !== "top") ||
  (set === "sides" && (face === "left" || face === "right"));

const length = (a: V3, b: V3) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

/** The most primitives a frame's scene may hold (ADR-0013); glows give way first. */
export const PRIM_BUDGET = 4000;

/**
 * The scene's two layers, the ground and what stands on it, inside the frame's budget: when it is
 * full, the objects' smallest glows are left off first, and nothing else.
 */
export function sceneLayers(
  ground: readonly Solid[],
  objects: readonly Solid[],
  cam: RideCamera,
  frame: Frame,
  fog: Fog,
): [Prim[], Prim[]] {
  const under = scenePrims(ground, cam, frame, fog);
  return [under, scenePrims(objects, cam, frame, fog, PRIM_BUDGET - 1 - under.length)];
}

/** `room` is how many primitives the layer may hold; glows beyond it are left off, smallest first. */
export function scenePrims(
  solids: readonly Solid[],
  cam: RideCamera,
  frame: Frame,
  fog: Fog,
  room = Number.POSITIVE_INFINITY,
): Prim[] {
  const lens = projector(cam, frame);
  const screen = (p: V3) => lens.toScreen(lens.toCamera(p));
  const fogged = (color: string, depth: number, lit: boolean | undefined) =>
    lit ? color : mixHex(color, fog.color, (depth - fog.near) / (fog.far - fog.near));
  const prims: Prim[] = [];
  const light = lightFor(cam);
  const shadows: [number, number][][] = [];

  for (const solid of solids) {
    if (solid.kind === "ball") {
      const c = lens.toCamera(solid.c);
      if (c[2] < BALL_NEAR) continue;
      const [x, y] = lens.toScreen(c);
      prims.push({
        kind: "circle",
        x,
        y,
        r: (solid.r * lens.focal) / c[2],
        fill: fogged(solid.color, c[2], false),
        opacity: solid.opacity ?? 1,
        depth: c[2],
      });
      continue;
    }

    if (solid.kind === "picture") {
      const c = lens.toCamera(solid.c);
      if (c[2] < BALL_NEAR) continue;
      const [px, py] = lens.toScreen(c);
      const w = (solid.wide * lens.focal) / c[2];
      const h = (solid.tall * lens.focal) / c[2];
      prims.push({
        kind: "image",
        matrix: [w, 0, 0, h, px - solid.anchor[0] * w, py - solid.anchor[1] * h],
        href: solid.href,
        depth: c[2],
      });
      continue;
    }

    if (solid.kind === "shape") {
      paintShape(solid, cam, frame, lens, light, fogged, prims, shadows);
      continue;
    }

    const [x, y, z] = solid.at;
    const [w, d, h] = solid.size;
    const yaw = solid.yaw ?? 0;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const [px, py] = solid.pivot ?? [x + w / 2, y + d / 2];
    const turn = (p: V3): V3 =>
      yaw === 0
        ? p
        : [
            px + (p[0] - px) * cos - (p[1] - py) * sin,
            py + (p[0] - px) * sin + (p[1] - py) * cos,
            p[2],
          ];

    // A box wholly outside the frame draws nothing. The whole year is always on the ground (the
    // rail doubles back, so any of it can be in a shot), and most of it is off screen in any one
    // frame: leaving it out here costs one projection instead of up to three faces.
    const middle = lens.toCamera(turn([x + w / 2, y + d / 2, z + h / 2]));
    const reach = Math.hypot(w, d, h) / 2;
    if (middle[2] < -reach) continue;
    if (middle[2] > reach) {
      const [mx, my] = lens.toScreen(middle);
      const spread = (reach * lens.focal) / (middle[2] - reach);
      if (mx < -spread || mx > frame.width + spread || my < -spread || my > frame.height + spread) {
        continue;
      }
    }

    const floor = !solid.under && h <= FLOOR.tall && z <= FLOOR.high && w * d >= FLOOR.area;
    if (!solid.outline && !solid.under && !floor && h > 0.04) {
      const shadow = castShadow(solid, light, turn, lens);
      if (shadow) shadows.push(shadow);
    }
    if (solid.tone === TONE.lamp && !solid.outline) {
      const glow = lampGlow(turn([x + w / 2, y + d / 2, z + h]), lens);
      if (glow) prims.push(glow);
    }

    // How wide each upright face looks from the camera: its width times how squarely it faces it.
    // A line printed on several faces shows on the one that looks widest, and hands over to the
    // next as the camera turns (FACE_BLEND), so the same number never reads twice, once small and
    // slanted.
    const square = new Map<FaceName, number>();
    for (const face of FACES) {
      if (face.normal[2] !== 0) continue;
      const n = face.normal;
      const normal: V3 = yaw === 0 ? n : [n[0] * cos - n[1] * sin, n[0] * sin + n[1] * cos, n[2]];
      const mid = turn([
        x + ((face.corners[0][0] + face.corners[2][0]) / 2) * w,
        y + ((face.corners[0][1] + face.corners[2][1]) / 2) * d,
        z + h / 2,
      ]);
      const to: V3 = [cam.pos[0] - mid[0], cam.pos[1] - mid[1], cam.pos[2] - mid[2]];
      const far = Math.hypot(to[0], to[1], to[2]) || 1;
      const across = n[0] !== 0 ? d : w;
      square.set(face.name, ((normal[0] * to[0] + normal[1] * to[1]) / far) * across);
    }
    /** How much of a line on `set` shows on `face`: all of it unless another of its faces looks wider. */
    const share = (set: FaceSet, face: FaceName): number => {
      const mine = square.get(face);
      if (mine === undefined) return 1;
      let other = Number.NEGATIVE_INFINITY;
      for (const [name, value] of square) {
        if (name !== face && isOn(set, name)) other = Math.max(other, value);
      }
      if (other === Number.NEGATIVE_INFINITY) return 1;
      const scale = Math.max(Math.abs(mine), Math.abs(other)) || 1;
      return Math.min(1, Math.max(0, 0.5 + (mine - other) / (FACE_BLEND * scale)));
    };

    for (const face of FACES) {
      const n = face.normal;
      const normal: V3 = yaw === 0 ? n : [n[0] * cos - n[1] * sin, n[0] * sin + n[1] * cos, n[2]];
      const world = face.corners.map(([i, j, k]) => turn([x + i * w, y + j * d, z + k * h])) as [
        V3,
        V3,
        V3,
        V3,
      ];
      const mid: V3 = [
        (world[0][0] + world[2][0]) / 2,
        (world[0][1] + world[2][1]) / 2,
        (world[0][2] + world[2][2]) / 2,
      ];
      const toward =
        normal[0] * (cam.pos[0] - mid[0]) +
        normal[1] * (cam.pos[1] - mid[1]) +
        normal[2] * (cam.pos[2] - mid[2]);
      if (toward <= 0) continue;
      const corners = world.map(lens.toCamera);
      if (corners.some((c) => c[2] < NEAR)) continue;
      const seen = lens.toCamera(mid)[2];
      const upright = normal[2] === 0;
      const lit = upright
        ? mixHex(solid.tone.right, solid.tone.left, litShare(normal, light))
        : solid.tone.top;
      const colour = fogged(lit, seen, solid.lit);
      // Where it comes in the painting order; the fog still goes by the real distance. A floor
      // goes before the shadows, which go before what stands on it.
      const depth = seen + (solid.under ?? 0) * UNDER + (floor ? SHADOWS_AT + 1 : 0);
      const pts = corners.map(lens.toScreen);
      let wash: Wash | undefined;
      if (!solid.outline && upright && h >= 0.35) {
        const foot: V3 = [
          (world[0][0] + world[1][0]) / 2,
          (world[0][1] + world[1][1]) / 2,
          world[0][2],
        ];
        wash = {
          from: screen(foot),
          to: screen([foot[0], foot[1], foot[2] + Math.min(h, FOOT_REACH)]),
          stops: [
            [0, `rgba(3,6,22,${FOOT_DARK})`],
            [1, "rgba(3,6,22,0)"],
          ],
          blend: "source-over",
        };
      } else if (!solid.outline && !upright && w * d >= SHEEN_AREA) {
        // From the corner the light comes from across to the far one.
        const sx = light.from[0] > 0 ? 1 : 0;
        const sy = light.from[1] > 0 ? 1 : 0;
        const sunny: V3 = [x + w * sx, y + d * sy, z + h];
        const shady: V3 = [x + w * (1 - sx), y + d * (1 - sy), z + h];
        wash = {
          from: screen(turn(sunny)),
          to: screen(turn(shady)),
          stops: [
            [0, "rgba(255,226,180,0.18)"],
            [1, "rgba(255,226,180,0)"],
          ],
          blend: "lighter",
        };
      }
      if (
        wash &&
        Math.hypot(wash.to[0] - wash.from[0], wash.to[1] - wash.from[1]) < LEAST_WASH_PX
      ) {
        wash = undefined;
      }
      prims.push({
        kind: "poly",
        pts,
        fill: solid.outline ? null : colour,
        stroke: solid.outline
          ? fogged(solid.tone.top, seen, solid.lit)
          : solid.edge === false
            ? colour
            : mixHex(colour, "#ffffff", EDGE_LIGHT),
        ...(wash ? { wash } : {}),
        depth,
      });
      /** A point on the face from its own units. */
      const point = (u: number, v: number): V3 => [
        world[0][0] + (world[1][0] - world[0][0]) * u + (world[3][0] - world[0][0]) * v,
        world[0][1] + (world[1][1] - world[0][1]) * u + (world[3][1] - world[0][1]) * v,
        world[0][2] + (world[1][2] - world[0][2]) * u + (world[3][2] - world[0][2]) * v,
      ];

      for (const decal of solid.decals ?? []) {
        if (!isOn(decal.on, face.name)) continue;
        const [u0, v0, u1, v1] = decal.rect;
        const outline: V3[] = decal.round
          ? Array.from({ length: 14 }, (_, k) => {
              const a = (k / 14) * Math.PI * 2;
              return point(
                (u0 + u1) / 2 + (Math.cos(a) * (u1 - u0)) / 2,
                (v0 + v1) / 2 + (Math.sin(a) * (v1 - v0)) / 2,
              );
            })
          : [point(u0, v0), point(u1, v0), point(u1, v1), point(u0, v1)];
        const fill = fogged(decal.fill, seen, solid.lit);
        if (decal.fill === LAMP_LIGHT && upright) {
          // A lit window spills light round itself, less as the face turns edge on.
          const facing = toward / Math.max(1e-6, length(mid, cam.pos));
          const size = Math.max((u1 - u0) * length(world[0], world[1]), (v1 - v0) * h);
          const r = (size * WINDOW_GLOW * lens.focal * Math.max(0, facing - 0.25)) / seen;
          if (r >= LEAST_GLOW_PX) {
            const [gx, gy] = screen(point((u0 + u1) / 2, (v0 + v1) / 2));
            prims.push({
              kind: "glow",
              x: gx,
              y: gy,
              r,
              squash: 1,
              stops: [
                [0, "rgba(255,200,110,0.2)"],
                [1, "rgba(255,170,70,0)"],
              ],
              blend: "lighter",
              depth: depth - 0.04,
            });
          }
        }
        prims.push({
          kind: "poly",
          pts: outline.map(screen),
          fill,
          stroke: fill,
          depth: depth - 0.02,
        });
      }

      /**
       * The matrix that lays a `wide` by `tall` patch of the face on the screen. A matrix is flat
       * and the view is not, so it is taken across the patch's middle: a line of text runs along
       * the patch's middle line, from the middle of one end to the middle of the other. Taken at
       * a corner, words on a face seen in steep perspective slant against the face's own edges
       * and run past the end the view has made short.
       */
      const patch = (
        topLeft: V3,
        topRight: V3,
        bottomLeft: V3,
      ): { matrix: Matrix; wide: number; tall: number } => {
        const wide = length(topLeft, topRight);
        const tall = length(topLeft, bottomLeft);
        const mid = (p: V3, q: V3): V3 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
        const bottomRight: V3 = [
          topRight[0] + bottomLeft[0] - topLeft[0],
          topRight[1] + bottomLeft[1] - topLeft[1],
          topRight[2] + bottomLeft[2] - topLeft[2],
        ];
        const left = screen(mid(topLeft, bottomLeft));
        const right = screen(mid(topRight, bottomRight));
        const top = screen(mid(topLeft, topRight));
        const bottom = screen(mid(bottomLeft, bottomRight));
        // Halfway between the ends on screen, so the patch reaches each end and no further.
        const centre = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2] as const;
        const ax = [(right[0] - left[0]) / wide, (right[1] - left[1]) / wide] as const;
        const ay = [(bottom[0] - top[0]) / tall, (bottom[1] - top[1]) / tall] as const;
        return {
          matrix: [
            ax[0],
            ax[1],
            ay[0],
            ay[1],
            centre[0] - (ax[0] * wide) / 2 - (ay[0] * tall) / 2,
            centre[1] - (ax[1] * wide) / 2 - (ay[1] * tall) / 2,
          ],
          wide,
          tall,
        };
      };

      for (const label of solid.texts ?? []) {
        if (!isOn(label.on, face.name) || label.text === "") continue;
        const alpha = (label.alpha ?? 1) * share(label.on, face.name);
        if (alpha <= 0.01) continue;
        const [u0, v0, u1, v1] = label.rect;
        const { matrix, wide, tall } = label.flip
          ? patch(point(u1, v0), point(u0, v0), point(u1, v1))
          : patch(point(u0, v1), point(u1, v1), point(u0, v0));
        if (!(wide > 0 && tall > 0)) continue;
        const size = fitText(label.text, wide, tall);
        prims.push({
          kind: "text",
          matrix,
          text: label.text,
          x: wide / 2,
          y: tall / 2,
          size,
          fill: fogged(label.fill, seen, solid.lit),
          weight: label.weight ?? 800,
          capHeightPx: CAP_HEIGHT * size * Math.hypot(matrix[2], matrix[3]),
          alpha,
          depth: depth - 0.03,
        });
      }

      if (solid.logo && face.name !== "top") {
        const faceWide = length(world[0], world[1]);
        const side = solid.logoSide ?? Math.min(faceWide, h) * 0.62;
        if (h < side * 1.15) continue;
        const inset = (faceWide - side) / 2 / faceWide;
        const top = 1 - (side * 0.14) / h;
        const bottom = top - side / h;
        const { matrix } = patch(point(inset, top), point(1 - inset, top), point(inset, bottom));
        // The image is one unit square under the matrix, so scale the matrix up to the logo's side.
        prims.push({
          kind: "image",
          matrix: [
            matrix[0] * side,
            matrix[1] * side,
            matrix[2] * side,
            matrix[3] * side,
            matrix[4],
            matrix[5],
          ],
          href: solid.logo,
          // Over the face's decals (a badge can sit behind it), under its printed text.
          depth: depth - 0.025,
        });
      }
    }
  }
  const glows = prims.filter((p) => p.kind === "glow");
  const others = prims.length - glows.length + (shadows.length > 0 ? 1 : 0);
  const most = Math.max(0, Math.min(MOST_GLOWS, room - others));
  if (glows.length > most) {
    const kept = new Set(glows.sort((a, b) => b.r - a.r).slice(0, most));
    for (let k = prims.length - 1; k >= 0; k--) {
      const p = prims[k];
      if (p?.kind === "glow" && !kept.has(p)) prims.splice(k, 1);
    }
  }
  if (shadows.length > 0) {
    prims.push({
      kind: "shadow",
      paths: shadows,
      fill: SHADOW,
      alpha: SHADOW_ALPHA,
      depth: SHADOWS_AT,
    });
  }
  return prims.sort((a, b) => b.depth - a.depth);
}

type Lens = ReturnType<typeof projector>;

/**
 * A convex shape's faces, lit like a box's: an upright face by how it turns to the light, a top
 * in its top tone, a slope between the two by how steep it is. Its shadow is the hull of every
 * corner dropped to its foot and moved along the light by its height. SPIKE.
 */
function paintShape(
  solid: Shape,
  cam: RideCamera,
  frame: Frame,
  lens: Lens,
  light: Light,
  fogged: (color: string, depth: number, lit: boolean | undefined) => string,
  prims: Prim[],
  shadows: [number, number][][],
): void {
  const all = solid.faces.flat();
  if (all.length === 0) return;
  const centre: V3 = [0, 1, 2].map(
    (k) => all.reduce((sum, p) => sum + (p[k] ?? 0), 0) / all.length,
  ) as V3;
  const reach = Math.max(
    ...all.map((p) => Math.hypot(p[0] - centre[0], p[1] - centre[1], p[2] - centre[2])),
  );
  const middle = lens.toCamera(centre);
  if (middle[2] < -reach) return;
  if (middle[2] > reach) {
    const [mx, my] = lens.toScreen(middle);
    const spread = (reach * lens.focal) / (middle[2] - reach);
    if (mx < -spread || mx > frame.width + spread || my < -spread || my > frame.height + spread) {
      return;
    }
  }
  const base = Math.min(...all.map((p) => p[2]));
  const tall = Math.max(...all.map((p) => p[2])) - base;
  if (!solid.under && tall > 0.04) {
    const pts = all.flatMap((p): V3[] => [
      [p[0], p[1], base],
      [p[0] + light.run[0] * (p[2] - base), p[1] + light.run[1] * (p[2] - base), base],
    ]);
    const seen = pts.map(lens.toCamera);
    if (!seen.some((c) => c[2] < NEAR)) shadows.push(hull(seen.map(lens.toScreen)));
  }
  if (solid.tone === TONE.lamp) {
    const glow = lampGlow([centre[0], centre[1], base + tall], lens);
    if (glow) prims.push(glow);
  }
  // Small on screen, its faces could not be told apart: one outline in a tone between its top and
  // its sides, which keeps a far wood of pines inside the frame's budget.
  if (middle[2] > reach && (reach * lens.focal) / middle[2] < WHOLE_BELOW_PX) {
    const corners = all.map(lens.toCamera);
    if (corners.some((c) => c[2] < NEAR)) return;
    const colour = fogged(
      mixHex(mixHex(solid.tone.right, solid.tone.left, 0.5), solid.tone.top, 0.35),
      middle[2],
      solid.lit,
    );
    prims.push({
      kind: "poly",
      pts: hull(corners.map(lens.toScreen)),
      fill: colour,
      stroke: colour,
      depth: middle[2] + (solid.under ?? 0) * UNDER,
    });
    return;
  }
  for (const face of solid.faces) {
    // Newell's normal: right for any flat polygon, whichever corners are given.
    const n: V3 = [0, 0, 0];
    for (let k = 0; k < face.length; k++) {
      const a = face[k] as V3;
      const b = face[(k + 1) % face.length] as V3;
      n[0] += (a[1] - b[1]) * (a[2] + b[2]);
      n[1] += (a[2] - b[2]) * (a[0] + b[0]);
      n[2] += (a[0] - b[0]) * (a[1] + b[1]);
    }
    const len = Math.hypot(n[0], n[1], n[2]) || 1;
    const normal: V3 = [n[0] / len, n[1] / len, n[2] / len];
    const mid: V3 = [0, 1, 2].map(
      (k) => face.reduce((sum, p) => sum + (p[k] ?? 0), 0) / face.length,
    ) as V3;
    const toward =
      normal[0] * (cam.pos[0] - mid[0]) +
      normal[1] * (cam.pos[1] - mid[1]) +
      normal[2] * (cam.pos[2] - mid[2]);
    if (toward <= 0) continue;
    const corners = face.map(lens.toCamera);
    if (corners.some((c) => c[2] < NEAR)) continue;
    const flat = Math.hypot(normal[0], normal[1]) || 1;
    const side = mixHex(
      solid.tone.right,
      solid.tone.left,
      litShare([normal[0] / flat, normal[1] / flat, 0], light),
    );
    const lit = mixHex(side, solid.tone.top, Math.max(0, normal[2]));
    const seen = lens.toCamera(mid)[2];
    const colour = fogged(lit, seen, solid.lit);
    prims.push({
      kind: "poly",
      pts: corners.map(lens.toScreen),
      fill: colour,
      stroke: solid.edge ? mixHex(colour, "#ffffff", EDGE_LIGHT) : colour,
      depth: seen + (solid.under ?? 0) * UNDER,
    });
  }
}

/**
 * A box's shadow on the level its foot stands on: the hull of its footprint and that footprint
 * moved along the light by its height. Null when any of it is at or behind the lens.
 */
function castShadow(
  solid: Box,
  light: Light,
  turn: (p: V3) => V3,
  lens: Lens,
): [number, number][] | null {
  const [x, y, z] = solid.at;
  const [w, d, h] = solid.size;
  const foot = (
    [
      [x, y, z],
      [x + w, y, z],
      [x + w, y + d, z],
      [x, y + d, z],
    ] as V3[]
  ).map(turn);
  const tip = foot.map((p): V3 => [p[0] + light.run[0] * h, p[1] + light.run[1] * h, p[2]]);
  const seen = [...foot, ...tip].map(lens.toCamera);
  if (seen.some((c) => c[2] < NEAR)) return null;
  return hull(seen.map(lens.toScreen));
}

/** The halo round a lamp's head, or null when it is behind the lens or too small to see. */
function lampGlow(head: V3, lens: Lens): Prim | null {
  const c = lens.toCamera(head);
  if (c[2] < NEAR) return null;
  const r = (LAMP_GLOW * lens.focal) / c[2];
  if (r < LEAST_GLOW_PX) return null;
  const [x, y] = lens.toScreen(c);
  return {
    kind: "glow",
    x,
    y,
    r,
    squash: 1,
    stops: [
      [0, "rgba(255,220,140,0.3)"],
      [0.3, "rgba(255,190,90,0.08)"],
      [1, "rgba(255,170,60,0)"],
    ],
    blend: "lighter",
    // Over what is just behind the lamp, under what is in front of it.
    depth: c[2] - 1,
  };
}
