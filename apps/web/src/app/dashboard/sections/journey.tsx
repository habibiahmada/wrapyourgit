import type { RecapData } from "@wyg/schema";
import Link from "next/link";
import { DashArt } from "@/components/icons/dash-art-image";
import { button } from "@/components/ui";
import { recapPath } from "@/server/routes";
import { journeyLine } from "../figures";

/**
 * The page's closing line: the year in one sentence of real figures, and the way into the story,
 * which tells it properly. Tinted green as the one band on the page, so it reads as the end.
 */
export function Journey({ data, login }: { data: RecapData; login: string }) {
  return (
    <section
      aria-labelledby="journey-title"
      className="flex flex-col gap-6 rounded-xl border border-ramp-2 bg-ramp-1/40 p-6 sm:flex-row sm:items-center sm:p-8"
    >
      <DashArt id="contributions" className="size-12 shrink-0 sm:size-14" />
      <div className="min-w-0 flex-1">
        <h2 id="journey-title" className="text-2xl font-semibold tracking-tight text-balance">
          Your {data.meta.year} on GitHub
        </h2>
        <p className="mt-2 max-w-prose text-pretty text-muted">{journeyLine(data)}</p>
      </div>
      <Link href={recapPath(login)} transitionTypes={["nav-forward"]} className={button.primary}>
        Play your story
      </Link>
    </section>
  );
}
