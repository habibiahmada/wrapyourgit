import type { RecapData } from "@wyg/schema";
import Image from "next/image";
import { Panel } from "./panel";

const n = (value: number) => value.toLocaleString("en-US");
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/**
 * The most popular repositories they starred this year (metrics.md, "Starred by you"). These are
 * other people's projects, so the title says "Starred", never "your repositories". The dashboard
 * is private, so private repositories are named here; public surfaces drop them.
 */
export function Starred({ data }: { data: RecapData }) {
  const { starred, meta } = data;
  const hasStars = starred.status === "ok" && starred.value.count > 0;
  return (
    <Panel
      id="starred-title"
      title="Starred"
      icon="starred"
      meta={
        hasStars
          ? `${starred.estimated ? "About " : ""}${n(starred.value.count)} in ${meta.year}`
          : undefined
      }
    >
      {hasStars ? (
        <ol className="flex-1 divide-y divide-line px-5 pt-2 pb-3">
          {starred.value.top.map((repo, i) => {
            const owner = repo.nameWithOwner.split("/")[0] ?? "";
            return (
              <li key={repo.nameWithOwner} className="flex items-center gap-3 text-sm">
                <span className="w-4 text-muted tabular-nums">{i + 1}</span>
                <Image
                  src={`https://avatars.githubusercontent.com/${encodeURIComponent(owner)}?s=40`}
                  alt=""
                  width={20}
                  height={20}
                  unoptimized
                  loading="lazy"
                  className="size-5 shrink-0 rounded-md bg-overlay"
                />
                <a
                  href={`https://github.com/${repo.nameWithOwner}`}
                  className="min-h-11 min-w-0 flex-1 truncate py-3 font-semibold text-green"
                >
                  <span className="link-slide">{repo.nameWithOwner}</span>
                </a>
                <span className="whitespace-nowrap text-muted tabular-nums">
                  {compact.format(repo.stars)} stars
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="p-5 text-sm text-muted">
          {starred.status === "ok"
            ? `You haven't starred a repository in ${meta.year} yet.`
            : "Your stars couldn't be read from GitHub this time. Sync again later."}
        </p>
      )}
    </Panel>
  );
}
