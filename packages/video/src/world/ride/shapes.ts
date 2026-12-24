/*
 * Solids that are not boxes: a round or many-sided post, tank or tower, a cone or a pyramid, a
 * pitched roof. Each is a convex shape given by its faces, so the painter lights, shades and
 * sorts it the way it does a box's faces. SPIKE: the builders a station would use.
 */
import type { Tone } from "./palette";
import type { V3 } from "./project";

export type Shape = {
  kind: "shape";
  /** Faces of a convex solid in world units, each counter-clockwise seen from outside. */
  faces: V3[][];
  tone: Tone;
  /** Skip the fog: lit things stay bright far away. */
  lit?: boolean;
  /** A hairline round each face. Off by default: a round thing has no edges to draw. */
  edge?: boolean;
  /** Painted before solids that stand on it (see Box.under). */
  under?: number;
  tag?: string;
};

type Extra = Omit<Shape, "kind" | "faces" | "tone">;

/**
 * A post, tank or tower standing on `c` (the middle of its foot): `sides` faces round, `r` from
 * the middle at the foot and `top` at the head (0 for a cone or pyramid), `h` tall. `squash`
 * makes it oval, narrower across than along `yaw`.
 */
export function frustum(
  c: V3,
  o: { sides: number; r: number; top?: number; h: number; yaw?: number; squash?: number },
  tone: Tone,
  extra: Extra = {},
): Shape {
  const top = o.top ?? o.r;
  const yaw = o.yaw ?? 0;
  const squash = o.squash ?? 1;
  const ring = (r: number, z: number): V3[] =>
    Array.from({ length: o.sides }, (_, k) => {
      const a = (k / o.sides) * Math.PI * 2 + Math.PI / o.sides;
      const u = Math.cos(a) * r;
      const v = Math.sin(a) * r * squash;
      return [
        c[0] + u * Math.cos(yaw) - v * Math.sin(yaw),
        c[1] + u * Math.sin(yaw) + v * Math.cos(yaw),
        z,
      ];
    });
  const foot = ring(o.r, c[2]);
  const head = ring(top, c[2] + o.h);
  const faces: V3[][] = [];
  for (let k = 0; k < o.sides; k++) {
    const n = (k + 1) % o.sides;
    const a = foot[k] as V3;
    const b = foot[n] as V3;
    if (top <= 1e-6) faces.push([a, b, [c[0], c[1], c[2] + o.h]]);
    else faces.push([a, b, head[n] as V3, head[k] as V3]);
  }
  if (top > 1e-6) faces.push(head);
  return { kind: "shape", faces, tone, ...extra };
}

/**
 * A pitched roof on a `w` by `d` footprint centred on `c`, its ridge `h` over the eaves and
 * running along `yaw` (the `w` side).
 */
export function gable(
  c: V3,
  o: { w: number; d: number; h: number; yaw?: number },
  tone: Tone,
  extra: Extra = {},
): Shape {
  const yaw = o.yaw ?? 0;
  const at = (u: number, v: number, z: number): V3 => [
    c[0] + u * Math.cos(yaw) - v * Math.sin(yaw),
    c[1] + u * Math.sin(yaw) + v * Math.cos(yaw),
    c[2] + z,
  ];
  const hw = o.w / 2;
  const hd = o.d / 2;
  const a = at(-hw, -hd, 0);
  const b = at(hw, -hd, 0);
  const e = at(hw, hd, 0);
  const f = at(-hw, hd, 0);
  const r0 = at(-hw, 0, o.h);
  const r1 = at(hw, 0, o.h);
  return {
    kind: "shape",
    faces: [
      [a, b, r1, r0],
      [e, f, r0, r1],
      [b, e, r1],
      [f, a, r0],
    ],
    tone,
    ...extra,
  };
}

/** A pine: a round trunk under two cones of leaves, `s` its size. */
export function pine(
  at: V3,
  s: number,
  leaf: Tone,
  top: Tone,
  trunk: Tone | null,
  tag: string,
): Shape[] {
  return [
    ...(trunk ? [frustum(at, { sides: 6, r: 0.1 * s, h: 0.7 * s }, trunk, { tag })] : []),
    frustum(
      [at[0], at[1], at[2] + 0.5 * s],
      { sides: 8, r: 0.72 * s, top: 0.08 * s, h: 1.25 * s },
      leaf,
      { tag },
    ),
    frustum([at[0], at[1], at[2] + 1.25 * s], { sides: 8, r: 0.5 * s, top: 0, h: 1.05 * s }, top, {
      tag,
    }),
  ];
}

/** A street lamp: a round pole and a lit lantern under a little dark cap. */
export function lantern(at: V3, tall: number, pole: Tone, light: Tone, tag: string): Shape[] {
  return [
    frustum(at, { sides: 6, r: 0.07, top: 0.05, h: tall }, pole, { tag }),
    frustum([at[0], at[1], at[2] + tall], { sides: 8, r: 0.13, top: 0.19, h: 0.24 }, light, {
      lit: true,
      tag,
    }),
    frustum([at[0], at[1], at[2] + tall + 0.24], { sides: 8, r: 0.24, top: 0, h: 0.16 }, pole, {
      tag,
    }),
  ];
}
