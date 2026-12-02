import "server-only";
import { SCHEMA_VERSION } from "@wyg/schema";
import { and, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { db, hiddenAccounts, publicRecaps, users } from "./db";
import {
  CLAIM_STALE_MS,
  REFRESH_DUE_MS,
  REFRESH_SEEN_WINDOW_MS,
  SEEN_THROTTLE_MS,
} from "./public-policy";

/*
 * What the README images and the nightly refresh need to know about signed-in accounts: who
 * counts as signed in, when their images were last seen, and which one to refresh next.
 */

/** A rename leaves the placeholder `~<github id>` behind (server/auth.ts); it names no one. */
const notPlaceholder = sql`${users.login} not like '~%'`;

export async function findSignedIn(
  login: string,
): Promise<{ id: string; githubId: number } | null> {
  const [row] = await db
    .select({ id: users.id, githubId: users.githubId })
    .from(users)
    .where(and(eq(sql`lower(${users.login})`, login.toLowerCase()), notPlaceholder))
    .limit(1);
  return row ?? null;
}

/** Throttled in the statement itself, so a busy README costs one write per window, not per view. */
export async function markSeen(userId: string, now: Date): Promise<void> {
  const cutoff = new Date(now.getTime() - SEEN_THROTTLE_MS);
  await db
    .update(users)
    .set({ readmeSeenAt: now })
    .where(
      and(eq(users.id, userId), or(isNull(users.readmeSeenAt), lt(users.readmeSeenAt, cutoff))),
    );
}

/** The query behind pickRefresh, exported so a test can read its SQL without a database. */
export function pickRefreshQuery(
  now: Date,
  database: Pick<PgDatabase<PgQueryResultHKT>, "select"> = db,
) {
  return database
    .select({ userId: users.id, githubId: users.githubId, login: users.login })
    .from(users)
    .leftJoin(publicRecaps, eq(publicRecaps.githubId, users.githubId))
    .where(
      and(
        gt(users.readmeSeenAt, new Date(now.getTime() - REFRESH_SEEN_WINDOW_MS)),
        notPlaceholder,
        or(
          isNull(users.readmeRefreshTriedAt),
          lt(users.readmeRefreshTriedAt, new Date(now.getTime() - REFRESH_DUE_MS)),
        ),
        sql`not exists (select 1 from ${hiddenAccounts} where ${hiddenAccounts.githubId} = ${users.githubId})`,
        or(
          isNull(publicRecaps.githubId),
          isNull(publicRecaps.schemaVersion),
          sql`${publicRecaps.schemaVersion} <> ${SCHEMA_VERSION}`,
          isNull(publicRecaps.fetchedAt),
          lt(publicRecaps.fetchedAt, new Date(now.getTime() - REFRESH_DUE_MS)),
        ),
        or(
          isNull(publicRecaps.fetchingSince),
          lt(publicRecaps.fetchingSince, new Date(now.getTime() - CLAIM_STALE_MS)),
        ),
      ),
    )
    .orderBy(sql`${publicRecaps.fetchedAt} asc nulls first`, sql`${users.readmeSeenAt} desc`)
    .limit(1);
}

export async function pickRefresh(
  now: Date,
): Promise<{ userId: string; githubId: number; login: string } | null> {
  const [row] = await pickRefreshQuery(now);
  return row ?? null;
}

/** Set before GitHub is asked, so a failing account waits for the next night instead of looping. */
export async function markTried(userId: string, now: Date): Promise<void> {
  await db.update(users).set({ readmeRefreshTriedAt: now }).where(eq(users.id, userId));
}

export async function seenAt(userId: string): Promise<Date | null> {
  const [row] = await db
    .select({ seenAt: users.readmeSeenAt })
    .from(users)
    .where(eq(users.id, userId));
  return row?.seenAt ?? null;
}
