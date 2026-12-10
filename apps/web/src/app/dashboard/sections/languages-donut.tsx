import type { RecapData } from "@wyg/schema";
import { donutSlices } from "../figures";
import { Panel } from "./panel";

const R = 40;
const C = 2 * Math.PI * R;
/** Gap between slices, in the circle's units, so neighbouring colours never touch. */
const GAP = 1.6;

/**
 * Share of their own commits per language as a donut: parts of one whole, which a bar per
 * language hid. The legend names every slice with its percentage, so the colours (GitHub's own
 * language colours) never carry the meaning alone.
 */
export function LanguagesDonut({ data }: { data: RecapData }) {
  const slices = donutSlices(data.languages.top);
  const lead = slices[0];
  let offset = 0;
  return (
    <Panel
      id="languages-title"
      title="Languages"
      icon="languages"
      meta={data.languages.distinctCount > 0 ? `${data.languages.distinctCount} in all` : undefined}
    >
      {lead ? (
        <div className="flex flex-1 flex-col items-center gap-5 p-5 sm:flex-row lg:flex-col xl:flex-row">
          <div className="relative size-40 shrink-0">
            <svg aria-hidden viewBox="0 0 100 100" className="size-full -rotate-90">
              <circle
                cx="50"
                cy="50"
                r={R}
                fill="none"
                stroke="var(--color-overlay)"
                strokeWidth="12"
              />
              {slices.map((slice) => {
                const length = Math.max(0.5, slice.share * C - (slices.length > 1 ? GAP : 0));
                const dash = (
                  <circle
                    key={slice.name}
                    cx="50"
                    cy="50"
                    r={R}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth="12"
                    strokeDasharray={`${length} ${C - length}`}
                    strokeDashoffset={-offset}
                  />
                );
                offset += slice.share * C;
                return dash;
              })}
            </svg>
            <div className="absolute inset-0 grid place-content-center text-center">
              <p className="text-3xl font-semibold tabular-nums">{Math.round(lead.share * 100)}%</p>
              <p className="text-sm text-muted">{lead.name}</p>
            </div>
          </div>
          <ul className="grid w-full gap-2 text-sm">
            {slices.map((slice) => (
              <li key={slice.name} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="size-3 shrink-0 rounded-full ring-1 ring-line"
                  style={{ background: slice.color }}
                />
                <span className="flex-1 font-semibold">{slice.name}</span>
                <span className="text-muted tabular-nums">{(slice.share * 100).toFixed(1)}%</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="p-5 text-sm text-muted">
          Not enough commits to tell yet. Sync again after a few.
        </p>
      )}
      <p className="px-5 pb-5 text-sm text-muted">By your commits, weighted by repository code.</p>
    </Panel>
  );
}
