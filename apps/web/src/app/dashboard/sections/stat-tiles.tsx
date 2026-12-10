import type { RecapData } from "@wyg/schema";
import type { VoxelIconId } from "@/components/icons/voxel";
import { VoxelIcon } from "@/components/icons/voxel-icon";
import { change, lastYear, sameSpanText } from "../figures";

const n = (value: number) => value.toLocaleString("en-US");

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

/**
 * A change against last year's same span: an arrow and a percentage on screen, the full sentence
 * for screen readers. Green only for more; less is neutral (a slower year is something to beat,
 * #203). The arrow carries the direction, so colour is never the only cue. Nothing when there is
 * no base: a percentage of nothing is not a number we can explain.
 */
export function Delta({
  now,
  before,
  span,
}: {
  now: number;
  before: number | undefined;
  span: string | null;
}) {
  const c = change(now, before);
  if (!c || !span) return null;
  const words =
    c.dir === "same"
      ? `The same as ${span}`
      : `${c.pct}% ${c.dir === "up" ? "more" : "fewer"} than ${span}`;
  return (
    <p
      className={`inline-flex items-center gap-1 text-sm font-semibold tabular-nums ${c.dir === "up" ? "text-green" : "text-muted"}`}
    >
      {c.dir !== "same" && (
        <svg
          aria-hidden
          viewBox="0 0 10 10"
          className={`size-2.5 fill-current ${c.dir === "down" ? "rotate-180" : ""}`}
        >
          <path d="M5 1 9.5 9h-9z" />
        </svg>
      )}
      <span aria-hidden>{c.dir === "same" ? "Same" : `${c.pct}%`}</span>
      <span className="sr-only">{words}</span>
    </p>
  );
}

type Tile = {
  icon: VoxelIconId;
  label: string;
  value: string;
  now: number;
  before: number | undefined;
  note?: string;
  className?: string;
};

/**
 * The year's headline numbers. Contributions lead, wider and in green: it is the one number the
 * page is about. The rest share one size, because none outranks another.
 */
export function StatTiles({ data }: { data: RecapData }) {
  const { contributions, engineering, meta } = data;
  const before = lastYear(data);
  const span = sameSpanText(data);
  const streak = contributions.longestStreak;
  const privateCount =
    contributions.privateCount.status === "ok" ? contributions.privateCount.value : 0;

  const rest: Tile[] = [
    {
      icon: "active-days",
      label: "Active days",
      value: n(contributions.activeDays),
      now: contributions.activeDays,
      before: before?.activeDays,
    },
    {
      icon: "streak",
      label: "Longest streak",
      value: `${n(streak.days)} ${streak.days === 1 ? "day" : "days"}`,
      now: streak.days,
      before: before?.longestStreak,
      note:
        streak.days > 1 && streak.start && streak.end
          ? `${shortDate(streak.start)} to ${shortDate(streak.end)}`
          : undefined,
    },
    {
      icon: "commits",
      label: "Commits",
      value: n(contributions.commits),
      now: contributions.commits,
      before: before?.commits,
    },
    {
      icon: "pull-requests",
      label: "Pull requests opened",
      value: n(engineering.prsOpened),
      now: engineering.prsOpened,
      before: before?.pullRequests,
    },
    {
      icon: "reviews",
      label: "Reviews for others",
      value: n(engineering.reviews),
      now: engineering.reviews,
      before: before?.reviews,
      className: "col-span-2 md:col-span-2 lg:col-span-1",
    },
  ];

  return (
    <section aria-labelledby="numbers-title" className="mt-8">
      <h2 id="numbers-title" className="sr-only">
        Your {meta.year} in numbers
      </h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-[minmax(0,1.7fr)_repeat(5,minmax(0,1fr))]">
        <li className="col-span-2 flex flex-col justify-between gap-4 rounded-xl border border-ramp-2 bg-ramp-1/40 p-5 md:col-span-3 lg:col-span-1">
          <VoxelIcon id="contributions" className="size-12" />
          <div>
            <p className="text-5xl font-semibold tracking-tight text-green tabular-nums">
              {n(contributions.total)}
            </p>
            <p className="mt-1 font-semibold">
              Contributions{meta.isFinal ? "" : <span className="text-muted"> so far</span>}
            </p>
            {privateCount > 0 && (
              <p className="text-sm text-muted tabular-nums">{n(privateCount)} of them private</p>
            )}
            <div className="mt-2">
              <Delta now={contributions.total} before={before?.contributions} span={span} />
            </div>
          </div>
        </li>
        {rest.map((tile) => (
          <li
            key={tile.label}
            className={`flex flex-col justify-between gap-4 rounded-xl border border-line bg-surface p-4 ${tile.className ?? ""}`}
          >
            <VoxelIcon id={tile.icon} className="size-9" />
            <div>
              <p className="text-2xl font-semibold tabular-nums">{tile.value}</p>
              <p className="text-sm text-muted">{tile.label}</p>
              {tile.note && <p className="text-sm text-muted tabular-nums">{tile.note}</p>}
              <div className="mt-1.5">
                <Delta now={tile.now} before={tile.before} span={span} />
              </div>
            </div>
          </li>
        ))}
      </ul>
      {span && (
        <p className="mt-2 text-sm text-muted">Percentages compare with {span}.</p>
      )}
    </section>
  );
}
