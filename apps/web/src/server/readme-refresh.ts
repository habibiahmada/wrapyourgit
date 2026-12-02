import "server-only";
import { timingSafeEqual } from "node:crypto";
import { type RefreshResult, refreshPublicRecap } from "./public-recaps";
import { markTried, pickRefresh } from "./readme-store";

type Account = { userId: string; githubId: number; login: string };

/**
 * Constant-time, so response timing does not leak how much of the secret a guess got right. The
 * configured secret is trimmed: a value pasted into Vercel can carry a trailing newline (#256).
 */
export function bearerMatches(header: string | null, configured: string | undefined): boolean {
  const secret = configured?.trim();
  if (!secret || !header) return false;
  const match = /^Bearer (.+)$/.exec(header);
  if (!match?.[1]) return false;
  const given = Buffer.from(match[1]);
  const wanted = Buffer.from(secret);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

export type RefreshDeps = {
  pick(now: Date): Promise<Account | null>;
  markTried(userId: string, now: Date): Promise<void>;
  refresh(account: { githubId: number; login: string }): Promise<RefreshResult>;
  now(): Date;
};

/**
 * One account per call. `markTried` comes first so an account that keeps failing waits for the
 * next night; "busy" (GitHub quota low) tells the job to stop for today.
 */
export async function runRefresh(
  deps: RefreshDeps,
): Promise<{ done: boolean; result?: RefreshResult }> {
  const now = deps.now();
  const account = await deps.pick(now);
  if (!account) return { done: true };
  await deps.markTried(account.userId, now);
  const result = await deps.refresh({ githubId: account.githubId, login: account.login });
  return { done: result === "busy", result };
}

export const defaultRefreshDeps: RefreshDeps = {
  pick: pickRefresh,
  markTried,
  refresh: refreshPublicRecap,
  now: () => new Date(),
};
