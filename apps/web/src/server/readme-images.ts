import "server-only";
import type { RecapData } from "@wyg/schema";
import { badgeShows, badgeSvg, cardOptions, cardSvg, snakeSvg } from "@/badge/badge";
import { errorSummary } from "./log";
import { canServeStale, fromGitHubProxy } from "./public-policy";
import { type PublicStore, publicStore, usableStored } from "./public-recaps";
import { findSignedIn, markSeen } from "./readme-store";
import { isValidLogin } from "./username";

export type ReadmeImage = "badge" | "card" | "snake";

/**
 * Camo and Vercel's edge keep an image an hour, so a badge on a busy profile costs one function
 * call an hour; hiding the public recap reaches an image already cached within that hour
 * (ADR-0035).
 */
const CACHE = "public, max-age=3600, s-maxage=3600";

/** The database and clock behind a README image; the seam its test replaces. */
export interface ReadmeDeps {
  findSignedIn(login: string): Promise<{ id: string; githubId: number } | null>;
  markSeen(userId: string, now: Date): Promise<void>;
  read: PublicStore["read"];
  isHidden: PublicStore["isHidden"];
  now(): Date;
}

const defaultReadmeDeps: ReadmeDeps = {
  findSignedIn,
  markSeen,
  read: publicStore.read,
  isHidden: publicStore.isHidden,
  now: () => new Date(),
};

export function readmeImage(kind: ReadmeImage, login: string, request: Request): Promise<Response> {
  return readmeImageWith(defaultReadmeDeps, kind, login, request);
}

/**
 * A README image for `login`: the badge, the card or the snake (ADR-0035). Only accounts that
 * signed in carry data (ADR-0037): the stored public recap is read by GitHub id, never fetched
 * from GitHub, so an image tag cannot spend the shared token. A request from GitHub's image proxy
 * marks the account as seen, which is what the nightly refresh follows. Every other answer (an
 * invalid or never-signed-in name, hidden, missing, too old, an error) draws the same neutral
 * image with status 200, so an image never tells those apart and camo always has something to show.
 */
export async function readmeImageWith(
  deps: ReadmeDeps,
  kind: ReadmeImage,
  login: string,
  request: Request,
): Promise<Response> {
  let recap: RecapData | null = null;
  if (isValidLogin(login)) {
    try {
      const account = await deps.findSignedIn(login);
      if (account) {
        const now = deps.now();
        if (fromGitHubProxy(request.headers.get("user-agent"))) {
          // A failed sighting must not cost the image.
          await deps.markSeen(account.id, now).catch((error) => {
            console.warn(`readme sighting failed: ${errorSummary(error)}`);
          });
        }
        const stored = usableStored(await deps.read(account.githubId));
        if (
          stored &&
          canServeStale(stored.fetchedAt, now) &&
          !(await deps.isHidden(account.githubId))
        ) {
          recap = stored.data;
        }
      }
    } catch (error) {
      console.warn(`readme image failed: ${errorSummary(error)}`);
    }
  }
  const query = new URL(request.url).searchParams;
  const svg =
    kind === "badge"
      ? badgeSvg(recap, badgeShows(query.get("show")))
      : kind === "card"
        ? cardSvg(
            recap,
            cardOptions({
              layout: query.get("layout"),
              archetype: query.get("archetype"),
              hide: query.get("hide"),
              show: query.get("show"),
            }),
          )
        : snakeSvg(recap);
  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": CACHE },
  });
}
