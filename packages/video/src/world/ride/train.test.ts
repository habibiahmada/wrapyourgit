import { expect, test } from "bun:test";
import type { Box, Solid } from "./prims";
import { at, heading } from "./track";
import { SKIRT_FILL, smoke, TYRE, train } from "./train";

const tagged = (solids: Solid[], tag: string) =>
  solids.filter((s): s is Box => s.kind === "box" && s.tag === tag);

test("the train has an engine and two wagons", () => {
  const parts = train(40);
  expect(tagged(parts, "engine").length).toBeGreaterThan(0);
  expect(tagged(parts, "wagon")).toHaveLength(2);
  // Wheels are painted on the bodies, never boxes of their own.
  expect(tagged(parts, "wheel")).toHaveLength(0);
});

test("the engine's nose is where the train is", () => {
  const [x, y] = at(40);
  for (const p of tagged(train(40), "engine")) expect(p.pivot).toEqual([x, y]);
});

test("each wagon follows its own piece of rail", () => {
  // At s = 20 the rail is bending, so a wagon a few units back points a slightly different way.
  const wagons = tagged(train(20), "wagon");
  const engine = tagged(train(20), "engine")[0];
  expect(wagons[0]?.yaw).toBeCloseTo(heading(20 - 2.8));
  expect(wagons[1]?.yaw).toBeCloseTo(heading(20 - 4.3));
  expect(wagons[0]?.yaw).not.toBeCloseTo(engine?.yaw ?? 0, 3);
});

test("every wheel is the same size, painted on both sides of its body: three axles on the engine, two on a wagon", () => {
  const parts = train(40);
  const wheels = (box: Box | undefined) => {
    if (!box) throw new Error("no body");
    // A wheel is its tyre, its rim and its hub: the tyre is the widest round decal.
    const tyres = (box.decals ?? []).filter((d) => d.round && d.fill === TYRE);
    const widths = tyres.map((d) => (d.rect[2] - d.rect[0]) * box.size[0]);
    const tall = tyres.map((d) => (d.rect[3] - d.rect[1]) * box.size[2]);
    expect(tyres.every((d) => d.on === "sides")).toBe(true);
    return { count: tyres.length / 2, size: Math.max(...widths), height: Math.max(...tall) };
  };
  const engine = wheels(tagged(parts, "frame")[0]);
  const wagons = tagged(parts, "wagon").map(wheels);
  expect(engine.count).toBe(3);
  for (const wagon of wagons) {
    expect(wagon.count).toBe(2);
    expect(wagon.size).toBeCloseTo(engine.size);
    expect(wagon.height).toBeCloseTo(engine.height);
  }
  // Round on screen: as wide as it is tall.
  expect(engine.size).toBeCloseTo(engine.height);
});

test("nothing stands behind Cell's seat, and the tail lamps are on the frame's back end", () => {
  // A low block behind the seat read as nothing at all, even made flush and plain (issues #232,
  // #236): the deck behind Cell is bare, and the frame carries the tail lamps.
  const parts = train(40);
  const frame = tagged(parts, "frame")[0];
  if (!frame) throw new Error("no frame");
  expect(tagged(parts, "bunker")).toHaveLength(0);
  // Boxes are laid out along the train before it is turned to the rail, so x runs from the nose.
  // Cell is 0.6 long and sits 0.35 back from the nose: its back is 0.65 from the nose.
  const nose = frame.pivot?.[0] ?? 0;
  const deck = frame.at[2] + frame.size[2];
  const behindSeat = tagged(parts, "engine").filter(
    (p) => p.at[0] + p.size[0] <= nose - 0.65 && p.at[2] >= deck - 0.01,
  );
  expect(behindSeat).toHaveLength(0);
  const lamps = (frame.decals ?? []).filter((d) => d.on === "back" && d.fill === "#ffd866");
  expect(lamps).toHaveLength(2);
});

test("the engine's front is a dark smokebox with the chimney on it, behind a red buffer beam", () => {
  const parts = train(40);
  const [box] = tagged(parts, "smokebox");
  const [beam] = tagged(parts, "buffer");
  const [chimney] = tagged(parts, "chimney");
  if (!box || !beam || !chimney) throw new Error("missing part");
  const mid = (p: { at: number[]; size: number[] }) => (p.at[0] ?? 0) + (p.size[0] ?? 0) / 2;
  // The chimney stands on the smokebox, and the beam is the frontmost part.
  expect(mid(chimney)).toBeGreaterThan(box.at[0] ?? 0);
  expect(mid(chimney)).toBeLessThan((box.at[0] ?? 0) + (box.size[0] ?? 0));
  expect(mid(beam)).toBeGreaterThan(mid(box));
  expect(beam.tone.top).toMatch(/^#[c-f]/i);
  expect(tagged(parts, "dome")).toHaveLength(1);
});

test("a wheel's tyre stands out from the skirt it is painted on", () => {
  // In INK on the near-black skirt the tyre vanished, and what was left of a wheel was no bigger
  // than the sleeper ends under the train, which then read as square wheels (issue #143).
  const luminance = (hex: string) => {
    const c = (i: number) => {
      const v = Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * c(0) + 0.7152 * c(1) + 0.0722 * c(2);
  };
  const [hi, lo] = [luminance(TYRE), luminance(SKIRT_FILL)].sort((a, b) => b - a);
  expect(((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05)).toBeGreaterThanOrEqual(3);
});

test("smoke repeats every five frames while the train rests", () => {
  expect(smoke(100, 30, 0)).toEqual(smoke(105, 30, 0));
  expect(smoke(100, 30, 0).length).toBeGreaterThan(3);
});

test("smoke streams back along the rail while the train moves, and stands over the chimney at rest", () => {
  const xs = (speed: number) => smoke(100, 30, speed).map((s) => (s.kind === "ball" ? s.c[0] : 0));
  expect(new Set(xs(0).map((x) => x.toFixed(6))).size).toBe(1);
  expect(Math.min(...xs(0.4))).toBeLessThan(Math.min(...xs(0)) - 1);
});

test("smoke rises and fades", () => {
  const puffs = smoke(100, 30, 0).filter((s) => s.kind === "ball");
  const sorted = [...puffs].sort((a, b) =>
    a.kind === "ball" && b.kind === "ball" ? a.c[2] - b.c[2] : 0,
  );
  const low = sorted[0];
  const high = sorted.at(-1);
  if (low?.kind !== "ball" || high?.kind !== "ball") throw new Error("no puffs");
  expect(high.opacity ?? 1).toBeLessThan(low.opacity ?? 1);
});

test("the headlamp is a glowing lamp on the smokebox, as bright as the train's lamps are lit", () => {
  for (const lit of [0, 0.4, 1]) {
    const lamps = tagged(train(40, lit), "headlamp");
    expect(lamps).toHaveLength(1);
    expect(lamps[0]).toMatchObject({ glow: true, lit: true, glowStrength: lit });
  }
  // Lit unless told otherwise.
  expect(tagged(train(40), "headlamp")[0]?.glowStrength).toBe(1);
});
