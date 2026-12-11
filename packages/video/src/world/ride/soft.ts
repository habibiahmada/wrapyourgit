/*
 * The soft look's shared shapes (spec 2026-12-11-ride-soft-look): a tree's crown as round puffs
 * instead of stacked blocks, as the maintainer asked of the Blender renders ("jangan kebanyakan
 * kotak"). Buildings, cars, the train and Cell stay boxes.
 */
import { TONE, toneOf } from "./palette";
import { placed } from "./place";
import type { Ball, Box, Solid } from "./prims";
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

/** How far a contact shadow reaches past its box on each side, and how it is coloured. */
const SHADOW_SPREAD = 0.12;
const SHADOW = toneOf("#1a2029");
/** A box narrower than this (a pole, a post) casts no shadow worth drawing. */
const SHADOW_MIN_SIDE = 0.3;
/**
 * A box lowered onto the plaza casts its shadow from this high up, growing from nothing to full
 * size as it lands, so the shadow never appears all at once (the ride's "nothing pops" rule).
 */
const SHADOW_FADE = 1;
/**
 * Where shadows come in the painting order: after the plaza (under 3), before any slab that stands
 * on it (tiers and stages are under 2), which must cover a shadow's edge, not lie under it.
 */
const SHADOW_UNDER = 2.5;

/**
 * A dark footprint under every box that stands on the floor at `floorZ`, a little larger than
 * the box, so a hero sits on its plaza instead of floating over it (the renders' contact shadow).
 * Slabs (`under`) and the plaza itself cast none.
 */
export function contactShadows(solids: readonly Solid[], floorZ: number): Box[] {
  const out: Box[] = [];
  for (const s of solids) {
    if (s.kind !== "box" || s.under !== undefined || s.outline) continue;
    if (s.tag === "plaza" || s.tag === "step" || s.tag === "shadow") continue;
    const [x, y, z] = s.at;
    const [w, d] = s.size;
    const lift = z - floorZ;
    if (lift <= -0.01 || lift >= SHADOW_FADE || w < SHADOW_MIN_SIDE || d < SHADOW_MIN_SIDE)
      continue;
    const grown = 1 - Math.max(0, lift) / SHADOW_FADE;
    const sw = (w + 2 * SHADOW_SPREAD) * grown;
    const sd = (d + 2 * SHADOW_SPREAD) * grown;
    out.push({
      kind: "box",
      at: [x + w / 2 - sw / 2, y + d / 2 - sd / 2, floorZ + 0.005],
      size: [sw, sd, 0.01],
      tone: SHADOW,
      yaw: s.yaw ?? 0,
      // The box's own turning point, so the shadow turns with it and stays under it.
      pivot: s.pivot ?? [x + w / 2, y + d / 2],
      edge: false,
      under: SHADOW_UNDER,
      tag: "shadow",
    });
  }
  return out;
}
