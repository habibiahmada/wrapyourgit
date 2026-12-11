import type { CalendarDay, Metric, PartOfDay, RecapData } from "@wyg/schema";

type Moments = RecapData["moments"];

/** The first day of the period with a contribution (metrics.md "Moments"). */
export function firstDay(calendar: readonly CalendarDay[]): string | null {
  return calendar.find((day) => day.count > 0)?.date ?? null;
}

/** The weekday with the most contributions, 0 = Sunday; a tie goes to the earliest in the week. */
export function favoriteWeekday(weekday: readonly number[]): number | null {
  let best: number | null = null;
  weekday.forEach((count, day) => {
    if (count > 0 && (best === null || count > (weekday[best] ?? 0))) best = day;
  });
  return best;
}

/** Local hour to part of day: night 22–4, morning 5–11, afternoon 12–16, evening 17–21. */
function partOf(hour: number): PartOfDay {
  if (hour >= 22 || hour < 5) return "night";
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}

/** Order a tie is broken in: the later in the day wins, so a night owl is never hidden by a tie. */
const TIE_ORDER: readonly PartOfDay[] = ["night", "evening", "afternoon", "morning"];

/**
 * The part of day with the most sampled commits and its share of them. `hourly` samples default
 * branches of the top repositories only, so this is always estimated.
 */
export function commitPeak(hourly: RecapData["contributions"]["hourly"]): Moments["commitPeak"] {
  if (hourly.status === "unavailable") return hourly;
  const totals = new Map<PartOfDay, number>();
  hourly.value.forEach((count, hour) => {
    const part = partOf(hour);
    totals.set(part, (totals.get(part) ?? 0) + count);
  });
  const all = hourly.value.reduce((sum, count) => sum + count, 0);
  if (all === 0) return { status: "unavailable", reason: "No commits were sampled" };
  const part = TIE_ORDER.reduce((best, candidate) =>
    (totals.get(candidate) ?? 0) > (totals.get(best) ?? 0) ? candidate : best,
  );
  return { status: "ok", estimated: true, value: { part, share: (totals.get(part) ?? 0) / all } };
}

/** This period's contributions against last year's same span, in whole percent. */
export function growth(
  total: number,
  previous: RecapData["previousYear"],
): Metric<{ percent: number; versus: number; through: string }> {
  if (previous.status === "unavailable") return previous;
  const { contributions: last, through } = previous.value.sameSpan;
  if (last === 0) return { status: "unavailable", reason: "Nothing to compare with last year" };
  return {
    status: "ok",
    estimated: previous.estimated,
    value: { percent: Math.round(((total - last) / last) * 100), versus: last, through },
  };
}
