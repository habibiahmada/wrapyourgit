import type { ArchetypeId, RecapData } from "@wyg/schema";
import { ARCHETYPE_LABELS, NO_ARCHETYPE } from "@wyg/video/copy";
import Image from "next/image";
import Link from "next/link";
import { Art } from "@/components/art";
import { button } from "@/components/ui";
import { recapPath } from "@/server/routes";
import { SyncForm } from "../sync-form";

/** What each archetype's block shows, for its alt text. */
const BLOCK_ALT: Record<ArchetypeId, string> = {
  builder: "Cell in a hard hat in a city block where a building goes up under a crane",
  consistent: "Cell in a sweatband on a running track, with a podium and a clock tower",
  explorer: "Cell with a backpack in a block with a snowy mountain, a lake, tents and a lighthouse",
  collaborator: "Cell in a headset on an office campus where a team talks round café tables",
  "night-owl": "Cell in glasses in a city block late at night, most windows lit, an owl on a roof",
  "open-sourcer": "Cell cheering in a town square with a stage, a crowd, stalls and a fountain",
};

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

/**
 * Who, which year, the two things to do, and who the year made you. The archetype's block is the
 * only large image on the page, so it loads first; the reasons behind it sit further down.
 */
export function Hero({
  data,
  avatarUrl,
  login,
  syncedAt,
  retryAt,
}: {
  data: RecapData;
  avatarUrl: string;
  login: string;
  syncedAt: Date;
  retryAt: Date | null;
}) {
  const { meta, profile, identity } = data;
  const id = identity.archetype;
  return (
    <header className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
      <div className="min-w-0">
        <div className="flex items-center gap-4">
          <Image
            src={avatarUrl}
            alt=""
            width={112}
            height={112}
            preload
            className="size-20 shrink-0 rounded-full ring-2 ring-green ring-offset-4 ring-offset-canvas sm:size-28"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-green">Your {meta.year} on GitHub</p>
            <h1 className="truncate text-3xl font-semibold tracking-tight sm:text-4xl">
              {profile.name ?? login}
            </h1>
            <p className="truncate text-muted">@{login}</p>
          </div>
        </div>
        <p className="mt-4 text-sm text-muted">
          Synced{" "}
          {syncedAt.toLocaleString("en-US", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "UTC",
          })}{" "}
          UTC{!meta.isFinal && `, counts up to ${shortDate(meta.periodEnd)}`}
        </p>
        <div className="mt-4 flex flex-wrap items-start gap-2">
          <Link
            href={recapPath(login)}
            transitionTypes={["nav-forward"]}
            className={button.primary}
          >
            Play your story
          </Link>
          <SyncForm
            label="Sync again"
            retryAt={retryAt?.toISOString() ?? null}
            variant="secondary"
          />
        </div>
      </div>

      {/* Stacked on phones: beside a fixed art column, "Collaborator" would run into the art. */}
      <div className="grid items-center gap-4 rounded-xl border border-line bg-surface p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)]">
        <div className="min-w-0">
          <p className="text-sm text-muted">Your archetype</p>
          <p className="mt-1 text-2xl font-semibold">{id ? ARCHETYPE_LABELS[id] : NO_ARCHETYPE}</p>
          {identity.reasons[0] && <p className="mt-2 text-sm text-muted">{identity.reasons[0]}</p>}
        </div>
        <Art
          id={id ? `skin-${id}` : "cutout-cell-proud"}
          alt={id ? BLOCK_ALT[id] : "Cell, proud of your year"}
          priority
          className="mx-auto h-auto w-full max-w-56 sm:max-w-none"
        />
      </div>
    </header>
  );
}
