import { expect, test } from "bun:test";
import { lightFor, spotlight } from "./light";
import type { RideCamera } from "./project";

const cam: RideCamera = { pos: [0, 0, 5], look: [10, 0, 0], fov: 40 };

test("shadows fall toward the viewer and to the screen's right", () => {
  const { run } = lightFor(cam);
  // Looking along +x, the viewer is toward -x and the screen's right is -y.
  expect(run[0]).toBeLessThan(0);
  expect(run[1]).toBeLessThan(0);
});

test("the light turns with the camera", () => {
  const turned = lightFor({ ...cam, look: [0, 10, 0] }).run;
  // Looking along +y, the viewer is toward -y and the screen's right is +x.
  expect(turned[1]).toBeLessThan(0);
  expect(turned[0]).toBeGreaterThan(0);
});

const alphaAt = (stop: [number, string] | undefined) =>
  Number(/,([\d.]+)\)$/.exec(stop?.[1] ?? "")?.[1] ?? Number.NaN);

test("the spotlight grows as the train comes to rest, from a light vignette on the move", () => {
  const frame = { width: 1080, height: 1920 };
  const edge = (rest: number) => {
    const [vignette] = spotlight(frame, rest);
    if (vignette?.kind !== "glow") throw new Error("a glow");
    return alphaAt(vignette.stops.at(-1));
  };
  expect(edge(0)).toBeGreaterThan(0);
  expect(edge(1)).toBeGreaterThan(edge(0.5));
  expect(edge(0.5)).toBeGreaterThan(edge(0));
  const [, pool] = spotlight(frame, 0);
  if (pool?.kind !== "glow") throw new Error("a glow");
  expect(alphaAt(pool.stops[0])).toBe(0);
});
