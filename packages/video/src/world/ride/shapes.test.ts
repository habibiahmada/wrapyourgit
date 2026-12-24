import { expect, test } from "bun:test";
import { type Prim, scenePrims } from "./prims";
import type { RideCamera, V3 } from "./project";
import { frustum, gable } from "./shapes";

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
