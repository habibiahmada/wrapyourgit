import { describe, expect, test } from "bun:test";
import { VIDEO_FORMATS } from "@wyg/schema";
import { sampleRecap } from "@wyg/video";
import { buildRide } from "@wyg/video/ride";
import type { Timeline } from "@wyg/video/world";
import {
  type ControllerState,
  carryStop,
  frameAt,
  idleOffset,
  initialState,
  letterKey,
  request,
  restFrameAt,
  scrollLetter,
  settle,
} from "./controller";

const timeline: Timeline = {
  stopFrames: [0, 100, 250, 400],
  moveFrames: [0, 100, 150, 150],
  durationInFrames: 400,
};

function atStop(stop: number): ControllerState {
  return { stop, moving: null, queued: null };
}

test("forward from stop 0 moves to stop 1 over its move frames", () => {
  const r = request(initialState(), 1, timeline);
  expect(r.start).toBe(true);
  expect(r.state.moving).toEqual({
    from: 0,
    to: 1,
    startFrame: 0,
    endFrame: 100,
    direction: 1,
    phase: 0,
  });
});

test("backward plays the same frames in reverse", () => {
  const r = request(atStop(2), -1, timeline);
  expect(r.start).toBe(true);
  expect(r.state.moving).toEqual({
    from: 2,
    to: 1,
    startFrame: 250,
    endFrame: 100,
    direction: -1,
    phase: 0,
  });
  expect(frameAt(r.state, 0, 30)).toBe(250);
  expect(frameAt(r.state, 1000, 30)).toBe(220);
  const early = frameAt(r.state, 500, 30);
  expect(early).not.toBeNull();
  expect(frameAt(r.state, 1000, 30) as number).toBeLessThan(early as number);
});

test("nothing happens before the first stop or after the last", () => {
  const first = atStop(0);
  const last = atStop(3);
  expect(request(first, -1, timeline)).toEqual({ state: first, start: false });
  expect(request(last, 1, timeline)).toEqual({ state: last, start: false });
});

test("taps during a move are dropped: however many come, the train makes the one move", () => {
  const started = request(initialState(), 1, timeline).state;
  const a = request(started, 1, timeline);
  const b = request(a.state, -1, timeline);
  const c = request(b.state, -1, timeline);
  for (const r of [a, b, c]) expect(r.start).toBe(false);
  expect(c.state).toEqual(started);
  expect(settle(c.state)).toEqual({ state: atStop(1), next: null });
});

test("settle rests on the target", () => {
  const moving = request(initialState(), 1, timeline).state;
  expect(settle(moving)).toEqual({ state: atStop(1), next: null });
});

test("frameAt never passes the end frame", () => {
  const fwd = request(initialState(), 1, timeline).state;
  const back = request(atStop(2), -1, timeline).state;
  expect(frameAt(fwd, 1_000_000, 30)).toBe(100);
  expect(frameAt(back, 1_000_000, 30)).toBe(100);
});

test("frameAt returns whole frames", () => {
  const fwd = request(initialState(), 1, timeline).state;
  expect(frameAt(fwd, 100, 30)).toBe(3);
});

test("frameAt is null while the camera rests", () => {
  expect(frameAt(initialState(), 500, 30)).toBeNull();
});

test("a negative elapsed time never goes before the start frame", () => {
  const back = request(atStop(2), -1, timeline).state;
  expect(frameAt(back, -50, 30)).toBe(250);
});

test("settle on a resting state keeps the stop and returns no move", () => {
  expect(settle(atStop(2))).toEqual({ state: atStop(2), next: null });
});

/** The ride's shape: each stop holds one rest loop of 60 frames before the train leaves. */
const ride: Timeline & { holdFrames: number; restFrames: number } = {
  stopFrames: [0, 160, 310],
  moveFrames: [0, 100, 90],
  durationInFrames: 371,
  holdFrames: 60,
  restFrames: 60,
};

test("on the ride a move starts after the stop's hold and ends on the next stop's frame", () => {
  const r = request(initialState(), 1, ride);
  expect(r.state.moving).toMatchObject({ startFrame: 60, endFrame: 160 });
});

test("back on the ride plays the same move in reverse, ending where the hold ends", () => {
  const r = request(atStop(2), -1, ride);
  expect(r.state.moving).toMatchObject({ startFrame: 310, endFrame: 220 });
});

test("at rest the ride loops through the stop's rest frames", () => {
  expect(restFrameAt(atStop(1), 0, 30, ride)).toBe(160);
  expect(restFrameAt(atStop(1), 1000, 30, ride)).toBe(190);
  // Two seconds is one whole loop: back at the stop's frame.
  expect(restFrameAt(atStop(1), 2000, 30, ride)).toBe(160);
  expect(restFrameAt(atStop(1), 2500, 30, ride)).toBe(175);
});

test("a story without rest loops stays on the stop's frame", () => {
  expect(restFrameAt(atStop(2), 1234, 30, timeline)).toBe(250);
});

test("a move started part way through the rest loop carries that phase, and lets it go by arrival", () => {
  const r = request(atStop(1), 1, ride, 24).state;
  expect(r.moving?.phase).toBe(24);
  expect(idleOffset(r, 220)).toBe(24);
  expect(idleOffset(r, 310)).toBe(0);
  const half = idleOffset(r, 265);
  expect(half).toBeGreaterThan(0);
  expect(half).toBeLessThan(24);
  // The same backwards: the phase is let go by the frame the move ends on.
  const back = request(atStop(2), -1, ride, 24).state;
  expect(idleOffset(back, 310)).toBe(24);
  expect(idleOffset(back, 220)).toBe(0);
  expect(idleOffset(atStop(1), 160)).toBe(0);
});

describe("carryStop: the stop to rest on after a format change", () => {
  // The web reads the letter on one stop in every format, so its stops carry over as they are;
  // a video's letter has a stop per page, which gives lists that differ by format to test with.
  const ids = (format: keyof typeof VIDEO_FORMATS, mode: "interactive" | "video" = "video") =>
    buildRide(sampleRecap, VIDEO_FORMATS[format], mode, 30).stops.map((s) => s.id);
  const tall = ids("9x16");
  const wide = ids("16x9");

  test("the formats really differ in letter pages", () => {
    expect(wide.length).toBeGreaterThan(tall.length);
  });

  test("the web's stops are the same in every format, the letter one of them", () => {
    expect(ids("16x9", "interactive")).toEqual(ids("9x16", "interactive"));
    expect(ids("1x1", "interactive").filter((id) => id.startsWith("letter-"))).toEqual([
      "letter-1",
    ]);
  });

  test("closing stays closing both ways", () => {
    expect(wide[carryStop(tall, tall.indexOf("closing"), wide)]).toBe("closing");
    expect(tall[carryStop(wide, wide.indexOf("closing"), tall)]).toBe("closing");
  });

  test("a stop present in both keeps its id", () => {
    expect(tall[carryStop(wide, wide.indexOf("versus"), tall)]).toBe("versus");
    expect(tall[carryStop(wide, wide.indexOf("letter-2"), tall)]).toBe("letter-2");
  });

  test("a letter page past the new page count lands on the last page", () => {
    const pages = tall.filter((id) => id.startsWith("letter-")).length;
    const lastWide = wide.filter((id) => id.startsWith("letter-")).at(-1) ?? "";
    expect(lastWide).not.toBe(`letter-${pages}`);
    expect(tall[carryStop(wide, wide.indexOf(lastWide), tall)]).toBe(`letter-${pages}`);
  });

  test("an unknown stop clamps its index into the new list", () => {
    expect(carryStop(["a", "b", "c"], 2, ["x", "y"])).toBe(1);
    expect(carryStop(["a"], 0, ["x", "y"])).toBe(0);
  });
});

test("the letter scrolls by lines and stops at its top and its foot", () => {
  expect(scrollLetter(0, 2.5, 10)).toBe(2.5);
  expect(scrollLetter(4, -1, 10)).toBe(3);
  expect(scrollLetter(1, -5, 10)).toBe(0);
  expect(scrollLetter(9, 5, 10)).toBe(10);
  // A letter that fits its window does not move.
  expect(scrollLetter(0, 3, 0)).toBe(0);
});

test("keys scroll the letter: a line or two, a window, its ends; other keys are not the letter's", () => {
  const sheet = { window: 8, max: 20 };
  expect(letterKey("ArrowDown", 0, sheet)).toBe(2);
  expect(letterKey("ArrowUp", 5, sheet)).toBe(3);
  expect(letterKey("ArrowUp", 1, sheet)).toBe(0);
  // A window less a line, so the last line read stays in sight.
  expect(letterKey("PageDown", 0, sheet)).toBe(7);
  expect(letterKey("PageUp", 10, sheet)).toBe(3);
  expect(letterKey("End", 0, sheet)).toBe(20);
  expect(letterKey("Home", 12, sheet)).toBe(0);
  expect(letterKey("ArrowRight", 0, sheet)).toBeNull();
  expect(letterKey(" ", 0, sheet)).toBeNull();
});
