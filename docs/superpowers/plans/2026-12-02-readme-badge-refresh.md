# README Images for Signed-in Accounts, Kept Fresh: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** README images carry data only for signed-in accounts, read the stored public recap by GitHub id, mark accounts GitHub shows, and a nightly job keeps those accounts' public recaps fresh.

**Architecture:** The image path gets a dependency seam (`readmeImageWith`) and stays read-only. A new refresh function in `server/public-recaps.ts` reuses the visitor path's pieces (lookup, claim, `fetchAndBuild`, save) with its own rules. A secret-protected route refreshes one account per call; a GitHub Actions workflow calls it in a loop each night.

**Tech Stack:** Next.js 16 route handlers, Drizzle (Postgres, Neon), `bun:test`, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-02-readme-badge-refresh-design.md`

## Global Constraints

- RULE 0 (CLAUDE.local.md): never run `bun install`, `bun test`, `bun run typecheck`, `bun run lint` or `drizzle-kit` on the laptop. Edit on the laptop, copy the changed files to the dev box (`rsync -aR <files> wyg-dev:projects/wrapyourgit/`) and run there (`ssh wyg-dev 'cd ~/projects/wrapyourgit && …'`). Start the EC2 instance `i-0d026ef349c5dd601` (ap-southeast-1) if SSH times out, and `podman start wyg-postgres` after it boots.
- Image path never asks GitHub (ADR-0035 item 2).
- Refreshes use `GITHUB_PUBLIC_TOKEN` through the public path; never the owner's token (AGENTS.md rule 6).
- Camo check: `User-Agent` starts with `github-camo`. Seen throttle: 6 hours. Seen window: 30 days. Refresh due: 20 hours. Refresh floor: 2,500 on each counter. Run cap: 30 calls. `maxDuration` 300; call timeout 310 s; workflow timeout 60 minutes; cron `0 20 * * *`.
- Placeholder logins start with `~` (`server/auth.ts`) and never count as signed in.
- Endpoint answers anything but a valid bearer with 404; responses carry the result kind only, no login or numbers.
- Migrations only add. Commits in English, Conventional Commits, no AI attribution. Biome: double quotes, 2 spaces, width 100.
- No em dashes in any copy (antislop R-02).

## Review Focus

1. `REFRESH_SECRET` unset or empty: the endpoint must answer 404 to every request, including `Authorization: Bearer ` with an empty token. Test in Task 4.
2. A README that writes the login in another case (`HabibiAhmada` for `habibiahmada`) is the same account: data, and the seen mark. Test in Task 2.
3. A request with no `User-Agent`, or a browser's, never marks the account as seen. Test in Task 2.
4. A stored recap with an old `schema_version` (after a schema bump) draws the neutral image and is picked for refresh first. Tests in Task 1 (the query) and Task 2 (the image).
5. Two refresh calls at once (a manual dispatch during the nightly run): the second finds the claim held and reports `skipped` without fetching. Test in Task 3.

---

### Task 1: Columns and the README store

**Files:**

- Modify: `apps/web/src/server/db/schema.ts` (the `users` table)
- Create: `apps/web/drizzle/0009_*.sql` (generated) and its `meta/` snapshot
- Create: `apps/web/src/server/readme-store.ts`
- Modify: `apps/web/src/server/public-policy.ts` (constants)
- Test: `apps/web/src/server/public-policy.test.ts` (add cases)

**Interfaces:**

- Produces, in `schema.ts`: `users.readmeSeenAt` (`readme_seen_at`, `timestamp with time zone`, nullable) and `users.readmeRefreshTriedAt` (`readme_refresh_tried_at`, same).
- Produces, in `public-policy.ts`: `SEEN_THROTTLE_MS = 6 * HOUR`, `REFRESH_SEEN_WINDOW_MS = 30 * DAY`, `REFRESH_DUE_MS = 20 * HOUR`, `REFRESH_FLOOR = 2500`, and `canStartRefresh(remaining: number, restRemaining?: number | null): boolean` (true when `remaining >= REFRESH_FLOOR` and `restRemaining` is null or `>= REFRESH_FLOOR`), and `fromGitHubProxy(userAgent: string | null): boolean`.
- Produces, in `readme-store.ts` (server-only, Drizzle against `db`):
  - `findSignedIn(login: string): Promise<{ id: string; githubId: number } | null>`: `users` where `lower(login) = lower($1)` and the login does not start with `~`.
  - `markSeen(userId: string, now: Date): Promise<void>`: sets `readme_seen_at = now` only where it is null or older than `now - SEEN_THROTTLE_MS`.
  - `pickRefresh(now: Date): Promise<{ userId: string; githubId: number; login: string } | null>`: the query in the spec, section 3, with `CLAIM_STALE_MS` for the claim and `SCHEMA_VERSION` for usability.
  - `markTried(userId: string, now: Date): Promise<void>`.
  - `seenAt(userId: string): Promise<Date | null>`.

- [ ] **Step 1: Write the failing policy tests** in `public-policy.test.ts`: `canStartRefresh(2500, 2500)` true; `canStartRefresh(2499, 5000)` false; `canStartRefresh(5000, 2499)` false; `canStartRefresh(5000, null)` true; `fromGitHubProxy("github-camo (7d8e4e)")` true; `fromGitHubProxy(null)`, `fromGitHubProxy("Mozilla/5.0")`, `fromGitHubProxy("GitHub-Camo")` false.
- [ ] **Step 2: Run on the dev box** `bun test apps/web/src/server/public-policy.test.ts`. Expected: FAIL, `canStartRefresh` is not exported.
- [ ] **Step 3: Add the constants and the two functions** to `public-policy.ts`, each with a one-line comment on why (spec sections 2 and 4a).
- [ ] **Step 4: Run the same test.** Expected: PASS.
- [ ] **Step 5: Add the two columns** to `users` in `schema.ts`, each with a one-line comment (what it records, spec section 1). Generate on the dev box: `bun run --filter @wyg/web db:generate`. Expected: a new `0009_*.sql` with two `ALTER TABLE "users" ADD COLUMN` lines and nothing else. Copy the generated files back to the laptop (`rsync -a wyg-dev:projects/wrapyourgit/apps/web/drizzle/ apps/web/drizzle/`).
- [ ] **Step 6: Write the failing query test** in `apps/web/src/server/readme-store.test.ts`, the way `public-recaps.test.ts` checks SQL: build the query with an exported `pickRefreshQuery(now: Date)` (a Drizzle select on a `drizzle()` instance with no connection) and render it with `new PgDialect().sqlToQuery(query.getSQL())`. Assert the SQL text contains `readme_seen_at" >`, `readme_refresh_tried_at`, `not like '~%'` (or the equivalent placeholder filter), `not exists` with `hidden_accounts`, `schema_version`, `fetching_since`, `order by` with `fetched_at" asc nulls first` then `readme_seen_at" desc`, and `limit`; and that the params include `now - 30 days`, `now - 20 hours` and `SCHEMA_VERSION`. Run it on the dev box. Expected: FAIL, module not found.
- [ ] **Step 7: Write `readme-store.ts`** with the five functions above; `pickRefresh` runs `pickRefreshQuery(now)`: `users` left join `public_recaps` on `github_id`, the conditions of spec section 3, `not exists` on `hidden_accounts`, `order by public_recaps.fetched_at asc nulls first, users.readme_seen_at desc`, `limit 1`. Run the test. Expected: PASS.
- [ ] **Step 8: Typecheck and lint on the dev box.** `bun run typecheck && bun run lint`. Expected: exit 0.
- [ ] **Step 9: Commit** `feat(web): columns and store for README sightings and refreshes`.

### Task 2: The image path reads by id and marks sightings

**Files:**

- Modify: `apps/web/src/server/readme-images.ts`
- Modify: `apps/web/src/server/public-recaps.ts` (export `usable` as `usableStored`, and `dbStore.read`/`isHidden` through a small export)
- Test: `apps/web/src/server/readme-images.test.ts` (rewrite on the seam; the `mock.module("./public-recaps")` goes)

**Interfaces:**

- Consumes: `findSignedIn`, `markSeen` (Task 1); `canServeStale`, `fromGitHubProxy` (Task 1, `public-policy.ts`); `PublicStore["read"]`, `PublicStore["isHidden"]`.
- Produces: `interface ReadmeDeps { findSignedIn; markSeen; read(githubId: number); isHidden(githubId: number): Promise<boolean>; now(): Date }` and `readmeImageWith(deps: ReadmeDeps, kind: ReadmeImage, login: string, request: Request): Promise<Response>`. `readmeImage(kind, login, request)` keeps its signature and calls `readmeImageWith(defaultReadmeDeps, …)`, so the six route files do not change.

- [ ] **Step 1: Write the failing tests** in `readme-images.test.ts`, with a fake `ReadmeDeps` (no `mock.module` of `public-recaps`):
  - `a login that never signed in draws the neutral image and reads no recap` (the fake's `read` is never called; body contains `See the 2026 recap`).
  - `a placeholder login (~123) draws the neutral image` (the fake `findSignedIn` returns null for it, as the store does; assert `read` not called).
  - `a signed-in account's stored recap is read by github id and drawn` (fake `findSignedIn` returns `{ id: "u1", githubId: 42 }`; assert `read` was called with `42`; body contains `>1,284<` from `sampleRecap`).
  - `the login is matched whatever its case` (request `HabibiAhmada`, fake matches case-insensitively, data drawn).
  - `GitHub's image proxy marks the account as seen; a browser and a missing User-Agent do not` (three requests; `markSeen` called once, with `"u1"`).
  - `a failing markSeen still serves the image` (`markSeen` rejects; status 200 with data).
  - `a recap older than seven days, of an old schema version, or hidden draws the neutral image` (three cases).
  - Keep the existing cache-header and neutral-image tests, rewritten on the seam.
- [ ] **Step 2: Run on the dev box** `bun test apps/web/src/server/readme-images.test.ts`. Expected: FAIL, `readmeImageWith` is not exported.
- [ ] **Step 3: Implement `readmeImageWith`** per spec section 2: `isValidLogin`, then `findSignedIn`; if found and `fromGitHubProxy(request.headers.get("user-agent"))`, `markSeen(id, now)` with its error caught and logged through `errorSummary`; then `read(githubId)`, served only when usable, `canServeStale(fetchedAt, now)` and not hidden. Drop the `loadPublicRecap` and `clientKey` imports. Update the doc comment above it (images carry data only for signed-in accounts, ADR-0037).
- [ ] **Step 4: Run the test.** Expected: PASS.
- [ ] **Step 5: Run the whole web suite in both file orders that broke before** (`bun test ./src/server/readme-images.test.ts ./src/server/public-recaps.test.ts` and reversed, from `apps/web`). Expected: 0 fail.
- [ ] **Step 6: Commit** `feat(web): README images only for signed-in accounts, read by GitHub id`.

### Task 3: The refresh function

**Files:**

- Modify: `apps/web/src/server/public-recaps.ts`
- Test: `apps/web/src/server/public-recaps.test.ts` (new `describe("refreshPublicRecapWith")`)

**Interfaces:**

- Consumes: `PublicDeps`, `fetchAndBuild`, `usable`, `isCurrent` (same file); `canStartRefresh` (Task 1).
- Produces: `type RefreshResult = "refreshed" | "fresh" | "renamed" | "hidden" | "skipped" | "busy" | "error"` and `refreshPublicRecapWith(deps: PublicDeps, account: { githubId: number; login: string }): Promise<RefreshResult>`, plus `refreshPublicRecap(account)` bound to `defaultDeps`.

Behaviour, in order (spec section 4):

1. `deps.lookup(account.login)`; not `kind: "user"`, or `id !== account.githubId`: `"renamed"` (no claim, no fetch).
2. `store.isHidden(githubId)`: `"hidden"`.
3. Stored row usable and `isCurrent`: `"fresh"`.
4. `!canStartRefresh(remaining, restRemaining)`: `"busy"`.
5. `store.claim(githubId, lookup.login)` null: `"skipped"` (never `waitForOtherFetch`).
6. `fetchAndBuild`; hidden again: release, `"hidden"`; else `store.save`, `"refreshed"`. Any error: release the claim, `"busy"` when `isRateLimited(error)`, else `"error"` (logged with `errorSummary`).

It never calls `admitLookup`, `readByLogin`, `missedAt` or `releaseLogin`.

- [ ] **Step 1: Write the failing tests** with the file's existing fake deps: one test per outcome above (`renamed` for a missing account and for another id; `hidden`; `fresh`; `busy` at `remaining: 2499` while a stored recap two days old exists, proving no stand-in; `skipped` when `claim` returns null, asserting `fetchYear` not called and no sleep; `hidden` after the fetch with `save` not called and `release` called; `refreshed` with `save` called once; `error` and `busy` from a thrown error, with `release` called), plus `never asks admitLookup`.
- [ ] **Step 2: Run on the dev box** `bun test apps/web/src/server/public-recaps.test.ts`. Expected: FAIL, `refreshPublicRecapWith` is not exported.
- [ ] **Step 3: Implement** in `public-recaps.ts`, below `loadPublicRecapWith`, with a doc comment that says why it differs from the visitor path (identity by id, no stand-in, no waiting, no client limit).
- [ ] **Step 4: Run the test.** Expected: PASS, and the file's existing tests unchanged.
- [ ] **Step 5: Commit** `feat(web): refresh a public recap for a signed-in account`.

### Task 4: The refresh endpoint

**Files:**

- Create: `apps/web/src/server/readme-refresh.ts`
- Create: `apps/web/src/app/api/internal/refresh-public/route.ts`
- Test: `apps/web/src/server/readme-refresh.test.ts`

**Interfaces:**

- Consumes: `pickRefresh`, `markTried` (Task 1); `refreshPublicRecap`, `RefreshResult` (Task 3).
- Produces:
  - `bearerMatches(header: string | null, secret: string | undefined): boolean`: false when `secret` is unset or empty, when the header is missing, not `Bearer <token>`, or the token is empty; otherwise a constant-time compare (`crypto.timingSafeEqual` on equal-length buffers; unequal lengths are false).
  - `runRefresh(deps: { pick(now: Date); markTried(userId: string, now: Date); refresh(account: { githubId: number; login: string }): Promise<RefreshResult>; now(): Date }): Promise<{ done: boolean; result?: RefreshResult }>`: no account: `{ done: true }`; else `markTried` before `refresh`, then `{ done: result === "busy", result }`.
  - `route.ts`: `export const maxDuration = 300;` `export async function POST(request: Request)`: `bearerMatches(request.headers.get("authorization"), process.env.REFRESH_SECRET)` false: `new Response(null, { status: 404 })`; else `Response.json(await runRefresh(defaultRefreshDeps))`. No `GET` export, so other methods get Next's 405.

- [ ] **Step 1: Write the failing tests:** `bearerMatches` false for an unset secret, an empty secret with `Bearer `, a missing header, `Basic x`, a wrong token, a token of another length; true for the right one. `runRefresh`: `{ done: true }` with `refresh` not called when nothing is picked; `markTried` called before `refresh` (record call order); `{ done: false, result: "refreshed" }`; `{ done: true, result: "busy" }`; `{ done: false, result: "renamed" }`.
- [ ] **Step 2: Run on the dev box** `bun test apps/web/src/server/readme-refresh.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement `readme-refresh.ts` and `route.ts`.**
- [ ] **Step 4: Run the test.** Expected: PASS.
- [ ] **Step 5: Smoke on the dev box** with the dev server running and `REFRESH_SECRET=dev-secret` in `apps/web/.env.local`: `curl -s -o /dev/null -w '%{http_code}' -X POST localhost:3000/api/internal/refresh-public` prints `404`; with `-H 'Authorization: Bearer dev-secret'` it prints `200` and a JSON body with `done`.
- [ ] **Step 6: Commit** `feat(web): an internal endpoint that refreshes one README account`.

### Task 5: The nightly workflow and the deployment guide

**Files:**

- Create: `.github/workflows/refresh-readme.yml`
- Modify: `docs/deployment/guide.md` (env var table and a "README refresh" note under "Backups and monitoring")

**Interfaces:**

- Consumes: `POST https://wrapyourgit.com/api/internal/refresh-public` with `Authorization: Bearer ${{ secrets.REFRESH_SECRET }}` (Task 4).

- [ ] **Step 1: Write the workflow** following `backup.yml`'s shape: a header comment (what it does, why one account per call, the floor), `on: schedule: cron "0 20 * * *"` and `workflow_dispatch`, `concurrency: { group: refresh-readme, cancel-in-progress: false }`, `permissions: contents: none`, one job `refresh` with `environment: refresh`, `runs-on: ubuntu-latest`, `timeout-minutes: 60`, and a bash step: loop at most 30 times, `curl -sS --max-time 310 -X POST -H "Authorization: Bearer $REFRESH_SECRET" -w '\n%{http_code}'`, exit non-zero on a status other than 200, print the `result` field, break when `done` is true (parse with `jq`).
- [ ] **Step 2: Lint the workflow** on the dev box if `actionlint` is available (`actionlint .github/workflows/refresh-readme.yml`); otherwise check it parses: `bunx js-yaml .github/workflows/refresh-readme.yml >/dev/null`. Expected: no output, exit 0.
- [ ] **Step 3: Document** in the deployment guide: `REFRESH_SECRET` (Vercel, Production only; `openssl rand -hex 32`), the GitHub environment `refresh` limited to `main` with the same secret, and how to run it by hand (`gh workflow run refresh-readme.yml`).
- [ ] **Step 4: Commit** `ci: refresh README accounts' public recaps every night`.

### Task 6: The dashboard line and the privacy page

**Files:**

- Create: `apps/web/src/badge/seen.ts`
- Test: `apps/web/src/badge/seen.test.ts`
- Modify: `apps/web/src/app/dashboard/page.tsx` (load `seenAt(user.id)` with the other reads, pass it on)
- Modify: `apps/web/src/app/dashboard/readme-images.tsx` (prop `seenAt: string | null`, one line under the snippet)
- Modify: `apps/web/src/app/privacy/page.tsx`

**Interfaces:**

- Consumes: `seenAt` (Task 1).
- Produces: `seenLine(seenAt: Date | null, locale?: string): string`.

Exact copy (spec section 6):

- seen: `Shown on GitHub, last on ${date}`, where `date` is `new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" })` of `seenAt` (no time).
- never: `Not shown on GitHub yet. Add the snippet to your profile README; it can take an hour to appear.`

- [ ] **Step 1: Write the failing tests:** `seenLine(null)` equals the never line; `seenLine(new Date("2026-12-02T08:00:00Z"), "en-GB")` equals `Shown on GitHub, last on 2 Dec`.
- [ ] **Step 2: Run on the dev box.** Expected: FAIL, module not found.
- [ ] **Step 3: Implement `seenLine`; pass `seenAt?.toISOString() ?? null` from the page; render `seenLine(seenAt ? new Date(seenAt) : null)` in `ReadmeImages` as a `<p>` in the muted text style the section already uses.** Load `antislop:antislop`, `antislop:antislop-human`, `antislop:antislop-ui` first (CLAUDE.md); the line is text only, no new control.
- [ ] **Step 4: Privacy page:** in the list of what is stored for a signed-in account, add one entry: when GitHub last showed one of your README images, used to keep your images' numbers fresh; deleted with your account.
- [ ] **Step 5: Run the test, typecheck, lint on the dev box.** Expected: PASS, exit 0.
- [ ] **Step 6: Check in the preview** (`preview_start` `web`): signed in, the dashboard shows the never line; set `readme_seen_at` for the account in the dev database and reload: the seen line; no console errors.
- [ ] **Step 7: Commit** `feat(web): show on the dashboard when GitHub last showed your README image`.

### Task 7: ADR-0037 and the records

**Files:**

- Create: `docs/architecture/decisions/0037-readme-images-for-signed-in-accounts.md`
- Modify: `docs/architecture/decisions/0035-a-readme-badge-from-the-stored-public-recap.md` (status line)
- Modify: `docs/analytics/metrics.md:125` (the README images paragraph: signed-in accounts only, read by id)
- Modify: `AGENTS.md` rule 6 only if it names who gets README images (check; change nothing otherwise)

- [ ] **Step 1: Write ADR-0037** in the repo's ADR shape (Status, Date 2026-12-02, Supersedes; Context; Decision; Alternatives considered; Consequences), from the spec: signed-in only, read by id, camo sightings, nightly refresh with its floor and cap, the three ways of learning usage and why the first, and the consequence for never-signed-in READMEs.
- [ ] **Step 2: ADR-0035 status:** "Item 2's scope (any username) and the consequence that an unvisited badge falls back to neutral are superseded by [0037](0037-readme-images-for-signed-in-accounts.md) (2026-12-02)."
- [ ] **Step 3: Update `metrics.md:125`.**
- [ ] **Step 4: Full check on the dev box:** `bun run typecheck && bun test && bun run lint`. Expected: exit 0, 0 fail.
- [ ] **Step 5: Commit** `docs: ADR-0037, README images for signed-in accounts`.
