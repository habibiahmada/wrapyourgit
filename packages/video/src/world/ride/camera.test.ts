import { expect, test } from "bun:test";
import { VIDEO_FORMATS } from "@wyg/schema";
import { sampleRecap } from "../../fixtures/sample-recap";
import { buildCity } from "../city";
import { restCamera, rideCamera, SHOTS } from "./camera";
import { projectPoint } from "./project";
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
  const rest = restCamera(stops[i] as RideStop, stops, landscape);
  const cam = rideCamera(t.stopFrames[i] ?? 0, stops, t, landscape).cam;
  for (const k of [0, 1, 2] as const) {
    expect(cam.pos[k]).toBeCloseTo(rest.pos[k]);
    expect(cam.look[k]).toBeCloseTo(rest.look[k]);
  }
  expect(cam.fov).toBeCloseTo(rest.fov);
});

test("the camera sits across the rail from the plaza", () => {
  for (const stop of stops.filter((s) => s.plaza)) {
    const cam = restCamera(stop, stops, landscape);
    const rail = at(stop.s);
    const h = heading(stop.s);
    const lateral = (cam.pos[0] - rail[0]) * Math.sin(h) - (cam.pos[1] - rail[1]) * Math.cos(h);
    expect(Math.sign(lateral)).toBe(-stop.side);
  }
});

test("hello rests in front of the engine, not behind it", () => {
  const cam = restCamera(stops[0] as RideStop, stops, landscape);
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
  const i = stopOf("projects");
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
    if (!before || stop.kind === "city" || before.kind === "city" || stop.kind === "hello") return;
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

test("the city shot holds the whole rail in every format", () => {
  const i = stopOf("city");
  const end = (stops.at(-1)?.s ?? 0) + 4;
  for (const format of Object.values(VIDEO_FORMATS)) {
    const cam = restCamera(stops[i] as RideStop, stops, format);
    for (const p of [at(FIRST_PLATFORM), at(end)]) {
      const s = projectPoint(p, cam, format);
      expect(s).not.toBeNull();
      expect(s?.[0] ?? -1).toBeGreaterThan(0);
      expect(s?.[0] ?? 1e9).toBeLessThan(format.width);
      expect(s?.[1] ?? -1).toBeGreaterThan(0);
      expect(s?.[1] ?? 1e9).toBeLessThan(format.height);
    }
  }
});

test("a tall frame looks down on the overview more steeply, so the year fills its height (#331)", () => {
  const i = stopOf("city");
  const end = (stops.at(-1)?.s ?? 0) + 4;
  const pitch = (format: { width: number; height: number }) => {
    const cam = restCamera(stops[i] as RideStop, stops, format);
    const run = Math.hypot(cam.pos[0] - cam.look[0], cam.pos[1] - cam.look[1]);
    return Math.atan2(cam.pos[2] - cam.look[2], run);
  };
  expect(pitch(VIDEO_FORMATS["9x16"])).toBeGreaterThan(pitch(VIDEO_FORMATS["16x9"]) + 0.12);
  const tall = VIDEO_FORMATS["9x16"];
  const cam = restCamera(stops[i] as RideStop, stops, tall);
  const ys: number[] = [];
  for (let s = 0; s <= end; s += 4) {
    for (const side of [11, -11]) {
      const p = projectPoint(at(s, side), cam, tall);
      if (p) ys.push(p[1]);
    }
  }
  expect((Math.max(...ys) - Math.min(...ys)) / tall.height).toBeGreaterThan(0.45);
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
  for (const kind of ["hello", "busiest", "languages"] as const) {
    const stop = stops[stopOf(kind)] as RideStop;
    for (const [format, narrow] of pairs) {
      const wide = restCamera(stop, stops, format);
      const cam = restCamera(stop, stops, narrow);
      expect(across(cam.fov, narrow)).toBeCloseTo(across(wide.fov, format), 6);
    }
  }
});
