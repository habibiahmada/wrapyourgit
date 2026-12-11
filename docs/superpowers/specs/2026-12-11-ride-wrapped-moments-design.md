# The ride as Wrapped moments

Status: draft, 2026-12-11. Approach chosen by the maintainer: 1 (a headline layer over new 3D scenes, built step by step). Supersedes phase 2 of [2026-12-11-ride-soft-look-design.md](2026-12-11-ride-soft-look-design.md) for everything after the painter.

## Why

The maintainer played the ride on dev after the soft-look stations landed and judged it, in their words:

1. the soundtrack is missing;
2. the stations are a mess: "replace" meant new stations, not the same ones reshaped;
3. the statistics do not land; they feel forced rather than flowing;
4. many old stations are still there;
5. most important: it does not feel like a Wrapped.

What "feels like Wrapped" means to them: statistics that are clear and entertaining; opening it should feel like nostalgia right away; many more moments of the year to be proud of; and the archetype must put the archetype's name and character first, not the buildings around it.

They also fixed two things during the conversation: the train and the 3D world stay (the WrapYourGit principle), and the opening is a welcome with no number at all.

## Goals

- The ride tells the year as a story of 18 stops: memories, habits, work, pride, then the archetype as the peak.
- Every stop has a new 3D scene that shows what its number means (a lamp per streak day, a stall per month), not a reshaped old station.
- Every stop says one thing in a large, clear headline: one number and one short sentence. Text is little but large.
- The archetype stop is the character: Cell in the archetype's look, large, with the archetype's name as the largest text on screen.
- The soundtrack plays on `/recap/ride` as it does in the real story.

## Non-goals

- WebGL, three.js, or a server render (ADR-0013, ADR-0016, ADR-0023 stay).
- Changing the camera's behaviour, the train, the soft-look painter, the four formats, or the soundtrack itself.
- Percentiles or rankings against other users ("top 1%"): no data for it.

## Anti-goals (a failure even if it works)

- A wrong or unlabelled number (AGENTS.md core promise). An estimated value is labelled.
- A stop that shows 0 or "unavailable" as if it were a fact: a stop whose data is missing or zero is skipped (rule 2, unavailable ≠ 0).
- Anything that pops, flies off, or swings the camera (memory: ride visual feedback). The camera keeps one glide.
- Private data on a public surface: no hours, no timezone, no private count in any public recap (AGENTS.md rule 6).
- Text that reads worse than today (`readable.test.ts` stays green, and gains the headline layer).
- Copy that sounds like a report ("Longest streak: 24") or like an ad ("Revolutionary year!").

## Constraints

- Deterministic scenes: animate only from the frame (scene-system rules). Branch on layout family, size relative to the frame.
- Schema first: every new derived value is added to `packages/schema/src/recap.ts`, defined in `docs/analytics/metrics.md`, computed in `packages/analytics` with a test, then rendered.
- All dev work, tests, stills and renders run on wyg-dev, never on the maintainer's laptop.
- Before the first edit to scene or overlay code: load `antislop:antislop`, `antislop:antislop-human`, `antislop:antislop-ui`, and run `modern-web-guidance` (search, then retrieve).
- PRs target `dev`; nothing goes to `main` until the maintainer says the update is done. One issue and branch per PR, Conventional Commits, English, no AI attribution.
- Round shapes only for trees, clouds, the moon, lamps' glow and stars; buildings, the train and Cell stay boxes (maintainer, 2026-12-10/11).

## Approaches considered

1. **A headline layer over new 3D scenes, built step by step (chosen).** The 3D scene is drawn by today's ride engine; the number and sentence are drawn on a separate screen-space layer in large type, so they stay sharp and the same size in every format and never tilt with the camera. One framework PR, then one PR per scene. Trade-off: the text sits a little outside the world.
2. Text inside the 3D world, on boards and billboards as today, only larger. More integrated, but it is the root of "not clear": text shrinks with perspective, is small in 9x16, and competes with the scene.
3. Everything in one PR. Same result as 1, but reviewable only at the end, and one rejected scene blocks all of it.

The maintainer asked for "the best way"; 1 was recommended for that reason.

## The 18 stops

In ride order. Sample numbers are from `sampleRecap`. "Skip" means the stop is left out of the ride for that recap.

| #   | Stop              | 3D scene                                                                                                                                  | Headline (sample)                                                                       | Data                                                                                            | Skip when                                            |
| --- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| 0   | Welcome           | camera glides over the year's town, then down to the platform; the train lights up; avatar and name on the platform board                 | "Welcome back, @octo-sample. Let's ride through your 2026."                             | profile, year                                                                                   | never; no number                                     |
| 1   | First day         | a small platform at dawn; the first block is set on an empty foundation; a large calendar open at the date                                | "Jan 2. Where it all started."                                                          | first day with a contribution (new)                                                             | no contribution                                      |
| 2   | Active days       | the rail runs over 365 sleepers; active days light up as the train passes                                                                 | "You showed up 186 days this year."                                                     | activeDays                                                                                      | 0                                                    |
| 3   | Streak            | a lane of lamp posts; one lamp lights per streak day, the last one brightest                                                              | "24 days in a row. Jun 2 to Jun 25."                                                    | longestStreak                                                                                   | under 2 days                                         |
| 4   | Busiest month     | twelve market stalls along the rail, height by the month's contributions; the month's stall tallest, with flags                           | "June was your month. 214 contributions."                                               | monthly, busiestMonth                                                                           | null                                                 |
| 5   | Busiest day       | one building in the town rises bright above the rest, banners hanging from it                                                             | "Jan 3. 8 contributions in one day."                                                    | busiestDay                                                                                      | null                                                 |
| 6   | Favourite weekday | seven wagons, the favourite day's wagon fullest and in front                                                                              | "Tuesday was your day."                                                                 | weekday → favourite weekday (new)                                                               | no contribution                                      |
| 7   | Favourite hour    | the sky turns to the favourite part of day: moon and lit windows at night, sun in the morning                                             | "Your commits peaked at night." + label "estimated from your top repos"                 | hourly → peak part of day for commits (new)                                                     | hourly unavailable; top part under 40%; public scope |
| 8   | Behind the scenes | the train enters a dark tunnel lit by small nameless lamps                                                                                | "210 contributions nobody else could see."                                              | privateCount                                                                                    | unavailable or 0; public scope                       |
| 9   | Languages         | a tunnel lined in language colours (GitHub's), each band's length by share, the largest first                                             | "You spoke TypeScript. 42% of your code."                                               | languages.top                                                                                   | empty                                                |
| 10  | Top repository    | one tower rises from the ground, the repo's name on its roof sign, a gold star on top; the next two as small buildings behind             | "trailmix. 312 commits, 211 stars."                                                     | repositories.top                                                                                | empty                                                |
| 11  | Repos you loved   | a shop window with the three most-starred repos the user starred, a name sign each                                                        | "You starred 42 repos. Rust caught your eye."                                           | starred                                                                                         | unavailable or 0                                     |
| 12  | Stars earned      | an observatory on a hill; star lamps around its dome light up one by one                                                                  | "128 new stars. People noticed."                                                        | starsGained                                                                                     | unavailable or 0                                     |
| 13  | Helping others    | the train waits at a junction; signals turn green one by one, one per review (capped, see below)                                          | "40 code reviews. You had their back."                                                  | engineering.reviews                                                                             | 0                                                    |
| 14  | PRs merged        | a pier; small bridges to neighbouring islands, one island per external repo, each with a crate already on its quay and a lamp that lights | "51 pull requests merged. Your work reached 5 other people's repos."                    | prsMerged, externalRepos (repos owned by others that got the user's commits or PRs, metrics.md) | prsMerged unavailable or 0                           |
| 15  | Growth            | a grey 2025 tower; the 2026 tower grows past it (or stops below it)                                                                       | "+25% more than 2025." / "About the same as 2025. Steady." / "A calmer year than 2025." | previousYear.sameSpan → growth (new)                                                            | unavailable; last year 0                             |
| 16  | Archetype         | Cell in the archetype's look (`archetypeRole()` in `cast.ts`: colour, gear, pose), large in the centre; no buildings around it            | "You are The Builder." + one reason                                                     | identity                                                                                        | archetype null                                       |
| 17  | Finish            | back in the town; the train passes the finish arch (kept from PR #297, without the podium); summary                                       | "That was your 2026." + total, archetype, active days, top repo                         | contributions.total and the above                                                               | never                                                |

The letter stays as it is today and comes between the archetype and the finish, as now _(builder's call: the spec before this one kept the letter unchanged, and the maintainer did not ask to move it)_.

Counts in scenes that would draw hundreds of objects are capped and the scene says so by its headline, never by fewer objects pretending to be the total (for example, signals for reviews show at most 30; the headline carries the real number). _(Builder's call, as with `GRAPH_CAP` today.)_

Motion in every scene follows the maintainer's standing rule: things grow from the ground or are lowered in as the train arrives, then rest; lights may turn on. Nothing pops, bursts, falls from the sky or flies away (so no fireworks, no falling stars, no crates dropping).

### Rulings from the builder check _(builder's calls, made from the conversation)_

- **Every scene is new.** The maintainer asked for new stations, not reshaped ones, so `first-day`, `busiest`, `languages`, `archetype` and `closing` are rebuilt too. The one part kept is the finish arch from PR #297, because the approved finish scene is a finish arch.
- **Archetype in the ride supersedes ADR-0039 item 4 for the ride only.** The ride's archetype stop stops drawing `skin-<id>.webp` and draws Cell large in the archetype's look. The landing, dashboard, share card and README card keep the Blender blocks. A new ADR records this in the archetype PR. The ride's `cell.ts` learns the per-archetype look from `cast.ts` (colour, gear, pose), which the baked art already defines.
- **Stop 14** reads `externalRepos` as what it is (repos owned by others that received the user's commits or PRs), so its sentence names repos, not merged PRs. No new GitHub fetch.
- **Stop 7** is about commits, not all contributions, because `hourly` counts commits in the top five repositories and is always estimated (metrics.md). The headline says "commits", carries the estimate label, and the stop is skipped unless one part of the day holds at least 40% of those commits, so "peaked" is never a stretch.
- **Stop 15** compares `previousYear.sameSpan`. When the recap is not final the sentence names the span ("than Jan to Nov 2025"). A change within ±5% reads "About the same as 2025. Steady." with no percentage; a drop reads "A calmer year than 2025." with no percentage; a rise of 5% or more shows the whole percent.
- **Length.** The maintainer chose 18 stops knowing the MP4 grows from about 1.8 to about 2.2 to 2.6 minutes. The framework PR reports each format's total length and phone export time; skipped stops shorten the ride for thin years. No other cap.
- **Scope.** The real story at `/recap` uses the same `RideStory`, `buildStops`, sounds and slide frames as `/recap/ride`, so the framework PR changes the user's story too: interactive mode (the train rests until the viewer moves on), the slide count and the PDF's pages. All of it lands on `dev` only.

## The headline layer

- A screen-space layer drawn on top of the ride canvas for the stop the train rests at: a small kicker line, one large number or name, one sentence. Sizes relative to the frame's short side, per layout family (portrait, compact, landscape). It must pass `readable.test.ts`'s headline bar (4% of the short side) with margin.
- It enters and leaves with the train's rest, from the frame (rise a few percent and fade in over about 0.5 s, fade out before the train leaves); no springs that overshoot, nothing that flies.
- A soft scrim behind the text keeps it readable over any scene (antislop-human: text over a busy image). Contrast is checked with the contrast tool in every stop's colour.
- Each stop owns its colour accent for the kicker and number; the scene keeps the soft-look palette.
- Copy rules: one sentence, second person, plain words, no em dash, no hype. Numbers formatted as today (`formatCount`). An estimated value carries "about".
- The old boards and signs that printed numbers inside the scenes go away in the new scenes; a scene may still carry a name (a repo's roof sign) where the name is part of the picture.

## New derived values (schema first)

All from data the recap already has; each gets a definition in `docs/analytics/metrics.md`, a field in `recap.ts`, a function and a test in `packages/analytics`:

- `contributions.firstDay`: the first calendar day of the period with a count above 0, or null.
- `contributions.favoriteWeekday`: index of the largest `weekday` bucket (ties: earliest in the week, Sunday first), or null if all zero.
- `contributions.commitPeak`: a `metric()` (always estimated, as `hourly` is) of the part of day with the most commits (`night` 22–5, `morning` 5–12, `afternoon` 12–17, `evening` 17–22) and that part's share, unavailable when `hourly` is. Bucketed so the headline makes no claim finer than the data supports. Never in a public recap.
- Growth: a percentage computed from `previousYear.sameSpan.contributions` and this period's total, rounded to a whole percent. Kept in analytics, not in the scene.

A schema change bumps `SCHEMA_VERSION` as the schema's rules require; stored recaps are recomputed as they are today on a version change. _(Builder's call: follow the existing migration path; read `packages/schema` before choosing.)_

## Soundtrack

`/recap/ride` passes `music: false` to `RideStory` (`apps/web/src/app/recap/ride/ride-gate.tsx`), so the dev page is silent while the real story plays music through `useMusic`. The framework PR turns music on for the dev page's Player and MP4 render, so the maintainer hears what users hear. Verify on wyg-dev that the real story at `/recap` still plays it.

## Order of work

1. **Framework PR:** the 18-stop list (`StopKind`, `RIDE_KINDS`, `buildStops`, sounds, the web player's chapter list and the landing's stop list), skip rules, the headline layer, the welcome stop, music on `/recap/ride`. Stops whose scene is not built yet show the headline over a plain platform, so the whole ride plays from the first PR.
2. **Analytics PR:** the new derived values, schema, metrics doc, tests.
3. **One PR per scene**, in ride order, each with stills in all four formats sent to the maintainer before merge.
4. Old station files are deleted in the PR that replaces them, with their tests: every station in `stations/` except the finish arch's parts, which move into the new finish scene.

## Checks

- `bun run typecheck && bun test && bun run lint` green on wyg-dev for every PR; frames hashes updated deliberately.
- `readable.test.ts` covers the headline layer for every stop in all four formats.
- Tests: skip rules (missing, zero, public scope), the derived values, the overlay's timing from the frame, and that a public recap has no hours or private stop.
- Stills of each stop in all four formats; one full MP4 per format played with sound before the last PR merges.
- Export time per frame no more than 15% slower than today on the sample 9x16.

## Left to the builder

- Exact scene proportions, colours within the soft-look palette, and Cell's poses.
- The kicker words for each stop, within the copy rules; the maintainer reviews them with each scene's stills.
- How the camera frames each new hero (`HERO_TAGS`), within the one-glide rule.
