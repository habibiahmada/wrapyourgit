import { describe, expect, test } from "bun:test";
import type { RecapData } from "@wyg/schema";
import { sampleRecap } from "@wyg/video/sample";
import {
  areaPath,
  change,
  donutSlices,
  journeyLine,
  lastMonthPartial,
  lastYear,
  monthsCovered,
  niceMax,
  sameSpanText,
  trendPoints,
} from "./figures";

const withMeta = (meta: Partial<RecapData["meta"]>): RecapData => ({
  ...sampleRecap,
  meta: { ...sampleRecap.meta, ...meta },
});
const noLastYear: RecapData = {
  ...sampleRecap,
  previousYear: { status: "unavailable", reason: "test" },
};
const empty: RecapData = {
  ...noLastYear,
  contributions: {
    ...sampleRecap.contributions,
    total: 0,
    monthly: new Array(12).fill(0),
    longestStreak: { days: 0, start: null, end: null },
  },
};

describe("change", () => {
  test("rounds the share of last year's value", () => {
    expect(change(6687, 5421)).toEqual({ pct: 23, dir: "up" });
    expect(change(80, 100)).toEqual({ pct: 20, dir: "down" });
    expect(change(9, 9)).toEqual({ pct: 0, dir: "same" });
  });

  test("a change that rounds to 0% reads as the same, never as an arrow on 0%", () => {
    expect(change(1001, 1000)).toEqual({ pct: 0, dir: "same" });
  });

  test("says nothing when there is no base to compare with", () => {
    expect(change(5, 0)).toBeNull();
    expect(change(3, undefined)).toBeNull();
  });
});

describe("lastYear and sameSpanText", () => {
  test("give the same span of last year when GitHub answered", () => {
    expect(lastYear(sampleRecap)?.contributions).toBe(1031);
    expect(sameSpanText(sampleRecap)).toBe("the same span of 2025, Jan 1 to Dec 31");
  });

  test("give nothing when last year is unavailable", () => {
    expect(lastYear(noLastYear)).toBeNull();
    expect(sameSpanText(noLastYear)).toBeNull();
  });
});

describe("monthsCovered", () => {
  test("is the whole year once the recap is final", () => {
    expect(monthsCovered(sampleRecap)).toBe(12);
  });

  test("stops at the month of periodEnd while the year runs", () => {
    expect(monthsCovered(withMeta({ isFinal: false, periodEnd: "2026-06-14" }))).toBe(6);
  });
});

describe("lastMonthPartial", () => {
  test("is true while the recap stops inside its last month", () => {
    expect(lastMonthPartial(withMeta({ isFinal: false, periodEnd: "2026-12-10" }))).toBe(true);
    expect(lastMonthPartial(withMeta({ isFinal: false, periodEnd: "2026-01-20" }))).toBe(true);
  });

  test("is false once the last month is complete, or the year is final", () => {
    expect(lastMonthPartial(withMeta({ isFinal: false, periodEnd: "2026-06-30" }))).toBe(false);
    expect(lastMonthPartial(withMeta({ isFinal: false, periodEnd: "2026-02-28" }))).toBe(false);
    expect(lastMonthPartial(sampleRecap)).toBe(false);
  });
});

describe("donutSlices", () => {
  test("adds the remainder as Other", () => {
    const slices = donutSlices([
      { name: "TypeScript", color: "#3178c6", share: 0.78 },
      { name: "HTML", color: "#e34c26", share: 0.083 },
      { name: "PHP", color: null, share: 0.051 },
    ]);
    expect(slices.map((s) => s.name)).toEqual(["TypeScript", "HTML", "PHP", "Other"]);
    expect(slices[3]?.share).toBeCloseTo(0.086, 3);
    expect(slices[2]?.color).toBe("var(--color-ramp-3)");
    expect(slices[3]?.color).toBe("var(--color-muted)");
  });

  test("leaves Other out when the languages already cover everything", () => {
    const slices = donutSlices([
      { name: "Go", color: "#00ADD8", share: 0.6 },
      { name: "Rust", color: "#dea584", share: 0.4 },
    ]);
    expect(slices.map((s) => s.name)).toEqual(["Go", "Rust"]);
  });

  test("folds languages past the fourth into Other", () => {
    const top = ["A", "B", "C", "D", "E"].map((name) => ({ name, color: null, share: 0.2 }));
    const slices = donutSlices(top);
    expect(slices.length).toBe(5);
    expect(slices[4]?.share).toBeCloseTo(0.2, 6);
  });

  test("is empty with no languages", () => {
    expect(donutSlices([])).toEqual([]);
  });
});

describe("niceMax", () => {
  test("rounds up to 1, 2 or 5 times a power of ten", () => {
    expect(niceMax(738)).toBe(1000);
    expect(niceMax(214)).toBe(500);
    expect(niceMax(120)).toBe(200);
    expect(niceMax(0)).toBe(10);
  });
});

describe("trendPoints and areaPath", () => {
  test("draw only the months covered, peak highest", () => {
    const points = trendPoints(sampleRecap.contributions.monthly, 6, 600, 200);
    expect(points.length).toBe(6);
    expect(points[0]?.x).toBe(0);
    expect(points[5]?.x).toBe(600);
    const peak = points.reduce((a, b) => (b.y < a.y ? b : a));
    expect(peak.month).toBe(6);
    expect(peak.count).toBe(214);
  });

  test("a year of zeros sits on the floor with no NaN", () => {
    const points = trendPoints(new Array(12).fill(0), 12, 600, 200);
    expect(points.every((p) => p.y === 200 && Number.isFinite(p.x))).toBe(true);
    const { line, area } = areaPath(points, 200);
    expect(line).not.toContain("NaN");
    expect(area.endsWith("Z")).toBe(true);
  });

  test("a single month stands in the middle", () => {
    const points = trendPoints([5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 1, 600, 200);
    expect(points[0]?.x).toBe(300);
  });
});

describe("journeyLine", () => {
  test("tells the year against last year, with the streak", () => {
    expect(journeyLine(sampleRecap)).toBe(
      "From 1,031 to 1,284 contributions against the same span of 2025, and a 24-day longest streak.",
    );
  });

  test("drops the comparison when last year is unavailable", () => {
    expect(journeyLine(noLastYear)).toBe(
      "1,284 contributions in 2026, and a 24-day longest streak.",
    );
  });

  test("says so plainly when the year is still empty", () => {
    expect(journeyLine(empty)).toBe("No contributions in 2026 yet.");
  });
});
