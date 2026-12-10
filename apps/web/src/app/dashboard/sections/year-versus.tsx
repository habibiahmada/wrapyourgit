import type { RecapData } from "@wyg/schema";
import { YearComparison } from "../compare";
import { lastYear, sameSpanText } from "../figures";
import { Panel } from "./panel";
import { Delta } from "./stat-tiles";

const n = (value: number) => value.toLocaleString("en-US");

/**
 * This year's contributions against last year's same span as two columns, the one comparison the
 * page leads with. Every other measure is one click away in "All measures", the full table.
 */
export function YearVersus({ data }: { data: RecapData }) {
  const { meta, contributions, previousYear } = data;
  const before = lastYear(data);
  const span = sameSpanText(data);
  const title = `${meta.year} against ${meta.year - 1}`;

  if (!before || previousYear.status !== "ok") {
    return (
      <Panel id="compare-title" title={title} icon="compare">
        <YearComparison data={data} />
      </Panel>
    );
  }

  const max = Math.max(before.contributions, contributions.total, 1);
  const columns = [
    {
      label: `${previousYear.value.year}`,
      value: before.contributions,
      bar: "bg-muted",
      text: "text-muted",
    },
    {
      label: meta.isFinal ? `${meta.year}` : `${meta.year} so far`,
      value: contributions.total,
      bar: "bg-cell",
      text: "text-fg",
    },
  ];
  return (
    <Panel id="compare-title" title={title} icon="compare" meta="Same span of both years">
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm text-muted">Contributions</p>
          <Delta now={contributions.total} before={before.contributions} span={span} />
        </div>
        <div className="mt-3 grid flex-1 grid-cols-2 items-end gap-4">
          {columns.map((column) => (
            <div key={column.label} className="flex h-full flex-col justify-end">
              <p className={`text-2xl font-semibold tabular-nums ${column.text}`}>
                {n(column.value)}
              </p>
              <div className="mt-2 flex h-32 items-end">
                <div
                  aria-hidden
                  className={`w-full rounded-t-md ${column.bar}`}
                  style={{ height: `${Math.max(2, (column.value / max) * 100)}%` }}
                />
              </div>
              <p className="mt-2 border-t border-line pt-2 text-sm text-muted">{column.label}</p>
            </div>
          ))}
        </div>
      </div>
      <details className="border-t border-line">
        <summary className="min-h-11 px-5 py-3 text-sm font-semibold hover:bg-overlay">
          All measures
        </summary>
        <YearComparison data={data} />
      </details>
    </Panel>
  );
}
