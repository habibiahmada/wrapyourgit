import { describe, expect, test } from "bun:test";
import { VIDEO_FORMATS, VIDEO_FPS } from "@wyg/schema";
import { sampleRecap } from "../../fixtures/sample-recap";
import { backdrop } from "./backdrop";
import { spotlight } from "./light";
import { buildRide, rideFrame } from "./model";
import { sceneLayers } from "./prims";

/**
 * The exact primitives of a spread of frames, as one hash. Work done to make a frame cheaper
 * (issue #141) must leave this unchanged: the same shapes, colours and order, so the same
 * picture. When a change is meant to alter the picture, update the hash in the same commit.
 *
 * Numbers are rounded to a hundredth before hashing: trigonometry can differ in the last bit
 * between machines (the C library under the runtime), and a full-precision hash then differs on
 * CI though nothing on screen does.
 */
const rounded = (_key: string, value: unknown) =>
  typeof value === "number" ? Math.round(value * 100) / 100 : value;

function framesHash(format: keyof typeof VIDEO_FORMATS): string {
  const size = VIDEO_FORMATS[format];
  const model = buildRide(sampleRecap, size, "video", VIDEO_FPS, {});
  const last = model.timeline.durationInFrames - 1;
  const frames = [0, ...model.timeline.stopFrames, last].concat(
    Array.from({ length: 30 }, (_, i) => Math.round((i * last) / 29)),
  );
  const hasher = new Bun.CryptoHasher("sha256");
  for (const f of frames) {
    const { cam, fog, ground, objects, spot } = rideFrame(
      model,
      sampleRecap,
      f,
      size,
      VIDEO_FPS,
      0,
    );
    // The layers RideStory paints, in its order.
    hasher.update(
      JSON.stringify(
        [
          backdrop(cam, size, model.city, f),
          ...sceneLayers(ground, objects, cam, size, fog),
          spotlight(size, spot),
        ],
        rounded,
      ),
    );
  }
  return hasher.digest("hex").slice(0, 16);
}

describe("the ride's frames", () => {
  test("draw the same primitives in portrait", () => {
    expect(framesHash("9x16")).toBe("b5232d5c94706c4b");
  });
  test("draw the same primitives in landscape", () => {
    expect(framesHash("16x9")).toBe("195de831d394b7e5");
  });
});
