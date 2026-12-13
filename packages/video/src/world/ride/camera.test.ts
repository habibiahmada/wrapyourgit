import { expect, test } from "bun:test";
import { VIDEO_FORMATS } from "@wyg/schema";
import { sampleRecap } from "../../fixtures/sample-recap";
import { buildCity } from "../city";
import { restCamera, rideCamera, SHOTS, stationShot } from "./camera";
import { type RideStop, rideStops } from "./stops";
import { buildRideTimeline, trainAt } from "./timeline";
import { at, FIRST_PLATFORM, heading } from "./track";

const stops = rideStops(sampleRecap, buildCity(sampleRecap));
const t = buildRideTimeline(stops, "video", 30);
const landscape = { width: 1920, height: 1080 };
const stopOf = (kind: string) => stops.findIndex((s) => s.kind === kind);

test("the shots are the ones the spec names", () => {
  expect(SHOTS.RIDE).toMatchObject({ radius: 4.6, height: 2.4, fov: 56, look: "ahead" });
  expect(SHOTS.ISO).toMatchObject({ radius: 19.5, height: 11.3, look: "hero" });
  expect(SHOTS.RIDE.theta).toBeCloseTo(Math.PI);
  // Ahead of the train and to the side, looking back at it.
  expect(SHOTS.ISO.theta).toBeCloseTo(Math.PI * 0.25);
});

test("the camera does not move during a hold", () => {
  const f = t.stopFrames[stopOf("languages")] ?? 0;
  expect(rideCamera(f + 1, stops, t, landscape)).toEqual(rideCamera(f + 45, stops, t, landscape));
  expect(rideCamera(f, stops, t, landscape).roll).toBe(0);
  expect(rideCamera(f, stops, t, landscape).riding).toBe(false);
});

test("a station's rest frame is the rest camera", () => {
  const i = stopOf("languages");
  const rest = restCamera(stops[i] as RideStop, landscape);
  const cam = rideCamera(t.stopFrames[i] ?? 0, stops, t, landscape).cam;
  for (const k of [0, 1, 2] as const) {
    expect(cam.pos[k]).toBeCloseTo(rest.pos[k]);
    expect(cam.look[k]).toBeCloseTo(rest.look[k]);
  }
  expect(cam.fov).toBeCloseTo(rest.fov);
});

test("the camera sits across the rail from the plaza", () => {
  for (const stop of stops.filter((s) => s.plaza)) {
    const cam = restCamera(stop, landscape);
    const rail = at(stop.s);
    const h = heading(stop.s);
    const lateral = (cam.pos[0] - rail[0]) * Math.sin(h) - (cam.pos[1] - rail[1]) * Math.cos(h);
    expect(Math.sign(lateral)).toBe(-stop.side);
  }
});

test("hello rests in front of the engine, not behind it", () => {
  const cam = restCamera(stops[0] as RideStop, landscape);
  const rail = at(FIRST_PLATFORM);
  const h = heading(FIRST_PLATFORM);
  const ahead = (cam.pos[0] - rail[0]) * Math.cos(h) + (cam.pos[1] - rail[1]) * Math.sin(h);
  expect(ahead).toBeGreaterThan(0);
});

test("the camera never jumps", () => {
  let prev = rideCamera(0, stops, t, landscape).cam;
  for (let f = 1; f < t.durationInFrames; f++) {
    const cam = rideCamera(f, stops, t, landscape).cam;
    const moved = Math.hypot(
      cam.pos[0] - prev.pos[0],
      cam.pos[1] - prev.pos[1],
      cam.pos[2] - prev.pos[2],
    );
    const looked = Math.hypot(
      cam.look[0] - prev.look[0],
      cam.look[1] - prev.look[1],
      cam.look[2] - prev.look[2],
    );
    // Far above the rail a step of several units is a small turn of the picture: what counts is
    // the step against how far the camera stands from what it looks at.
    const reach = Math.hypot(
      cam.pos[0] - cam.look[0],
      cam.pos[1] - cam.look[1],
      cam.pos[2] - cam.look[2],
    );
    const steady = moved < 4 || moved / reach < 0.15;
    expect({ f, moved: steady, looked: looked < 2.5 }).toEqual({ f, moved: true, looked: true });
    prev = cam;
  }
});

test("in the middle of a move the camera is ahead of the train, looking back at it, and does not sway", () => {
  const i = stopOf("top-repo");
  const mid = (t.stopFrames[i] ?? 0) - Math.round((t.moveFrames[i] ?? 0) * 0.5);
  const { cam, roll, speed } = rideCamera(mid, stops, t, landscape);
  const s = trainAt(mid, stops, t);
  const train = at(s);
  const h = heading(s);
  const ahead = (cam.pos[0] - train[0]) * Math.cos(h) + (cam.pos[1] - train[1]) * Math.sin(h);
  expect(ahead).toBeGreaterThan(0);
  expect(speed).toBeGreaterThan(0);
  expect(roll).toBe(0);
});

test("on a move between two stations the camera turns one way round the train, and no more than a quarter turn", () => {
  const bearing = (f: number) => {
    const cam = rideCamera(f, stops, t, landscape).cam;
    const train = at(trainAt(f, stops, t));
    return Math.atan2(cam.pos[1] - train[1], cam.pos[0] - train[0]);
  };
  const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  stops.forEach((stop, i) => {
    const before = stops[i - 1];
    if (!before || stop.kind === "hello") return;
    if (before.kind === "hello") return;
    const arrive = t.stopFrames[i] ?? 0;
    const start = arrive - (t.moveFrames[i] ?? 0);
    let total = 0;
    let left = 0;
    let right = 0;
    for (let f = start; f < arrive; f++) {
      // The rail bends, so the bearing is taken against the rail's own heading.
      const step = turn(
        bearing(f) - heading(trainAt(f, stops, t)),
        bearing(f + 1) - heading(trainAt(f + 1, stops, t)),
      );
      total += step;
      if (step > 1e-4) left++;
      if (step < -1e-4) right++;
    }
    expect({ kind: stop.kind, oneWay: left === 0 || right === 0 }).toEqual({
      kind: stop.kind,
      oneWay: true,
    });
    expect(Math.abs(total)).toBeLessThan(Math.PI / 2 + 0.2);
  });
});

test("the same frame gives the same camera", () => {
  expect(rideCamera(333, stops, t, landscape)).toEqual(rideCamera(333, stops, t, landscape));
});

test("a frame narrower than its format sees as wide as the format does, and the formats are unchanged", () => {
  const across = (fov: number, frame: { width: number; height: number }) =>
    Math.tan((fov * Math.PI) / 360) * (frame.width / frame.height);
  const pairs = [
    [VIDEO_FORMATS["9x16"], { width: 1080, height: 2336 }],
    [VIDEO_FORMATS["16x9"], { width: 1728, height: 1080 }],
  ] as const;
  for (const kind of ["hello", "busiest-day", "languages"] as const) {
    const stop = stops[stopOf(kind)] as RideStop;
    for (const [format, narrow] of pairs) {
      const wide = restCamera(stop, format);
      const cam = restCamera(stop, narrow);
      expect(across(cam.fov, narrow)).toBeCloseTo(across(wide.fov, format), 6);
    }
  }
});

test("the ride opens with one glide down from over the town to the hello shot", () => {
  const hello = stops[0] as RideStop;
  const arrive = t.stopFrames[0] ?? 0;
  expect(arrive).toBeGreaterThan(0);
  const rail = at(hello.s);
  const h = heading(hello.s);
  // The camera's angle round the train, seen from above.
  const angle = (pos: readonly number[]) =>
    Math.atan2((pos[1] ?? 0) - rail[1], (pos[0] ?? 0) - rail[0]) - h;
  const rest = restCamera(hello, landscape);
  const first = rideCamera(0, stops, t, landscape).cam;
  expect(first.pos[2]).toBeGreaterThan(rest.pos[2] + 10);
  let prev = first.pos[2];
  for (let f = 1; f <= arrive; f++) {
    const cam = rideCamera(f, stops, t, landscape).cam;
    // Only ever down, and from the same side: no swing round the train.
    expect(cam.pos[2]).toBeLessThanOrEqual(prev + 1e-9);
    expect(Math.abs(angle(cam.pos) - angle(rest.pos))).toBeLessThan(0.05);
    prev = cam.pos[2];
  }
  const landed = rideCamera(arrive, stops, t, landscape).cam;
  for (const k of [0, 1, 2] as const) {
    expect(landed.pos[k]).toBeCloseTo(rest.pos[k]);
    expect(landed.look[k]).toBeCloseTo(rest.look[k]);
  }
  expect(landed.fov).toBeCloseTo(rest.fov);
});

test("the first days' stops each rest on a camera of their own, not the one angle of every other stop", () => {
  const shots = (["first-day", "active-days", "streak"] as const).map((kind) => {
    const stop = stops[stopOf(kind)];
    if (!stop) throw new Error(`no ${kind}`);
    return stationShot(stop);
  });
  const key = (s: { theta: number; height: number; radius: number }) =>
    `${s.theta.toFixed(2)}|${s.height.toFixed(1)}|${s.radius.toFixed(1)}`;
  expect(new Set([...shots, SHOTS.ISO].map(key)).size).toBe(4);
  // All on the side away from the plaza, as the iso shot is.
  for (const s of shots) {
    expect(s.theta).toBeGreaterThan(0);
    expect(s.theta).toBeLessThan(Math.PI);
  }
});
