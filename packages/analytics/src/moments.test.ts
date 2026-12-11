import { describe, expect, test } from "bun:test";
import type { RecapData } from "@wyg/schema";
import { commitPeak, favoriteWeekday, firstDay, growth } from "./moments";

const hours = (at: Record<number, number>) =>
  Array.from({ length: 24 }, (_, hour) => at[hour] ?? 0);

const lastYear = (contributions: number, estimated = false): RecapData["previousYear"] => ({
  status: "ok",
  estimated,
  value: {
    year: 2025,
    sameSpan: {
      through: "2025-12-31",
      contributions,
      commits: 0,
      pullRequests: 0,
      issues: 0,
      reviews: 0,
      reposWithCommits: 0,
      privateCount: 0,
      activeDays: 0,
      longestStreak: 0,
    },
    fullYear: { contributions, activeDays: 0, longestStreak: 0 },
  },
});

describe("firstDay", () => {
  test("is the earliest day with a contribution", () => {
    const calendar = [
      { date: "2026-01-01", count: 0 },
      { date: "2026-01-02", count: 3 },
      { date: "2026-01-03", count: 1 },
    ];
    expect(firstDay(calendar)).toBe("2026-01-02");
  });

  test("is null in a year with none", () => {
    expect(firstDay([{ date: "2026-01-01", count: 0 }])).toBeNull();
  });
});

describe("favoriteWeekday", () => {
  test("is the busiest weekday", () => {
    expect(favoriteWeekday([90, 220, 240, 230, 210, 190, 104])).toBe(2);
  });

  test("a tie goes to the earliest in the week", () => {
    expect(favoriteWeekday([0, 5, 5, 0, 0, 0, 0])).toBe(1);
  });

  test("is null when every day is 0", () => {
    expect(favoriteWeekday([0, 0, 0, 0, 0, 0, 0])).toBeNull();
  });
});

describe("commitPeak", () => {
  test("is the part of day with the most commits, and its share", () => {
    expect(commitPeak({ status: "ok", estimated: true, value: hours({ 23: 30, 9: 10 }) })).toEqual({
      status: "ok",
      estimated: true,
      value: { part: "night", share: 0.75 },
    });
  });

  test("night runs from 22:00 to 04:59, morning from 05:00", () => {
    const night = commitPeak({ status: "ok", estimated: true, value: hours({ 4: 3, 5: 2 }) });
    const morning = commitPeak({ status: "ok", estimated: true, value: hours({ 4: 2, 5: 3 }) });
    expect(night.status === "ok" && night.value.part).toBe("night");
    expect(morning.status === "ok" && morning.value.part).toBe("morning");
  });

  test("a tie goes to night, then evening, afternoon and morning", () => {
    const peak = commitPeak({ status: "ok", estimated: true, value: hours({ 9: 4, 18: 4 }) });
    expect(peak.status === "ok" && peak.value.part).toBe("evening");
  });

  test("is always estimated", () => {
    const peak = commitPeak({ status: "ok", estimated: false, value: hours({ 13: 1 }) });
    expect(peak).toEqual({
      status: "ok",
      estimated: true,
      value: { part: "afternoon", share: 1 },
    });
  });

  test("stays unavailable when the hours are", () => {
    expect(commitPeak({ status: "unavailable", reason: "none" })).toEqual({
      status: "unavailable",
      reason: "none",
    });
  });

  test("is unavailable when no commit was sampled", () => {
    expect(commitPeak({ status: "ok", estimated: true, value: hours({}) }).status).toBe(
      "unavailable",
    );
  });
});

describe("growth", () => {
  test("is the whole-percent change against last year's same span", () => {
    expect(growth(1284, lastYear(1031))).toEqual({
      status: "ok",
      estimated: false,
      value: { percent: 25, versus: 1031, through: "2025-12-31" },
    });
  });

  test("a drop is negative", () => {
    const drop = growth(900, lastYear(1031));
    expect(drop.status === "ok" && drop.value.percent).toBe(-13);
  });

  test("carries last year's estimate", () => {
    expect(growth(10, lastYear(5, true)).status === "ok" && growth(10, lastYear(5, true))).toEqual({
      status: "ok",
      estimated: true,
      value: { percent: 100, versus: 5, through: "2025-12-31" },
    });
  });

  test("is unavailable when last year had nothing to compare with", () => {
    expect(growth(10, lastYear(0)).status).toBe("unavailable");
  });

  test("stays unavailable when last year is", () => {
    expect(growth(10, { status: "unavailable", reason: "no" })).toEqual({
      status: "unavailable",
      reason: "no",
    });
  });
});
