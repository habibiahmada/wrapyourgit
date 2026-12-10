/*
 * Every number the dashboard derives, as pure functions: changes against last year, the
 * languages donut, the monthly trend's geometry and the closing sentence. The sections only draw
 * what these return, so what they claim is tested here (AGENTS.md: every number is explainable).
 */

import type { PeriodTotals, RecapData } from "@wyg/schema";

const n = (value: number) => value.toLocaleString("en-US");

export type Change = { pct: number; dir: "up" | "down" | "same" };

/** Now against last year's same span, in whole percent. Null without a base to compare with. */
export function change(now: number, before: number | undefined): Change | null {
  if (before === undefined || before === 0) return null;
  const pct = Math.round((Math.abs(now - before) / before) * 100);
  // A change that rounds to 0% is shown as "Same": an arrow on 0% would point at nothing.
  if (pct === 0) return { pct, dir: "same" };
  return { pct, dir: now > before ? "up" : "down" };
}

/** Last year up to the same day as this recap, when GitHub could be asked. */
export function lastYear(data: RecapData): PeriodTotals | null {
  return data.previousYear.status === "ok" ? data.previousYear.value.sameSpan : null;
}

const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

/** What a delta compares with, in words: "the same span of 2025, Jan 1 to Dec 31". */
export function sameSpanText(data: RecapData): string | null {
  if (data.previousYear.status !== "ok") return null;
  const { year, sameSpan } = data.previousYear.value;
  const start = `${year}${data.meta.periodStart.slice(4)}`;
  return `the same span of ${year}, ${day(start)} to ${day(sameSpan.through)}`;
}

/** How many months of the year the recap has reached: later months are not zeros, just not yet. */
export function monthsCovered(data: RecapData): number {
  if (data.meta.isFinal) return 12;
  return Math.min(12, Math.max(1, Number(data.meta.periodEnd.slice(5, 7))));
}

/** Whether the last month drawn is still running: the recap stops before that month's last day. */
export function lastMonthPartial(data: RecapData): boolean {
  if (data.meta.isFinal) return false;
  const [year, month, day] = data.meta.periodEnd.split("-").map(Number);
  if (!year || !month || !day) return false;
  // Day 0 of the next month is the last day of this one.
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day < lastDay;
}

export type Slice = { name: string; share: number; color: string };

/** The donut's slices: the first `max` languages, then the rest as "Other" when it shows. */
export function donutSlices(top: RecapData["languages"]["top"], max = 4): Slice[] {
  const shown = top.slice(0, max).map((language) => ({
    name: language.name,
    share: language.share,
    color: language.color ?? "var(--color-ramp-3)",
  }));
  const rest = 1 - shown.reduce((sum, slice) => sum + slice.share, 0);
  if (shown.length > 0 && rest >= 0.005)
    shown.push({ name: "Other", share: rest, color: "var(--color-muted)" });
  return shown;
}

/** The axis top: the next 1, 2 or 5 times a power of ten, at least 10. */
export function niceMax(value: number): number {
  if (value <= 10) return 10;
  const power = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 5, 10]) if (step * power >= value) return step * power;
  return 10 * power;
}

export type TrendPoint = { x: number; y: number; count: number; month: number };

/** One point per covered month across `w`, scaled so `niceMax` of the busiest month is the top. */
export function trendPoints(
  monthly: readonly number[],
  months: number,
  w: number,
  h: number,
): TrendPoint[] {
  const counts = monthly.slice(0, months);
  const top = niceMax(Math.max(0, ...counts));
  return counts.map((count, i) => ({
    x: counts.length === 1 ? w / 2 : (i / (counts.length - 1)) * w,
    y: h - (count / top) * h,
    count,
    month: i + 1,
  }));
}

/** Straight segments between months: a curve would invent values between them. */
export function areaPath(points: readonly TrendPoint[], h: number): { line: string; area: string } {
  if (points.length === 0) return { line: "", area: "" };
  const line = points.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join("");
  const first = points[0]?.x ?? 0;
  const last = points[points.length - 1]?.x ?? 0;
  return { line, area: `${line}L${last} ${h}L${first} ${h}Z` };
}

/** The closing sentence, built only from figures the recap has. */
export function journeyLine(data: RecapData): string {
  const { contributions, meta } = data;
  if (contributions.total === 0) return `No contributions in ${meta.year} yet.`;
  const before = lastYear(data);
  const head =
    before && data.previousYear.status === "ok"
      ? `From ${n(before.contributions)} to ${n(contributions.total)} contributions against the same span of ${data.previousYear.value.year}`
      : `${n(contributions.total)} contributions in ${meta.year}`;
  const streak = contributions.longestStreak.days;
  return streak >= 2 ? `${head}, and a ${n(streak)}-day longest streak.` : `${head}.`;
}
