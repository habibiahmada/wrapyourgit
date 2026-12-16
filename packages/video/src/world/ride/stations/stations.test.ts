import { expect, test } from "bun:test";
import type { RecapData } from "@wyg/schema";
import { emptyRecap } from "../../../fixtures/edge-recaps";
import { sampleRecap } from "../../../fixtures/sample-recap";
import { formatCount } from "../../../theme";
import { buildCity } from "../../city";
import { closingModel } from "../../scenes/closing.model";
import { STOP_KINDS, type StopKind, stopShows } from "../../stops";
import { TONE } from "../palette";
import type { Box, Solid } from "../prims";
import { rideStops } from "../stops";
import { STATIONS } from "./index";
import { avatarSrc, stationContext } from "./kit";

function build(kind: StopKind, data: RecapData, progress = 1, frame = 10): Solid[] {
  const city = buildCity(data);
  const stop = rideStops(data, city).find((s) => s.kind === kind);
  const station = STATIONS[kind];
  if (!stop || !station) throw new Error(`no station for ${kind}`);
  return station(stationContext(data, city, stop, progress, frame, 0));
}
const boxes = (solids: Solid[], tag: string) =>
  solids.filter((s): s is Box => s.kind === "box" && s.tag === tag);
const printed = (solids: Solid[]) =>
  solids.flatMap((s) => (s.kind === "box" ? (s.texts ?? []).map((t) => t.text) : []));

/** Moments whose own scene is not built yet: they stand on a plain platform. */
const PLAIN = STOP_KINDS.filter((kind) => !["hello", "letter", "closing"].includes(kind));

test("every moment has a station", () => {
  expect(Object.keys(STATIONS).sort()).toEqual([...STOP_KINDS].sort());
});

test("a moment without its own scene yet is a plain platform with a shelter, and no words", () => {
  const data: RecapData = {
    ...sampleRecap,
    moments: {
      ...sampleRecap.moments,
      commitPeak: { status: "ok", estimated: true, value: { part: "night", share: 0.6 } },
    },
  };
  for (const kind of PLAIN) {
    const solids = build(kind, data);
    expect(boxes(solids, "plaza")).toHaveLength(1);
    expect(boxes(solids, "platform-canopy")).toHaveLength(1);
    expect(printed(solids)).toEqual([]);
  }
});

test("hello's board shows the user's avatar and the year; the login is the headline's", () => {
  const solids = build("hello", sampleRecap);
  const text = printed(solids);
  expect(text).toContain("2026");
  expect(text.join(" ")).not.toContain(sampleRecap.profile.login);
  const [board] = boxes(solids, "board");
  expect(board?.logo).toBe(avatarSrc(sampleRecap.profile.avatarUrl));
  // The avatar is large on the board, and stands above the year.
  expect(board?.logoSide ?? 0).toBeGreaterThan(1.4);
});

test("in a wide frame hello's board stands further back, clear of the headline's scrim", () => {
  const city = buildCity(sampleRecap);
  const stop = rideStops(sampleRecap, city).find((s) => s.kind === "hello");
  const station = STATIONS.hello;
  if (!stop || !station) throw new Error("no hello");
  const boardAt = (layout: "landscape" | "portrait") => {
    const [board] = boxes(
      station(stationContext(sampleRecap, city, stop, 1, 10, 0, layout)),
      "board",
    );
    if (!board) throw new Error("no board");
    return { x: board.at[0] + board.size[0] / 2, y: board.at[1] + board.size[1] / 2 };
  };
  const wide = boardAt("landscape");
  const tall = boardAt("portrait");
  expect(Math.hypot(wide.x - tall.x, wide.y - tall.y)).toBeGreaterThan(1);
});

test("a GitHub avatar is asked for at the size the board shows it; any other address is kept", () => {
  expect(avatarSrc("https://avatars.githubusercontent.com/u/10137?v=4")).toBe(
    "https://avatars.githubusercontent.com/u/10137?v=4&s=256",
  );
  expect(avatarSrc("https://example.com/me.png")).toBe("https://example.com/me.png");
  expect(avatarSrc("not a url")).toBe("not a url");
});

test("hello stands its board on a platform beside the rail, under a canopy, with a bench", () => {
  const solids = build("hello", sampleRecap);
  const [deck] = boxes(solids, "platform");
  if (!deck) throw new Error("no platform");
  const top = deck.at[2] + deck.size[2];
  expect(boxes(solids, "canopy").length).toBeGreaterThan(0);
  expect(boxes(solids, "bench").length).toBeGreaterThan(0);
  // The board's posts stand on the deck, not through it.
  for (const post of boxes(solids, "board-post")) expect(post.at[2]).toBeCloseTo(top, 5);
  // The canopy's roof is over the board, so it never hides the year or the login.
  const board = boxes(solids, "board")[0];
  const roof = Math.max(...boxes(solids, "canopy").map((b) => b.at[2] + b.size[2]));
  if (!board) throw new Error("no board");
  expect(roof).toBeGreaterThan(board.at[2] + board.size[2]);
});

test("a town lays no avenue of its own: the land's avenue runs through it", () => {
  const roads = boxes(build("busiest-day", sampleRecap), "scenery").filter(
    (b) => b.size[0] > 10 && Math.abs(b.size[1] - 1.5) < 0.01 && b.size[2] < 0.05,
  );
  expect(roads).toEqual([]);
});

test("closing is a party: the gate carries the date and the year, the podium the numbers", () => {
  const model = closingModel(sampleRecap);
  const all = build("closing", sampleRecap);
  const text = printed(boxes(all, "gate"));
  expect(text).toContain(model.date);
  expect(text).toContain(String(model.year));
  const podium = printed(boxes(all, "podium"));
  const { total, activeDays } = sampleRecap.contributions;
  expect(podium).toContain(formatCount(total));
  expect(podium).toContain(formatCount(activeDays));
  expect(podium).toContain("contributions");
  expect(podium).toContain("active days");
  if (sampleRecap.identity.archetype) expect(podium).toContain(model.lines[2] ?? "");
  expect(boxes(all, "trophy").length).toBeGreaterThan(0);
  // No old billboard across the rail.
  expect(boxes(all, "board")).toEqual([]);
});

test("closing's gate is a finish arch, a checkered line crosses the plaza, and the podium is white", () => {
  const all = build("closing", sampleRecap);
  const banner = boxes(all, "gate")[0] as Box;
  // Two green pillars, one past each end of the banner.
  const pillars = boxes(all, "arch-pillar");
  expect(pillars).toHaveLength(2);
  const mid = (b: Box) => b.at[0] + b.size[0] / 2;
  const ends = pillars.map(mid).sort((a, b) => a - b);
  expect(ends[0] ?? 0).toBeLessThan(banner.at[0]);
  expect(ends[1] ?? 0).toBeGreaterThan(banner.at[0] + banner.size[0]);
  // The banner's checkered edges, and the finish line's squares.
  const squares = (box: Box) => (box.decals ?? []).filter((d) => d.fill === "#f0f3f6").length;
  expect(squares(banner)).toBeGreaterThanOrEqual(16);
  const line = boxes(all, "finish-line");
  expect(line).toHaveLength(1);
  expect(squares(line[0] as Box)).toBeGreaterThanOrEqual(8);
  // White steps, with their words in dark ink so they read.
  for (const step of boxes(all, "podium")) {
    expect(step.tone.left).toBe("#e6e9ec");
    for (const text of step.texts ?? []) expect(text.fill).not.toBe("#ffffff");
  }
});

test("closing's twelve month bars stand as tall as each month's contributions", () => {
  const bars = boxes(build("closing", sampleRecap), "month");
  expect(bars).toHaveLength(12);
  const monthly = sampleRecap.contributions.monthly;
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 12; j++) {
      if ((monthly[i] ?? 0) > (monthly[j] ?? 0)) {
        expect(bars[i]?.size[2] ?? 0).toBeGreaterThan(bars[j]?.size[2] ?? 0);
      }
    }
  }
});

test("closing's party is lowered in as the train arrives, never put there at once", () => {
  const foot = (progress: number, tag: string) =>
    Math.min(...boxes(build("closing", sampleRecap, progress), tag).map((b) => b.at[2]));
  for (const tag of ["gate", "podium", "trophy"]) {
    expect(foot(0.5, tag)).toBeGreaterThan(foot(1, tag) + 1);
  }
});

test("closing's balloons float on strings, and the party has its carpet, gifts and lights", () => {
  const all = build("closing", sampleRecap);
  const strings = boxes(all, "balloon-string");
  const balloons = all.filter((s) => s.kind === "ball" && s.r >= 0.25);
  expect(strings.length).toBeGreaterThanOrEqual(10);
  expect(balloons).toHaveLength(strings.length);
  // Every balloon is just above the top of a string.
  for (const balloon of balloons) {
    if (balloon.kind !== "ball") continue;
    const tied = strings.some((t) => {
      const top = t.at[2] + t.size[2];
      return Math.abs(balloon.c[2] - balloon.r - top) < 0.15;
    });
    expect(tied).toBe(true);
  }
  expect(boxes(all, "carpet").length).toBeGreaterThan(0);
  expect(boxes(all, "gift").length).toBeGreaterThanOrEqual(3);
  expect(boxes(all, "spotlight").length).toBeGreaterThanOrEqual(2);
});

test("closing without an archetype still has a full podium", () => {
  const text = printed(boxes(build("closing", emptyRecap), "podium"));
  expect(text).toContain("0");
  expect(text.length).toBeGreaterThanOrEqual(5);
});

test("a station at rest is the same 60 frames later, and still moving in between", () => {
  for (const kind of ["hello", "streak", "top-repo", "closing"] as const) {
    expect(build(kind, sampleRecap, 1, 10)).toEqual(build(kind, sampleRecap, 1, 70));
  }
  expect(build("closing", sampleRecap, 1, 10)).not.toEqual(build("closing", sampleRecap, 1, 25));
});

test("plaza lamps glow, and only lamp-coloured boxes do", () => {
  for (const kind of STOP_KINDS.filter((k) => stopShows(k, sampleRecap))) {
    const solids = build(kind, sampleRecap);
    for (const s of solids) {
      if (s.kind === "box" && s.glow) expect(s.tone).toBe(TONE.lamp);
    }
  }
  const lamps = build("stars", sampleRecap).filter(
    (s): s is Box => s.kind === "box" && s.tag === "bollard" && s.tone === TONE.lamp,
  );
  expect(lamps.length).toBeGreaterThan(0);
  for (const lamp of lamps) expect(lamp.glow).toBe(true);
});

test("a station's hero casts contact shadows on its plaza", () => {
  expect(boxes(build("stars", sampleRecap), "shadow").length).toBeGreaterThan(0);
});
