# README images for signed-in accounts, kept fresh

- Date: 2026-12-02
- Status: draft, for the maintainer's approval
- Touches: ADR-0035 (README badge, card and snake), the public recap store, the dashboard's README section

## Why

The README images (`/<login>/badge.svg`, `card.svg`, `snake.svg`, and the `/u/<login>/` copies) read only the stored public recap; they never ask GitHub (ADR-0035). A stored recap may stand in for seven days (`STALE_SERVE_MS`). It is refreshed only when a person opens `/<login>` and passes the human check. So a README whose owner nobody visits for a week shows the neutral image ("See the 2026 recap"), and stays that way until someone visits. On 2026-12-02 the maintainer's own badge and card were neutral for this reason.

The maintainer's decisions (2026-12-02):

1. **README images carry data only for accounts that have signed in to WrapYourGit.** The dashboard's README section is already the only place that offers them; now the images follow. Any other username gets the neutral image.
2. **Those accounts' public recaps are refreshed automatically**, so their images do not fall back to neutral.
3. **Who uses the images is learned from real image requests**: when GitHub's image proxy fetches an image for a signed-in account, the account is marked as seen. Refreshes go to accounts seen recently.

## Goals

- A signed-in account whose README image GitHub has shown within the last 30 days never gets the neutral image because its stored recap aged out.
- The numbers on such an image are at most about a day behind GitHub, plus the hour camo and the edge keep an image.
- The owner can see on the dashboard whether GitHub has shown their image, and when it last did.

## Non-goals

- Images for usernames that never signed in. They get the neutral image, even if a stored public recap exists. (The public recap page `/<login>` itself is unchanged: every username still has one, ADR-0019.)
- Counting images shown outside GitHub. Only GitHub's image proxy marks an account as seen.
- Refreshing the owner's private recap. The images are, and stay, the public recap.
- Real-time numbers.

## Anti-goals (a failure even if it works)

- An image request that makes the server ask GitHub. Images stay read-only (ADR-0035 item 2).
- A refresh that spends the shared public token below its floor (`QUOTA_FLOOR`, `REST_FLOOR`) or competes with visitors for it.
- Opening the dashboard (which previews the images) counting as "shown on GitHub".
- Anything public that reveals whether an account signed in, is hidden, or exists beyond what the neutral image already shows. Signed-in or not, the neutral image is the same.
- A refresh of a hidden account.

## Constraints

- Private data never goes public (AGENTS.md rule 6): refreshes use the public recap path and `GITHUB_PUBLIC_TOKEN`, never the owner's token.
- One public fetch takes 20 to 55 seconds, up to about 80 for a very busy account (ADR-0020, ADR-0026). Vercel Hobby limits how long one function may run, so one call refreshes at most one account.
- Migrations only add (deployment guide, "Database migrations"); Vercel runs them before each production build.
- GitHub Actions already runs a scheduled job (`.github/workflows/backup.yml`); a second one follows its pattern (schedule plus `workflow_dispatch`, a `concurrency` group, a GitHub environment that holds the secret, failure emails the owner).

## Approaches considered (how to learn who uses the images)

1. **Record real image requests** (chosen). When an image is served for a signed-in account and the request comes from GitHub's image proxy (`User-Agent` starting with `github-camo`), store the time on the account, at most once every six hours. It measures images actually shown on GitHub, costs no API calls and asks nothing of the owner. A profile nobody views stops being marked, which is acceptable: its image is not being looked at.
2. **A dashboard switch** ("Keep my README images fresh"). Explicit, but says nothing about whether an image is really placed, and owners forget to turn it on or off.
3. **Read the profile README through GitHub's API** and look for `wrapyourgit.com`. Exact for the profile README, but misses images in other repositories, spends the shared token, and breaks on other URL shapes.

For the refresh itself there is one sensible way: a scheduled job that asks the app to refresh one account per call, oldest first. Doing the fetches inside the image request is ruled out (anti-goal), and a single long job inside Vercel is ruled out by the function time limit.

## Design

### 1. Data

New migration (`0009_…`), additive, two columns on `users`:

- `readme_seen_at timestamptz null`: the last time GitHub's image proxy fetched one of this account's README images.
- `readme_refresh_tried_at timestamptz null`: when the scheduled refresh last tried this account, whatever came of it. It keeps one broken account from being picked again and again (see section 3).

### 2. The image routes (`server/readme-images.ts`)

For a valid login:

1. Find the signed-in account: `users` where `lower(login) = lower(requested)`. None (or a placeholder login starting with `~`, which a rename leaves behind, `server/auth.ts`): draw the neutral image and stop. No public-recap read, no GitHub call.
2. If the request's `User-Agent` starts with `github-camo`, mark the account as seen: one `UPDATE users SET readme_seen_at = now() WHERE id = $1 AND (readme_seen_at IS NULL OR readme_seen_at < now() - interval '6 hours')`. Best effort: a failure is logged and the image is still served.
3. Read the stored public recap **by the account's `github_id`**, not by login: `store.read(githubId)`. The login lookup (`readByLogin`) returns the newest row under a name, which after a rename can belong to someone else who never signed in. Serve it when it is usable (`schema_version` current), within the stale cap (`canServeStale`) and the account is not hidden; otherwise the neutral image. This replaces the call to `loadPublicRecap(login, …, false)`, which never fetched anyway, so the image path stays read-only.

The response headers and cache stay as they are (`public, max-age=3600, s-maxage=3600`). The neutral image is the same whether the login is unknown, never signed in, hidden or not fetched yet.

### 3. Picking the next account to refresh

One query returns at most one account:

- `users.readme_seen_at > now() - 30 days`,
- `users.login` not a placeholder (does not start with `~`),
- `readme_refresh_tried_at` null or older than 20 hours,
- not in `hidden_accounts` (by `github_id`),
- its `public_recaps` row (joined by `github_id`) is missing, has a different `schema_version`, or has `fetched_at < now() - 20 hours`,
- not currently being fetched (`fetching_since` null or older than `CLAIM_STALE_MS`),
- ordered by `fetched_at` (missing first), then `readme_seen_at` descending.

The endpoint sets `readme_refresh_tried_at = now()` on the picked account before it asks GitHub, so a run never picks the same account twice, and an account that fails (missing, error, renamed) waits until the next night. Twenty hours, not twelve: a daily run finds yesterday's refreshes due again, while a recap a visitor refreshed this morning is skipped.

### 4. The refresh endpoint

`POST /api/internal/refresh-public` (Node runtime, `maxDuration = 300`, the most Vercel Hobby allows with fluid compute):

- Requires `Authorization: Bearer <REFRESH_SECRET>` (new server env var, compared in constant time). Anything else: 404, so the route does not advertise itself.
- Picks one account (section 3). None: `200 { "done": true }`.
- Refreshes it with a **refresh function of its own** in `server/public-recaps.ts`, built from the pieces the visitor path already uses (`deps.lookup`, `store.isHidden`, `store.claim`, `fetchAndBuild`, `store.save`, `store.release`), so the tested visitor path does not change. It differs from the visitor path on purpose:
  - **Identity by id.** It looks the account up by `users.login` and goes on only if the result's `id` equals `users.github_id`. Missing, an organization, or another account's id means the login is stale (renamed on GitHub): it fetches nothing and reports `renamed`. The owner's next sign-in writes the current login back and the refresh picks it up again.
  - **No stand-in and no waiting.** If another request holds the fetch claim, it reports `skipped` at once instead of waiting up to `WAIT_MS`. If GitHub is below the floor (section 4a) or rate-limits, it reports `busy`, never a stored recap.
  - **No per-client limit.** It does not call `admitLookup`: the refresh is not a visitor, and the run's own cap (section 5) bounds it.
  - Hidden is checked before the fetch and again before saving, as the visitor path does.
- Returns `200 { "done": false, "result": "refreshed" | "fresh" | "renamed" | "hidden" | "skipped" | "error" }`, or `200 { "done": true, "result": "busy" }` so the run stops and tries again next night. The kind only, no login or numbers, so the workflow log shows progress without listing accounts.

### 4a. The refresh's own quota floor

The refresh leaves half of the shared public token to visitors (the maintainer's call, 2026-12-02). It starts a fetch only while GitHub reports at least half of the token's hourly allowance left, on both counters the visitor path checks (`account.remaining` for GraphQL and `account.restRemaining` for REST, as in `canStartFetch`): `REFRESH_FLOOR = 2500` for each, beside `QUOTA_FLOOR` and `REST_FLOOR` (300) in `public-policy.ts`, for a token with 5,000 an hour. Below it the refresh reports `busy` and the run stops; that night's remaining accounts wait for the next. Visitors keep their own floor of 300, so a refresh run can never push them to "busy".

### 5. The schedule (`.github/workflows/refresh-readme.yml`)

- `schedule: cron "0 20 * * *"` (03:00 in Jakarta, after the 02:30 backup) and `workflow_dispatch`.
- `concurrency: refresh-readme`, `cancel-in-progress: false`; `timeout-minutes: 60`; `permissions: contents: none`.
- Environment `refresh` (only `main` may use it) holding `REFRESH_SECRET`.
- A loop: call the endpoint, stop on `done: true`, an HTTP error, or after 30 calls. Each call has a 310 s `curl` timeout (`maxDuration` plus a margin). A failed run emails the owner, like the backup.

30 a night is a starting cap: one refresh is a lookup plus a fetch of 20 to 80 seconds, so a full run takes about 10 to 40 minutes, inside the 60-minute timeout. Accounts not reached wait for the next night, oldest first.

### 6. Dashboard

In the README section (`app/dashboard/readme-images.tsx`), one line under the snippet:

- seen: "Shown on GitHub, last on 2 Dec" (the date in the viewer's locale, no time: hours are not shown publicly, and this keeps it plain);
- never: "Not shown on GitHub yet. Add the snippet to your profile README; it can take an hour to appear."

The value is the signed-in owner's own; it is never on a public page.

### 7. Privacy page and docs

- `/privacy` lists what is stored about a signed-in account: add that the app stores when GitHub last showed their README image, and that it is deleted with the account.
- A new ADR (0037) supersedes ADR-0035 item 2's "any username" scope and its consequence "a badge whose recap nobody visits for seven days falls back to the neutral image", and moves "Only for signed-in owners" from rejected alternatives to the decision. ADR-0035 gets a status note.
- The deployment guide: the new env var `REFRESH_SECRET` (Vercel, production) and the `refresh` environment secret in GitHub.

## Consequences

- READMEs of accounts that never signed in show the neutral image from the day this ships, even when they showed numbers before. Their owners can sign in to bring them back.
- Each image request for a signed-in account adds one indexed read of `users`, and at most one write every six hours.
- A nightly job spends up to 30 public fetches of the shared token, only above its floor.
- An account renamed on GitHub stops refreshing until its owner signs in again: the lookup goes by login, and the refresh never fetches for an id other than the account's own. Its images move to the new login at that sign-in too (which updates `users.login`).
- The image path reads the stored recap by GitHub id, so a reused login never shows another person's numbers on a signed-in account's image.

## Left to the builder

- The exact names (the refresh function, the store methods for picking and marking, the route folder).
- How the dashboard reads `readme_seen_at` (the page already loads the user).
- Test layout: unit tests for the account selection (seen window, placeholder login, tried-at backoff, hidden, schema version, claim, ordering), the camo check and six-hour throttle, the neutral image for unknown, placeholder and never-signed-in logins, the read by id (a newer row under the same login belonging to another id is not served), the refresh function's outcomes (id mismatch, claim held, below the floor, hidden during the fetch), and the endpoint's auth and responses.

## Calls made in writing this (the maintainer may overrule)

- The image path reads by GitHub id instead of calling `loadPublicRecap` by login.
- The refresh is its own function, so the visitor path is untouched; it trusts a lookup only when the id matches, never waits for another fetch, and never stands in a stored recap.
- A `readme_refresh_tried_at` column gives a failed account a one-night backoff.
- `maxDuration` 300, a 310 s call timeout, and 30 accounts a night.
- The refresh floor is a fixed 2,500 on each counter, half of a 5,000-an-hour token; if the public token's allowance ever changes, the constant changes with it.
