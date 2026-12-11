import { expect, test } from "bun:test";
import { TONE } from "./palette";
import type { Ball } from "./prims";
import { crown } from "./soft";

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
