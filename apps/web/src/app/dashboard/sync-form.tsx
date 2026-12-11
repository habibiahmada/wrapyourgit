"use client";

import { useActionState, useEffect, useState } from "react";
import { Art } from "@/components/art";
import { RAMP, WEEK } from "@/components/loading-cell";
import { button } from "@/components/ui";
import { type SyncState, syncAction } from "./actions";
import { retryTime } from "./retry-time";

const MESSAGES: Record<Exclude<SyncState, { status: "idle" | "done" }>["kind"], string> = {
  "signed-out": "Your session ended. Sign in again to sync.",
  reauthorize: "Your GitHub sign-in expired. Sign in again, then sync.",
  "too-soon": "You synced a few minutes ago.",
  network: "We couldn't reach GitHub. Check your connection and sync again.",
  github: "GitHub didn't answer as expected. Try again in a minute.",
  unknown: "Something went wrong while building your recap. Try again in a minute.",
};

/**
 * Sends the browser's timezone with the sync: days are dated by GitHub, but `periodEnd` and the
 * hour buckets use it (metrics.md). `retryAt` comes from the server when a sync was too recent.
 */
export function SyncForm({
  label,
  retryAt,
  variant = "primary",
}: {
  label: string;
  retryAt: string | null;
  /** Secondary when another call to action owns the screen (one primary per screen). */
  variant?: "primary" | "secondary";
}) {
  const [state, action, pending] = useActionState(syncAction, { status: "idle" });
  // Null until the browser says: the server render and the first client render must match (#195).
  const [timezone, setTimezone] = useState<string | null>(null);
  useEffect(() => setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone), []);

  const waitUntil = state.status === "error" && state.retryAt ? state.retryAt : retryAt;
  const blocked = waitUntil !== null && new Date(waitUntil) > new Date();

  return (
    // `contents`: the button joins the row of buttons it sits in, and the status below wraps to a
    // line of its own (basis-full) instead of widening the form and pushing the button down.
    <form action={action} className="contents">
      <input type="hidden" name="timezone" value={timezone ?? "UTC"} />
      {/* A short label, so the button keeps its size and the row does not jump while it works. */}
      <button type="submit" className={button[variant]} disabled={pending || blocked}>
        {pending ? "Syncing…" : label}
      </button>
      <div role="status" aria-live="polite" className="basis-full text-sm">
        {pending && (
          <div className="flex max-w-md items-center gap-4 rounded-xl border border-line bg-surface px-4 py-3">
            <Art
              id="cutout-cell-think"
              alt=""
              className="h-auto w-12 shrink-0 motion-safe:animate-[bob_1.6s_ease-in-out_infinite]"
            />
            <div className="min-w-0">
              <p className="font-semibold">Cell is reading your GitHub activity</p>
              <div className="mt-1.5 flex items-center gap-3 text-muted">
                {/* The loading screen's week of cells filling in (loading-cell.tsx). */}
                <span aria-hidden className="flex gap-1">
                  {WEEK.map((i) => (
                    <span
                      key={i}
                      className="size-2.5 rounded-[2px] motion-safe:animate-[pulse-cell_1.4s_ease-in-out_infinite]"
                      style={{ animationDelay: `${i * 0.12}s`, background: RAMP[i] }}
                    />
                  ))}
                </span>
                About 20 seconds
              </div>
            </div>
          </div>
        )}
        {!pending && state.status === "error" && (
          <>
            {MESSAGES[state.kind]}{" "}
            {(state.kind === "reauthorize" || state.kind === "signed-out") && (
              <a href="/api/auth/signin" className="font-bold underline underline-offset-4">
                Sign in with GitHub
              </a>
            )}
          </>
        )}
        {!pending && state.status !== "error" && blocked && waitUntil && (
          <>You can sync again at {retryTime(waitUntil, timezone)}.</>
        )}
      </div>
    </form>
  );
}
