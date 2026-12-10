import { describe, expect, test } from "bun:test";
import { intersects, TONES } from "../landing/iso";
import { VOXEL_ICONS, type VoxelIconId } from "./voxel";

const ids = Object.keys(VOXEL_ICONS) as VoxelIconId[];

describe("voxel icons", () => {
  test("the set has one icon per dashboard measure", () => {
    expect(ids.length).toBe(16);
  });

  for (const id of ids) {
    const boxes = VOXEL_ICONS[id];

    test(`${id}: is built from at least two boxes`, () => {
      expect(boxes.length).toBeGreaterThanOrEqual(2);
    });

    test(`${id}: no two boxes share volume`, () => {
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const [a, b] = [boxes[i], boxes[j]];
          if (a && b) expect(intersects(a, b)).toBe(false);
        }
    });

    test(`${id}: has one lit box to draw the eye`, () => {
      expect(boxes.some((box) => box.tone === TONES.lit)).toBe(true);
    });

    test(`${id}: draws no hairlines, which would swamp a 24 px icon`, () => {
      expect(boxes.every((box) => box.edge === false)).toBe(true);
    });
  }
});
