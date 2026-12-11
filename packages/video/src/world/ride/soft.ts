/*
 * The soft look's shared shapes (spec 2026-12-11-ride-soft-look): a tree's crown as round puffs
 * instead of stacked blocks, as the maintainer asked of the Blender renders ("jangan kebanyakan
 * kotak"). Buildings, cars, the train and Cell stay boxes.
 */
import { TONE } from "./palette";
import { placed } from "./place";
import type { Ball } from "./prims";
import type { V3 } from "./project";

/**
 * The leaves of a tree whose trunk stands `dx` along and `dy` across a group's frame from `c`,
 * starting `z` above the ground, for a tree of scale `s` (the old leaf block was 1.1 `s` wide).
 * Near, a large puff with two smaller, lighter ones on top; `far` (seen from high over the year),
 * one puff, which keeps the overview's frame inside its polygon budget.
 */
export function crown(
  c: V3,
  yaw: number,
  dx: number,
  dy: number,
  z: number,
  s: number,
  opts: { tag: string; far: boolean },
): Ball[] {
  const ball = (ox: number, oy: number, oz: number, r: number, color: string): Ball => ({
    kind: "ball",
    c: placed(c, yaw, dx + ox, dy + oy, z + oz),
    r,
    color,
    shade: true,
    tag: opts.tag,
  });
  if (opts.far) return [ball(0, 0, 0.7 * s, 0.7 * s, TONE.leaf.top)];
  return [
    ball(0, 0, 0.62 * s, 0.62 * s, TONE.leaf.top),
    ball(0, -0.25 * s, 1.15 * s, 0.42 * s, TONE.leafTop.top),
    ball(0.1 * s, 0.25 * s, 1.1 * s, 0.42 * s, TONE.leafTop.top),
  ];
}
