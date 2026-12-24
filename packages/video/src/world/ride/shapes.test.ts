import { expect, test } from "bun:test";
import { type Prim, scenePrims } from "./prims";
import type { RideCamera, V3 } from "./project";
import { frustum, gable, gem, tube } from "./shapes";

const tone = { top: "#f0f0f0", left: "#a0a0a0", right: "#101010" };
const cam: RideCamera = { pos: [-6, 5, 7], look: [0, 0, 0.5], fov: 40 };
const frame = { width: 400, height: 400 };
const clear = { color: "#000000", near: 100, far: 200 };
const polys = (prims: Prim[]) =>
  prims.filter((p): p is Extract<Prim, { kind: "poly" }> => p.kind === "poly");

/** The outward normal of a face from its first three corners. */
const normal = (face: V3[]): V3 => {
  const [a, b, c] = face as [V3, V3, V3];
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - b[0], c[1] - b[1], c[2] - b[2]];
  return [
    (u[1] ?? 0) * (v[2] ?? 0) - (u[2] ?? 0) * (v[1] ?? 0),
    (u[2] ?? 0) * (v[0] ?? 0) - (u[0] ?? 0) * (v[2] ?? 0),
    (u[0] ?? 0) * (v[1] ?? 0) - (u[1] ?? 0) * (v[0] ?? 0),
  ];
};

test("a post's faces turn outward: its sides away from its axis, its top up", () => {
  const post = frustum([2, 3, 0], { sides: 8, r: 1, top: 0.6, h: 2 }, tone);
  expect(post.faces).toHaveLength(9);
  for (const face of post.faces.slice(0, 8)) {
    const n = normal(face);
    const mx = face.reduce((sum, p) => sum + p[0], 0) / face.length;
    const my = face.reduce((sum, p) => sum + p[1], 0) / face.length;
    expect(n[0] * (mx - 2) + n[1] * (my - 3)).toBeGreaterThan(0);
  }
  expect(normal(post.faces[8] ?? [])[2]).toBeGreaterThan(0);
});

test("a cone closes to a point, and a roof's four faces turn outward", () => {
  const cone = frustum([0, 0, 0], { sides: 6, r: 1, top: 0, h: 2 }, tone);
  expect(cone.faces).toHaveLength(6);
  expect(cone.faces.every((face) => face.length === 3 && face[2]?.[2] === 2)).toBe(true);
  const roof = gable([0, 0, 1], { w: 4, d: 2, h: 1 }, tone);
  const [south, north, east, west] = roof.faces.map(normal);
  expect(south?.[1]).toBeLessThan(0);
  expect(north?.[1]).toBeGreaterThan(0);
  expect(east?.[0]).toBeGreaterThan(0);
  expect(west?.[0]).toBeLessThan(0);
});

test("only the faces toward the camera are drawn, the top in its tone and the sides by the light", () => {
  const post = frustum([0, 0, 0], { sides: 12, r: 1, h: 1.5 }, tone);
  const drawn = polys(scenePrims([post], cam, frame, clear));
  // From above and to one side: the top and about half the sides.
  expect(drawn.length).toBeGreaterThan(4);
  expect(drawn.length).toBeLessThan(post.faces.length);
  expect(drawn.filter((p) => p.fill === "#f0f0f0")).toHaveLength(1);
  // Lit and shaded sides are told apart.
  expect(new Set(drawn.map((p) => p.fill)).size).toBeGreaterThan(3);
  expect(scenePrims([post], cam, frame, clear).filter((p) => p.kind === "shadow")).toHaveLength(1);
});

test("a shape too small to tell its faces apart is drawn as one outline", () => {
  const far = frustum([-60, 50, 0], { sides: 12, r: 0.3, h: 0.6 }, tone);
  const drawn = polys(scenePrims([far], { ...cam, look: [-60, 50, 0] }, frame, clear));
  expect(drawn).toHaveLength(1);
});

test("a tube's sides turn away from its axis, and its ends close it, whichever way it points", () => {
  const from: V3 = [0, 0, 1];
  const to: V3 = [2, 1, 3];
  const t = tube(from, to, 0.3, 10, tone);
  expect(t.faces).toHaveLength(12);
  const axis: V3 = [2, 1, 2];
  for (const face of t.faces.slice(0, 10)) {
    const n = normal(face);
    const mid = [0, 1, 2].map((k) => face.reduce((s, p) => s + (p[k] ?? 0), 0) / face.length);
    // Away from the nearest point of the axis.
    const along =
      ((mid[0] ?? 0) - from[0]) * axis[0] +
      ((mid[1] ?? 0) - from[1]) * axis[1] +
      ((mid[2] ?? 0) - from[2]) * axis[2];
    const k = along / (axis[0] ** 2 + axis[1] ** 2 + axis[2] ** 2);
    const out = [0, 1, 2].map((i) => (mid[i] ?? 0) - ((from[i] ?? 0) + (axis[i] ?? 0) * k));
    expect(n[0] * (out[0] ?? 0) + n[1] * (out[1] ?? 0) + n[2] * (out[2] ?? 0)).toBeGreaterThan(0);
  }
  const [end, start] = t.faces.slice(10).map(normal);
  expect((end?.[0] ?? 0) * axis[0] + (end?.[2] ?? 0) * axis[2]).toBeGreaterThan(0);
  expect((start?.[0] ?? 0) * axis[0] + (start?.[2] ?? 0) * axis[2]).toBeLessThan(0);
});

test("a gem points up and down, every face turned outward", () => {
  const g = gem([1, 1, 2], 0.5, tone);
  expect(g.faces).toHaveLength(8);
  for (const face of g.faces) {
    const n = normal(face);
    const mid = [0, 1, 2].map((k) => face.reduce((s, p) => s + (p[k] ?? 0), 0) / face.length);
    expect(
      n[0] * ((mid[0] ?? 0) - 1) + n[1] * ((mid[1] ?? 0) - 1) + n[2] * ((mid[2] ?? 0) - 2),
    ).toBeGreaterThan(0);
  }
});
