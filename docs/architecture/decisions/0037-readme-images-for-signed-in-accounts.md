# 0037. README images for signed-in accounts

- Status: Accepted
- Date: 2026-12-02
- Supersedes: item 2's scope (any username) and the unvisited-badge consequence of [0035](0035-a-readme-badge-from-the-stored-public-recap.md)

## Context

The README images (`badge.svg`, `card.svg`, `snake.svg`, and the `/u/<login>/` copies) read only the stored public recap and never ask GitHub (ADR-0035 item 2). A stored recap may stand in for seven days (`STALE_SERVE_MS`), and it is refreshed only when a person opens `/<login>` and passes the human check (ADR-0026). So a README nobody visits for a week showed the neutral image ("See the 2026 recap") until someone did. On 2026-12-02 the maintainer's own badge and card were neutral for this reason.

An image request cannot fetch to fix this: camo gives up after a few seconds and a public fetch takes 20 to 55 seconds. A refresh has to happen somewhere else, and it spends the shared public token, so it needs to know whom it is for. Refreshing every username that ever had a recap is not an option.

## Decision

1. **Only signed-in accounts get data in their README images.** The dashboard's README section is already the only place that offers the snippet. The image path finds the account by `lower(login)` in `users`; no row, or a placeholder login (`~...`, left behind by a rename), gets the neutral image with no store read and no GitHub call. The neutral image is the same for an unknown, never-signed-in, hidden or not-yet-fetched login, so it still says nothing about which. `/<login>` itself is unchanged: every username keeps a recap (ADR-0019).
2. **The stored recap is read by GitHub id**, `publicStore.read(githubId)`, never by login and never from GitHub. The login lookup returns the newest row under a name, which after a rename can belong to someone who never signed in. It is served only while it is usable (current `schema_version`), within the stale cap and not hidden; otherwise the neutral image. This replaces `loadPublicRecap(login, ..., false)` on this path.
3. **Usage is learned from camo.** A request whose `User-Agent` starts with `github-camo` sets `users.readme_seen_at`, at most once every 6 hours (best effort: a failed write is logged and the image still served). The dashboard previewing the images is not camo and does not count. The `User-Agent` can be spoofed, so anyone can mark a signed-in account as seen; the cost is bounded: it only queues that account for the capped nightly refresh above the floor, and the owner's dashboard may say "Shown on GitHub".
4. **A nightly job refreshes the accounts GitHub has shown.** `.github/workflows/refresh-readme.yml` runs at cron `0 20 * * *` (and on demand) and calls `POST /api/internal/refresh-public` up to 30 times, one account per call, because one fetch can take up to about 80 seconds and a function may run 300 (`maxDuration`). The call needs `Authorization: Bearer <REFRESH_SECRET>` and is a 404 otherwise, so the route does not advertise itself; a GET answers 405. The response carries the result kind only, no login or numbers.
5. **Which account.** The oldest first among accounts seen in the last 30 days, not hidden, not tried in the last 20 hours, whose public recap is missing, on another schema version or older than 20 hours, and not being fetched right now. The endpoint sets `users.readme_refresh_tried_at` before asking GitHub, so a run never picks one account twice and a failing account waits one night. Twenty hours, not twelve, so a daily run finds yesterday's refreshes due again while a recap a visitor refreshed this morning is skipped.
6. **The refresh is its own function**, `refreshPublicRecapWith`, built from the pieces the visitor path uses, so the visitor path is untouched. It differs on purpose:
   - Identity by GitHub id: the login lookup must return the account's own id, otherwise it fetches nothing and reports `renamed`. The owner's next sign-in writes the current login back.
   - No stand-in and no waiting: another fetch holding the claim is `skipped` at once; GitHub short on quota or rate-limiting is `busy`, never a stored recap.
   - No per-client limit: it is not a visitor, and the run's cap bounds it.
   - Hidden is checked before the fetch and again before saving.
7. **A floor of its own.** It starts a fetch only while both counters (GraphQL and REST) show at least `REFRESH_FLOOR` = 2,500, half of the public token's 5,000 an hour. Below that it reports `busy`, the run stops on that or on any non-200, and the next night continues. Visitors keep their own floor of 300 (`QUOTA_FLOOR`, `REST_FLOOR`), so a refresh run cannot push them to "busy". An unknown REST counter does not block, as for visitors.
8. **The owner sees it.** The dashboard shows "Shown on GitHub, last on 2 Dec" (en-GB, UTC, formatted on the server, no time of day), or that it has not been shown yet. The value is the owner's own and never on a public page. `/privacy` lists it, and it goes with the account.

## Alternatives considered

How to learn who uses the images:

- **Camo sightings** (chosen). It measures images really shown on GitHub, costs no API call and asks nothing of the owner. A profile nobody views stops being marked, which is fine: nobody looks at its image.
- **A dashboard switch** ("keep my README images fresh"). Explicit, but it says nothing about whether an image is placed, and owners forget to turn it on or off.
- **Reading the profile README through the API** and looking for the site's address. Exact for that one README, but it misses other repositories and URL shapes, and spends the shared token.

And:

- **Fetch inside the image request.** Ruled out by camo's timeout, and it would let anyone spend the token with usernames in image tags (ADR-0035).
- **One long job inside Vercel.** The function time limit rules it out; one account per call, driven from GitHub Actions like the backup, fits.
- **A floor of 300, like visitors.** The nightly run would then drain the token to where a visitor gets "busy". Half is left to them.

## Consequences

- READMEs of accounts that never signed in show the neutral image from this release on, even where they showed numbers before. Their owners can sign in to bring them back.
- Each image request for a signed-in account adds one indexed read of `users`, and at most one write every 6 hours.
- The nightly job spends up to 30 public fetches of the shared token, only above its floor. A run takes about 10 to 40 minutes; accounts not reached wait for the next night, oldest first.
- Numbers on an image are about a day behind GitHub, plus the hour camo and the edge keep it.
- An account renamed on GitHub stops refreshing until its owner signs in again; a reused login never shows another person's numbers on a signed-in account's image.
- The deployment guide lists `REFRESH_SECRET` (Vercel, production) and the `refresh` environment secret in GitHub.
