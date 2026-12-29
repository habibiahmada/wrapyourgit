import { expect, test } from "bun:test";
import { sampleRecap } from "../../fixtures/sample-recap";
import { buildCity } from "../city";
import { backdrop, landTone } from "./backdrop";
import { horizonY } from "./horizon";
import { CLIFF, GROUND, LAND, RIM, SKY } from "./palette";
import type { RideCamera } from "./project";

const f = { width: 1920, height: 1080 };
const level: RideCamera = { pos: [0, 0, 2], look: [10, 0, 2], fov: 50 };
const city = buildCity(sampleRecap);

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const ys = (pts: [number, number][]) => pts.map(([, y]) => y);
const xs = (pts: [number, number][]) => pts.map(([x]) => x);

test("the sky comes first and the ground starts at the horizon", () => {
  const prims = backdrop(level, f, city, 0);
  const sky = prims[0];
  if (sky?.kind !== "poly") throw new Error("the sky is a polygon");
  expect(sky.fill).toBe(SKY);
  const ground = prims.find((p) => p.kind === "poly" && p.fill === GROUND);
  if (ground?.kind !== "poly") throw new Error("the ground is a polygon");
  expect(Math.min(...ys(ground.pts))).toBeCloseTo(horizonY(level, f));
});

test("sky and ground reach far past the frame, so a rolled scene shows no edge", () => {
  for (const fill of [SKY, GROUND]) {
    const p = backdrop(level, f, city, 0).find((q) => q.kind === "poly" && q.fill === fill);
    if (p?.kind !== "poly") throw new Error("missing");
    expect(Math.min(...xs(p.pts))).toBeLessThan(-f.width);
    expect(Math.max(...xs(p.pts))).toBeGreaterThan(f.width * 2);
  }
});

test("nothing is outlined and nothing is see-through, but the sky is lit at dusk", () => {
  const prims = backdrop(level, f, city, 7);
  for (const p of prims) {
    if (p.kind === "poly") expect(p.stroke).toBeNull();
    if (p.kind === "circle") expect(p.opacity).toBe(1);
  }
  const dusk = prims.find((p) => p.kind === "poly" && p.wash);
  if (dusk?.kind !== "poly" || !dusk.wash) throw new Error("the dusk is a washed sky");
  // From overhead down to the horizon, ending warm at the horizon itself.
  expect(dusk.wash.to[1]).toBeCloseTo(horizonY(level, f));
  expect(dusk.wash.from[1]).toBeLessThan(dusk.wash.to[1]);
  const glow = prims.find((p) => p.kind === "glow");
  expect(glow?.kind === "glow" && glow.y).toBeCloseTo(horizonY(level, f));
});

test("the stars twinkle, and repeat every 60 frames", () => {
  expect(backdrop(level, f, city, 7)).not.toEqual(backdrop(level, f, city, 0));
  expect(backdrop(level, f, city, 67)).toEqual(backdrop(level, f, city, 7));
});

test("the skyline stands on the horizon", () => {
  const towers = backdrop(level, f, city, 0).filter(
    (p) => p.kind === "poly" && (p.fill === "#231d44" || p.fill === "#1d183a"),
  );
  expect(towers.length).toBeGreaterThan(10);
  for (const t of towers) {
    if (t.kind !== "poly") continue;
    expect(Math.min(...ys(t.pts))).toBeLessThan(horizonY(level, f));
    expect(Math.max(...ys(t.pts))).toBeGreaterThanOrEqual(horizonY(level, f));
  }
});

/** The island's plots: everything painted after its last side. */
function landTops(prims: ReturnType<typeof backdrop>) {
  const lastSide = prims.findLastIndex(
    (p) => p.kind === "poly" && (p.fill === CLIFF || p.fill === RIM),
  );
  return { lastSide, tops: prims.slice(lastSide + 1).filter((p) => p.kind === "poly") };
}

test("the land is an island of plots, with sides where it ends", () => {
  // From high over the rail's start, looking down: plots, and the island's edge.
  const high: RideCamera = { pos: [-60, -60, 70], look: [10, 0, 0], fov: 40 };
  const prims = backdrop(high, f, city, 0);
  const fills = (colour: string) => prims.filter((p) => p.kind === "poly" && p.fill === colour);
  expect(fills(CLIFF).length).toBeGreaterThan(0);
  // The sides are painted before the plots, so a far side is covered by the land before it.
  const { lastSide, tops } = landTops(prims);
  expect(lastSide).toBeGreaterThan(0);
  expect(tops.length).toBeGreaterThan(10);
});

test("on the ride the plots are a checker, so the ground reads as ground", () => {
  expect(landTone(0, 0, 2)).toBe(LAND[0]);
  expect(landTone(0, 1, 2)).toBe(LAND[1]);
});

test("from high above the checker is gone, and the land darkens toward its edge (#331)", () => {
  expect(landTone(0, 0, 60)).toBe(landTone(0, 1, 60));
  for (const height of [2, 60]) {
    expect(luminance(landTone(1, 0, height))).toBeLessThan(luminance(landTone(0, 0, height)) * 0.7);
    expect(luminance(landTone(0.5, 0, height))).toBeLessThan(luminance(landTone(0, 0, height)));
  }
});

test("a plot the edge crosses is graded from its inner to its outer corner, so the land has no steps (#331)", () => {
  const high: RideCamera = { pos: [-60, -60, 70], look: [10, 0, 0], fov: 40 };
  const { tops } = landTops(backdrop(high, f, city, 0));
  const graded = tops.filter((p) => p.kind === "poly" && p.wash);
  expect(graded.length).toBeGreaterThan(5);
  for (const p of graded) {
    if (p.kind !== "poly" || !p.wash) continue;
    const [first, last] = [p.wash.stops[0]?.[1] ?? "", p.wash.stops.at(-1)?.[1] ?? ""];
    expect(p.wash.blend).toBe("source-over");
    expect(luminance(last)).toBeLessThan(luminance(first));
  }
});

test("the island's rim is quiet, not a lit line round a game board (#331)", () => {
  expect(luminance(RIM)).toBeLessThan(luminance(LAND[1]) * 1.5);
});

test("a plot the camera rides low over is cut at the lens, not dropped", () => {
  // Low over the land, looking ahead: the plot under the camera still reaches the frame's foot.
  const low: RideCamera = { pos: [20, 0, 2.4], look: [30, 0, 1], fov: 56 };
  const { tops } = landTops(backdrop(low, f, city, 0));
  const lowest = Math.max(...tops.flatMap((p) => (p.kind === "poly" ? ys(p.pts) : [])));
  expect(lowest).toBeGreaterThanOrEqual(f.height);
});
