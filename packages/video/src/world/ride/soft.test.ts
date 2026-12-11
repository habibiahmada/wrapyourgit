import { expect, test } from "bun:test";
import { TONE } from "./palette";
import type { Ball, Box } from "./prims";
import { contactShadows, crown } from "./soft";

const c: [number, number, number] = [10, 20, 0];

test("a near crown is three shaded balls inside the old leaf box's footprint", () => {
  const balls = crown(c, 0, 1, 0, 0.7, 2, { tag: "scenery", far: false });
  expect(balls).toHaveLength(3);
  for (const b of balls) {
    expect(b.shade).toBe(true);
    expect(b.tag).toBe("scenery");
    expect(Math.hypot(b.c[0] - 11, b.c[1] - 20)).toBeLessThanOrEqual(0.55 * 2);
  }
  const lowest = Math.min(...balls.map((b) => b.c[2] - b.r));
  expect(lowest).toBeGreaterThanOrEqual(0.7);
  expect(balls.map((b) => b.color).sort()).toEqual(
    [TONE.leaf.top, TONE.leafTop.top, TONE.leafTop.top].sort(),
  );
});

test("a far crown is one ball", () => {
  expect(crown(c, 0, 0, 0, 0.7, 1, { tag: "prop", far: true })).toHaveLength(1);
});

test("a crown turns with its group", () => {
  const straight = crown(c, 0, 2, 0, 0, 1, { tag: "prop", far: true })[0] as Ball;
  const turned = crown(c, Math.PI / 2, 2, 0, 0, 1, { tag: "prop", far: true })[0] as Ball;
  expect(straight.c[0]).toBeCloseTo(12);
  expect(straight.c[1]).toBeCloseTo(20);
  expect(turned.c[0]).toBeCloseTo(10);
  expect(turned.c[1]).toBeCloseTo(22);
});

const floor = 0.3;
const standing: Box = {
  kind: "box",
  at: [2, 3, floor],
  size: [1, 2, 1.5],
  tone: TONE.plaza,
  yaw: 0.4,
  pivot: [5, 5],
  tag: "hero",
};

test("a box standing on the floor gets a slightly larger shadow under it", () => {
  const [shadow] = contactShadows([standing], floor);
  expect(shadow?.at).toEqual([1.88, 2.88, floor + 0.005]);
  expect(shadow?.size).toEqual([1.24, 2.24, 0.01]);
  // After the plaza (under 3), before any slab standing on it (tiers and stages are under 2).
  expect(shadow?.under).toBeLessThan(3);
  expect(shadow?.under).toBeGreaterThan(2);
  expect(shadow?.edge).toBe(false);
  expect(shadow?.tag).toBe("shadow");
});

test("a box above the floor gets none", () => {
  expect(contactShadows([{ ...standing, at: [2, 3, floor + 1.2] }], floor)).toEqual([]);
});

test("the plaza, slabs and thin posts get none", () => {
  expect(contactShadows([{ ...standing, tag: "plaza" }], floor)).toEqual([]);
  expect(contactShadows([{ ...standing, under: 2 }], floor)).toEqual([]);
  expect(contactShadows([{ ...standing, size: [0.12, 0.12, 2] }], floor)).toEqual([]);
});

test("a turned box's shadow turns with it, about the same point", () => {
  const [shadow] = contactShadows([standing], floor);
  expect(shadow?.yaw).toBe(0.4);
  expect(shadow?.pivot).toEqual([5, 5]);
  const [plain] = contactShadows([{ ...standing, yaw: 0, pivot: undefined }], floor);
  expect(plain?.pivot).toEqual([2.5, 4]);
});

test("a falling box's shadow grows as it comes down, so it never pops in", () => {
  const full = contactShadows([standing], floor)[0];
  const half = contactShadows([{ ...standing, at: [2, 3, floor + 0.5] }], floor)[0];
  expect(half?.size[0]).toBeCloseTo((full?.size[0] ?? 0) / 2);
  expect(half?.size[1]).toBeCloseTo((full?.size[1] ?? 0) / 2);
  // Still under the box's middle, and still on the floor.
  expect((half?.at[0] ?? 0) + (half?.size[0] ?? 0) / 2).toBeCloseTo(2.5);
  expect(half?.at[2]).toBeCloseTo(floor + 0.005);
  // Just short of the fade height it is tiny, so its first frame is all but invisible.
  const first = contactShadows([{ ...standing, at: [2, 3, floor + 0.99] }], floor)[0];
  expect(first?.size[0] ?? 0).toBeLessThan(0.02);
});
