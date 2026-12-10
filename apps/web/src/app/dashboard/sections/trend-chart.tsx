import type { RecapData } from "@wyg/schema";
import { areaPath, lastMonthPartial, monthsCovered, niceMax, trendPoints } from "../figures";
import { Panel } from "./panel";
import { TrendTooltip } from "./trend-tooltip";

/** The plot's own units. The SVG stretches to the box, so overlays position in percentages. */
const W = 640;
const H = 200;

const n = (value: number) => value.toLocaleString("en-US");

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

const monthLabel = (month: number, style: "short" | "long") =>
  new Date(Date.UTC(2026, month - 1, 1)).toLocaleString("en-US", {
    month: style,
    timeZone: "UTC",
  });

/**
 * Contributions per month as an area: the shape of the year, when it rose and when it rested.
 * Only the months the recap has reached are drawn, so an unfinished year never shows a fall to
 * zero that hasn't happened. The busiest month is labelled; any month shows its count on hover
 * or focus.
 */
export function TrendChart({ data }: { data: RecapData }) {
  const { contributions, meta } = data;
  const months = monthsCovered(data);
  const points = trendPoints(contributions.monthly, months, W, H);
  const top = niceMax(Math.max(0, ...contributions.monthly.slice(0, months)));
  const { area } = areaPath(points, H);
  // Before Dec 31 the last month is still running: its count is part of a month, so the segment
  // into it is dashed and a note says where it stops, instead of reading as a fall.
  const partial = lastMonthPartial(data);
  const dashed = partial && points.length >= 2;
  const { line } = areaPath(dashed ? points.slice(0, -1) : points, H);
  const tail = dashed ? areaPath(points.slice(-2), H).line : "";
  const lastMonth = points[points.length - 1];
  const peak = points.reduce<(typeof points)[number] | null>(
    (best, p) => (p.count > 0 && (!best || p.count > best.count) ? p : best),
    null,
  );
  const ticks = [top, top / 2, 0];

  return (
    <Panel
      id="trend-title"
      title="Contributions per month"
      icon="activity"
      meta={meta.isFinal ? `${meta.year}` : `${meta.year} so far`}
    >
      {contributions.total > 0 ? (
        <div className="grid flex-1 grid-cols-[auto_minmax(0,1fr)] gap-x-3 p-5 pt-8">
          <div className="relative h-52 text-xs text-muted tabular-nums" aria-hidden>
            {/* The widest label in flow, unseen, gives the axis column its width. */}
            <span className="invisible block">{n(top)}</span>
            {ticks.map((tick, i) => (
              <span
                key={tick}
                className="absolute right-0 -translate-y-1/2"
                style={{ top: `${(i / (ticks.length - 1)) * 100}%` }}
              >
                {n(tick)}
              </span>
            ))}
          </div>
          <div className="relative h-52">
            <TrendTooltip
              points={points.map((p) => ({
                left: (p.x / W) * 100,
                top: (p.y / H) * 100,
                label:
                  partial && p === lastMonth
                    ? `${monthLabel(p.month, "long")} ${meta.year}, up to ${shortDate(meta.periodEnd)}`
                    : `${monthLabel(p.month, "long")} ${meta.year}`,
                count: p.count,
              }))}
            >
              <svg
                aria-hidden
                viewBox={`0 0 ${W} ${H}`}
                preserveAspectRatio="none"
                className="block h-52 w-full overflow-visible"
              >
                <defs>
                  <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="var(--color-cell)" stopOpacity="0.35" />
                    <stop offset="1" stopColor="var(--color-cell)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {ticks.map((tick, i) => (
                  <line
                    key={tick}
                    x1="0"
                    x2={W}
                    y1={(i / (ticks.length - 1)) * H}
                    y2={(i / (ticks.length - 1)) * H}
                    stroke="var(--color-line)"
                    strokeDasharray={i === ticks.length - 1 ? undefined : "4 6"}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                <path d={area} fill="url(#trend-fill)" />
                <path
                  d={line}
                  fill="none"
                  stroke="var(--color-cell)"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
                {tail && (
                  <path
                    d={tail}
                    fill="none"
                    stroke="var(--color-cell)"
                    strokeWidth="2.5"
                    strokeDasharray="5 6"
                    vectorEffect="non-scaling-stroke"
                  />
                )}
              </svg>
              {points.map((p) => (
                <span
                  key={p.month}
                  aria-hidden
                  className={`pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full ${p === peak ? "bg-cell" : "bg-ramp-3"}`}
                  style={{ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` }}
                />
              ))}
              {peak && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute whitespace-nowrap text-xs font-semibold text-green tabular-nums"
                  style={{
                    left: `${(peak.x / W) * 100}%`,
                    top: `${(peak.y / H) * 100}%`,
                    translate: `${peak.x > W * 0.85 ? "-100%" : peak.x < W * 0.15 ? "0%" : "-50%"} calc(-100% - 0.6rem)`,
                  }}
                >
                  Peak: {n(peak.count)} in {monthLabel(peak.month, "short")}
                </span>
              )}
            </TrendTooltip>
          </div>
          <div aria-hidden className="relative col-start-2 mt-2 h-4 text-xs text-muted">
            {points.map((p, i) => (
              <span
                key={p.month}
                className={`absolute -translate-x-1/2 ${i % 2 ? "hidden sm:block" : ""}`}
                style={{ left: `${(p.x / W) * 100}%` }}
              >
                {monthLabel(p.month, "short")}
              </span>
            ))}
          </div>
          {partial && lastMonth && (
            <p className="col-start-2 mt-4 text-sm text-muted">
              {monthLabel(lastMonth.month, "long")} counts up to {shortDate(meta.periodEnd)}, so its
              point is a part of the month.
            </p>
          )}
        </div>
      ) : (
        <p className="p-5 text-sm text-muted">
          The months fill in once you have contributions in {meta.year}.
        </p>
      )}
    </Panel>
  );
}
