import type { RecapData } from "@wyg/schema";
import { CellField, calendarLevels } from "@/components/site/cell-field";
import { Panel } from "./panel";

const n = (value: number) => value.toLocaleString("en-US");

const monthName = (month: number) =>
  new Date(Date.UTC(2026, month - 1, 1)).toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
  });

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

/** Every day of the year as a cell, the widest thing on the page, with the busiest stretch named. */
export function Activity({ data }: { data: RecapData }) {
  const { contributions, meta } = data;
  const days = contributions.calendar.length;
  const share = days > 0 ? Math.round((contributions.activeDays / days) * 100) : 0;
  const month = contributions.busiestMonth;
  const busiest = contributions.busiestDay;
  return (
    <Panel
      id="calendar-title"
      title="Contribution calendar"
      icon="active-days"
      meta={`Active on ${n(contributions.activeDays)} of ${n(days)} days, ${share}%`}
    >
      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        {contributions.total > 0 ? (
          <>
            <CellField
              levels={calendarLevels(contributions.calendar)}
              fit
              className="block h-auto w-full"
            />
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="text-sm">
                {month && month.count > 0 && (
                  <p>
                    Your busiest month was{" "}
                    <span className="font-semibold text-green">{monthName(month.month)}</span>, with{" "}
                    <span className="font-semibold tabular-nums">{n(month.count)}</span>{" "}
                    contributions.
                  </p>
                )}
                {busiest && (
                  <p className="text-muted tabular-nums">
                    Busiest day: {shortDate(busiest.date)}, {n(busiest.count)} contributions
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1 text-xs text-muted" aria-hidden>
                Less
                {["bg-surface", "bg-ramp-1", "bg-ramp-2", "bg-ramp-3", "bg-cell"].map((c) => (
                  <span key={c} className={`size-2.5 rounded-[2px] ring-1 ring-line ${c}`} />
                ))}
                More
              </div>
            </div>
          </>
        ) : (
          <p className="text-muted">
            No contributions in {meta.year} yet. Push a commit, then sync again.
          </p>
        )}
      </div>
    </Panel>
  );
}
