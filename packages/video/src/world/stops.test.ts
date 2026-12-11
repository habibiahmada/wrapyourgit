import { describe, expect, test } from "bun:test";
import type { RecapData } from "@wyg/schema";
import { busyRecap, emptyRecap, provisionalRecap } from "../fixtures/edge-recaps";
import { sampleRecap } from "../fixtures/sample-recap";
import { buildCity } from "./city";
import { buildStops, STOP_KINDS, stopShows } from "./stops";
import { withCalendar, withMeta } from "./test-fixtures";

const plotOf = (stops: ReturnType<typeof buildStops>, id: string) =>
  stops.find((s) => s.id === id)?.plot;

/** Plots in story order, one per place: later letter pages share page 1's plot (ruling R7). */
const plotsOf = (stops: ReturnType<typeof buildStops>) =>
  stops.flatMap((s) => (s.plot === null || (s.page ?? 1) > 1 ? [] : [s.plot]));

const peak = (share: number): RecapData["moments"]["commitPeak"] => ({
  status: "ok",
  estimated: true,
  value: { part: "night", share },
});
const withMoments = (data: RecapData, moments: Partial<RecapData["moments"]>): RecapData => ({
  ...data,
  moments: { ...data.moments, ...moments },
});

test("the sample's stops come in story order, letter pages expanded", () => {
  const ids = buildStops(sampleRecap, buildCity(sampleRecap), { letterPages: 2 }).map((s) => s.id);
  // No hours: the sample has no commit peak.
  expect(ids).toEqual([
    "hello",
    "first-day",
    "active-days",
    "streak",
    "busiest-month",
    "busiest-day",
    "weekday",
    "private",
    "languages",
    "top-repo",
    "starred",
    "stars",
    "reviews",
    "prs",
    "growth",
    "archetype",
    "letter-1",
    "letter-2",
    "closing",
  ]);
});

test("letter stops carry their 1-based page", () => {
  const stops = buildStops(sampleRecap, buildCity(sampleRecap), { letterPages: 2 });
  expect(stops.filter((s) => s.kind === "letter").map((s) => s.page)).toEqual([1, 2]);
});

test("hello opens on Jan 1, the first day keeps its own day, the closing the last day", () => {
  const data = withCalendar(sampleRecap, { "2026-05-10": 2, "2026-08-20": 9 });
  const city = buildCity(data);
  const stops = buildStops(data, city);
  expect(plotOf(stops, "hello")).toBe(0);
  expect(plotOf(stops, "first-day")).toBe(city.plots.findIndex((p) => p.date === "2026-05-10"));
  expect(plotOf(stops, "closing")).toBe(city.lastDataIndex);
});

test("plots never decrease along the story, whatever day was busiest", () => {
  for (const counts of <Record<string, number>[]>[
    { "2026-09-15": 9, "2026-02-03": 2 },
    { "2026-05-10": 2, "2026-08-20": 9 },
    { "2026-01-01": 9 },
  ]) {
    const data = withCalendar(sampleRecap, counts);
    const plots = plotsOf(buildStops(data, buildCity(data), { letterPages: 3 }));
    for (let i = 1; i < plots.length; i++) expect(plots[i]).toBeGreaterThan(plots[i - 1] as number);
  }
});

test("every stop has its own plot, except letter pages, which share one", () => {
  const stops = buildStops(sampleRecap, buildCity(sampleRecap), { letterPages: 3 });
  const letterPlots = stops.filter((s) => s.kind === "letter").map((s) => s.plot);
  expect(new Set(letterPlots).size).toBe(1);
  const others = stops.flatMap((s) => (s.kind === "letter" ? [] : [s.plot]));
  expect(others.every((p) => typeof p === "number")).toBe(true);
  expect(new Set([...others, letterPlots[0]]).size).toBe(others.length + 1);
});

test("a provisional year ending 2026-01-20 still fits every stop before the closing plot", () => {
  const data = withMeta(sampleRecap, { periodEnd: "2026-01-20", isFinal: false });
  const city = buildCity(data);
  const stops = buildStops(data, city, { letterPages: 2 });
  const plots = plotsOf(stops);
  expect(new Set(plots).size).toBe(plots.length);
  expect(plots.every((p) => p <= city.lastDataIndex)).toBe(true);
  expect(plotOf(stops, "closing")).toBe(city.lastDataIndex);
});

test("every recap opens with hello, ends at the closing, and shows only what it has", () => {
  for (const data of [sampleRecap, emptyRecap, busyRecap, provisionalRecap]) {
    const kinds = buildStops(data, buildCity(data), { letter: false }).map((s) => s.kind);
    expect(kinds[0]).toBe("hello");
    expect(kinds.at(-1)).toBe("closing");
    for (const kind of kinds) expect(stopShows(kind, data)).toBe(true);
  }
});

test("an empty year shows no moment that needs contributions", () => {
  const kinds = buildStops(emptyRecap, buildCity(emptyRecap), { letter: false }).map((s) => s.kind);
  // The fixture keeps the sample's private count and starred repositories, which are not
  // contributions on the calendar; those may still show.
  expect(kinds.filter((k) => !["private", "starred"].includes(k))).toEqual(["hello", "closing"]);
});

describe("stopShows", () => {
  test("hours need a clear peak, and never show on a public recap", () => {
    const full = withMoments(sampleRecap, { commitPeak: peak(0.6) });
    expect(stopShows("hours", full)).toBe(true);
    expect(stopShows("hours", withMoments(sampleRecap, { commitPeak: peak(0.39) }))).toBe(false);
    expect(stopShows("hours", withMeta(full, { scope: "public" }))).toBe(false);
  });

  test("private work never shows on a public recap", () => {
    expect(stopShows("private", sampleRecap)).toBe(true);
    expect(stopShows("private", withMeta(sampleRecap, { scope: "public" }))).toBe(false);
  });

  test("a streak of one day is no streak", () => {
    const one = {
      ...sampleRecap,
      contributions: {
        ...sampleRecap.contributions,
        longestStreak: { days: 1, start: "2026-01-02", end: "2026-01-02" },
      },
    };
    expect(stopShows("streak", one)).toBe(false);
  });

  test("zero or unavailable is skipped, never shown", () => {
    const none: RecapData = {
      ...sampleRecap,
      engineering: {
        ...sampleRecap.engineering,
        reviews: 0,
        prsMerged: { status: "ok", value: 0, estimated: false },
      },
      community: {
        ...sampleRecap.community,
        starsGained: { status: "unavailable", reason: "no" },
      },
      starred: { status: "ok", estimated: false, value: { count: 0, top: [], languages: [] } },
    };
    for (const kind of ["reviews", "prs", "stars", "starred"] as const) {
      expect(stopShows(kind, none)).toBe(false);
    }
    expect(
      stopShows(
        "growth",
        withMoments(sampleRecap, { growth: { status: "unavailable", reason: "no" } }),
      ),
    ).toBe(false);
  });

  test("hello and the closing always show", () => {
    expect(stopShows("hello", emptyRecap)).toBe(true);
    expect(stopShows("closing", emptyRecap)).toBe(true);
  });

  test("every kind is decided", () => {
    for (const kind of STOP_KINDS) expect(typeof stopShows(kind, sampleRecap)).toBe("boolean");
  });
});
