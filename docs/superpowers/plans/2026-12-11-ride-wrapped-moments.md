# Ride as Wrapped moments: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the ride into 18 Wrapped-style stops: new derived values in analytics, a new stop list with skip rules, a large headline layer over the 3D scene, and the soundtrack on `/recap/ride`; then one new 3D scene per stop.

**Architecture:** Analytics computes four new values into a `moments` object on `RecapData` (schema v6). The video package replaces `STOP_KINDS` with the 18 kinds, decides per recap which stops show (`stopShows`), writes each stop's words (`headlineFor`), and draws them on a screen-space layer (`<Headline>`) timed from the frame like the letter's sheet (`headlineBeat`). Stops without a new scene yet draw a plain platform, so the whole ride plays from PR B on.

**Tech Stack:** TypeScript strict, zod, Remotion, canvas 2D, bun test, Biome.

**Spec:** [docs/superpowers/specs/2026-12-11-ride-wrapped-moments-design.md](../specs/2026-12-11-ride-wrapped-moments-design.md)

## Global Constraints

- Every command (`bun test`, typecheck, lint, stills, renders) runs on wyg-dev, never on the laptop. Sync the working tree first (`rsync -a --exclude node_modules --exclude .next --exclude .git ./ wyg-dev:~/projects/wrapyourgit/`), then `ssh wyg-dev 'cd ~/projects/wrapyourgit && <command>'`. "Run:" lines below are the part inside the quotes.
- PRs target `dev`. One issue and branch per PR (`gh issue develop N --name <type>/<N>-<slug> --base dev --checkout`), Conventional Commits, English, no AI attribution, merge with `gh pr merge N --merge --delete-branch` after green CI.
- Schema first: a value is in `recap.ts`, defined in `docs/analytics/metrics.md`, computed in `packages/analytics` with a test, before it is rendered.
- Unavailable ≠ 0: a stop whose data is missing or zero is skipped, never shown as 0.
- Public scope (`meta.scope === "public"`) never shows hours or the private count.
- Scenes and the headline animate only from the frame; no CSS transitions, no `Date.now()`, no `Math.random()`.
- Nothing pops, bursts, falls or flies; things grow from the ground or are lowered in, lights may turn on. The camera keeps one glide.
- Headline text is at least 4% of the frame's short side (`readable.test.ts` HEADLINE) in all four formats.
- Copy: second person, one sentence, no em dash, no hype words; counts through `formatCount`.
- Before the first edit to `Headline.tsx` or any scene: load `antislop:antislop`, `antislop:antislop-human`, `antislop:antislop-ui`; run `modern-web-guidance` (search, then retrieve) for text over imagery.
- Before declaring a PR done: `bun run typecheck && bun test && bun run lint` green on wyg-dev.

## Review Focus

1. A thin year (a few contributions, no streak, no PRs, no stars, no previous year) must still give a ride that starts with the welcome and ends with the finish, with nothing between that reads 0. Test in Task 3 (`edgeRecaps` cases).
2. A public recap must not show the hours stop, the private stop, or any hour in a headline. Test in Task 3 and Task 2.
3. A provisional recap (not final, `periodEnd` in November) must not claim a full year: the active-days line and the growth line name the span. Test in Task 4.
4. Interactive mode: the headline stays up while the train rests through its rest loops, not only for the video's hold. Test in Task 5.
5. Very long names (a 39-character login, a long repo name, "Open sourcer") must fit the 9x16 frame without clipping and still meet the 4% bar. Test in Task 5.

---

## PR A: the moments (analytics)

Issue: "Compute the ride's moments: first day, favourite weekday, commit peak, growth". Branch `feat/<N>-recap-moments`.

> Ruling: the spec orders the framework PR first; the analytics PR comes first here, because the framework's headlines read `moments` and would otherwise need throwaway computations in the video package. Cost if wrong: none to the maintainer; the ride still plays from PR B.

### Task 1: schema v6 with `moments`

**Files:**

- Modify: `packages/schema/src/recap.ts` (add `moments`, bump `SCHEMA_VERSION` to 6)
- Modify: `docs/analytics/metrics.md` (new section "Moments")
- Modify: `packages/video/src/fixtures/sample-recap.ts`, `packages/video/src/fixtures/edge-recaps.ts`, `apps/web/src/badge/samples.ts`, and any other `RecapData` literal the typechecker names
- Test: `packages/schema/src/recap.test.ts` (create if absent)

**Interfaces:**

- Produces:

  ```ts
  export const PARTS_OF_DAY = ["morning", "afternoon", "evening", "night"] as const;
  export type PartOfDay = (typeof PARTS_OF_DAY)[number];
  // inside recapDataSchema:
  moments: z.object({
    firstDay: isoDate.nullable(),
    favoriteWeekday: z.number().int().min(0).max(6).nullable(), // 0 = Sunday
    commitPeak: metric(z.object({ part: z.enum(PARTS_OF_DAY), share: z.number().min(0).max(1) })),
    growth: metric(z.object({ percent: z.number().int(), versus: z.number().int(), through: isoDate })),
  }),
  ```

  `growth.versus` is last year's number, `growth.through` is `previousYear.sameSpan.through`.

- [ ] **Step 1: Write the failing test** `recapDataSchema accepts moments and rejects a weekday of 7`: parse `sampleRecap` (with the new fields filled: `firstDay: "2026-01-02"`, `favoriteWeekday: 2`, `commitPeak: { status: "unavailable", reason: "Not computed in fixture" }`, `growth: { status: "ok", estimated: false, value: { percent: 25, versus: 1031, through: "2025-12-31" } }`) and expect success; the same with `favoriteWeekday: 7` expects failure; `SCHEMA_VERSION` is 6.
- [ ] **Step 2: Run it, expect FAIL.** Run: `bun test packages/schema` — Expected: FAIL (no `moments` in schema).
- [ ] **Step 3: Add the schema, bump the version, fill every fixture** with the values above (sample) and values derived by hand for each edge fixture (null / unavailable where the fixture has no activity). Write the metrics.md section: each field's rule exactly as in Task 2, and that `commitPeak` is always estimated and never public.
- [ ] **Step 4: Run** `bun run typecheck && bun test packages/schema` — Expected: PASS, typecheck clean.
- [ ] **Step 5: Commit** `feat(schema): add the ride's moments to the recap (v6)`.

### Task 2: compute the moments

**Files:**

- Create: `packages/analytics/src/moments.ts`, `packages/analytics/src/moments.test.ts`
- Modify: `packages/analytics/src/recap.ts` (fill `moments` in `buildRecap`), `packages/analytics/src/index.ts` (export), `packages/analytics/src/public.ts` (`toPublicRecap` sets `moments.commitPeak` unavailable with `NOT_SHARED_PUBLICLY`)
- Test: `packages/analytics/src/public.test.ts`

**Interfaces:**

- Produces (all pure):

  ```ts
  firstDay(calendar: readonly CalendarDay[]): string | null
  favoriteWeekday(weekday: readonly number[]): number | null
  commitPeak(hourly: RecapData["contributions"]["hourly"]): RecapData["moments"]["commitPeak"]
  growth(total: number, previous: RecapData["previousYear"]): RecapData["moments"]["growth"]
  ```
- Rules: `firstDay` = earliest date with count > 0. `favoriteWeekday` = index of the largest bucket, ties to the lowest index, null when all are 0. `commitPeak` buckets hours `night` 22–4, `morning` 5–11, `afternoon` 12–16, `evening` 17–21; `share` = bucket / all sampled; ties in the order night, evening, afternoon, morning; unavailable when `hourly` is or all are 0; always `estimated: true`. `growth.percent` = `Math.round((total - last) / last * 100)` with `last = previousYear.value.sameSpan.contributions`; unavailable when `previousYear` is or `last` is 0; carries `previousYear`'s `estimated`.

- [ ] **Step 1: Write failing tests** in `moments.test.ts`:
  - `firstDay` of `[{date:"2026-01-01",count:0},{date:"2026-01-02",count:3}]` is `"2026-01-02"`; all zero is `null`.
  - `favoriteWeekday([90,220,240,230,210,190,104])` is `2`; `[0,5,5,0,0,0,0]` is `1`; all zero is `null`.
  - `commitPeak` of hours with 30 at 23:00 and 10 at 09:00 is `{status:"ok", estimated:true, value:{part:"night", share:0.75}}`; unavailable input stays unavailable.
  - `growth(1284, ok(sameSpan 1031, through "2025-12-31"))` is `{percent:25, versus:1031, through:"2025-12-31"}`; last 0 is unavailable; a drop `growth(900, …1031)` is `-13`.
  - In `public.test.ts`: `toPublicRecap(sample with commitPeak ok).moments.commitPeak.status` is `"unavailable"`.
- [ ] **Step 2: Run** `bun test packages/analytics` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** the four functions in `moments.ts`, call them in `buildRecap` (after `contributions` and `previousYear` are known), and strip `commitPeak` in `toPublicRecap`.
- [ ] **Step 4: Run** `bun run typecheck && bun test packages/analytics && bun run lint` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(analytics): compute first day, favourite weekday, commit peak and growth`. Open the PR (summary, how to test, `Closes #N`), self-review comment, merge to `dev` after green CI.

---

## PR B: the framework (stop list, headlines, music)

Issue: "Ride framework for Wrapped moments: 18 stops, headline layer, soundtrack on the dev page". Branch `feat/<N>-ride-moments-framework`, from `dev` after PR A.

### Task 3: the 18 stops and their skip rules

**Files:**

- Modify: `packages/video/src/world/stops.ts` (`STOP_KINDS`, `buildStops`, new `stopShows`), `packages/video/src/world/ride/stops.ts` (`RIDE_KINDS`, `NO_PLAZA`, drop the `city` special case), `packages/video/src/world/sound.ts` (`arrivalSound`), `packages/video/src/copy.ts` (`STOP_TITLES`), `packages/video/src/world/ride/camera.ts`, `model.ts`, `timeline.ts` (remove the `city` branches; `busiest` → `busiest-day`), `packages/video/src/world/ride/stations/index.ts` (HEROES)
- Create: `packages/video/src/world/ride/stations/platform.ts` (the placeholder station)
- Modify tests: `world/stops.test.ts`, `world/sound.test.ts`, `ride/stops.test.ts`, `ride/model.test.ts`, `ride/timeline.test.ts`, `ride/readable.test.ts`, `ride/stations/stations.test.ts`, `ride/stations/scenery.test.ts`, `ride/frames.test.ts` (hashes), `apps/web/src/app/recap/controller.test.ts`

**Interfaces:**

- Produces:

  ```ts
  export const STOP_KINDS = [
    "hello", "first-day", "active-days", "streak", "busiest-month", "busiest-day",
    "weekday", "hours", "private", "languages", "top-repo", "starred", "stars",
    "reviews", "prs", "growth", "archetype", "letter", "closing",
  ] as const;
  export function stopShows(kind: StopKind, data: RecapData): boolean
  export const platform: Station // a plaza with a canopy and a name post, no numbers
  ```
- `stopShows` rules (spec table "Skip when"): `first-day` needs `moments.firstDay`; `active-days` > 0; `streak` days ≥ 2; `busiest-month`/`busiest-day` non-null; `weekday` needs `moments.favoriteWeekday`; `hours` needs `moments.commitPeak` ok with `share ≥ 0.4` and scope `full`; `private` needs `privateCount` ok and > 0 and scope `full`; `languages`, `top-repo` non-empty; `starred` ok and count > 0; `stars` `starsGained` ok and > 0; `reviews` > 0; `prs` `prsMerged` ok and > 0; `growth` ok; `archetype` non-null; `hello`, `closing` always; `letter` keeps its `options.letter` rule.
- `buildStops` keeps `first-day` and `closing` anchored to their real plots and `hello` at the start; every other stop is `fixed` (spread between anchors), including `busiest-day`, so plots never decrease. Stops failing `stopShows` are left out before plots are assigned.
- Old station files (`city`, `rhythm`, `projects`, `community`, `engineering`, `versus`, `private`, `busiest`, `firstDay`, `languages`, `archetype`) stay on disk for now but leave HEROES; every kind maps to `platform` except `hello`, `letter` and `closing`, which keep their stations until their scene PRs. Their tests that describe removed kinds are deleted with this task.

- [ ] **Step 1: Write failing tests** in `world/stops.test.ts`:
  - `buildStops(sampleRecap, city).map(s => s.kind)` (letter on, one page) equals the 19-entry list above minus `hours` (sample has no hourly).
  - For each `edgeRecaps` entry: the first kind is `"hello"`, the last is `"closing"`, and no stop is in the list whose `stopShows` is false.
  - `stopShows("hours", { ...sample, meta: {...sample.meta, scope: "public"}, moments: {...sample.moments, commitPeak: ok({part:"night", share:0.6})} })` is `false`; with scope `full` it is `true`; with `share: 0.39` it is `false`.
  - `stopShows("private", toPublicRecap(sample))` is `false`.
  - Plots are non-decreasing along the list.
  - In `sound.test.ts`: every kind in `STOP_KINDS` has an arrival sound (`arrivalSound(kind) !== null`), mapped: hello→hello, first-day→sprout, active-days→chug, streak→flag, busiest-month→flag, busiest-day→firework, weekday→chug, hours→twinkle, private→lock, languages→bloom, top-repo→crate, starred→twinkle, stars→twinkle, reviews→landing, prs→crate, growth→seesaw, archetype→spotlight, letter→page, closing→firework.
- [ ] **Step 2: Run** `bun test packages/video/src/world` — Expected: FAIL.
- [ ] **Step 3: Implement** the list, `stopShows`, the `buildStops` change, `platform`, the sound map, `STOP_TITLES` (one short title per kind, as the spec's "Stop" column), and remove every `"city"` branch in `camera.ts`, `model.ts`, `timeline.ts`, `ride/stops.ts`. `HERO_TAGS` gains `"platform-canopy"`.
- [ ] **Step 4: Update** the listed tests to the new kinds (delete cases for removed kinds), regenerate `frames.test.ts` hashes deliberately, then run `bun run typecheck && bun test && bun run lint` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(video): the ride's 18 moments and when each one shows`.

### Task 4: the words of each stop

**Files:**

- Create: `packages/video/src/world/ride/headlines.ts`, `headlines.test.ts`

**Interfaces:**

- Consumes: `stopShows`, `STOP_KINDS` (Task 3); `formatCount` (`theme.ts`), `formatDay`/`WEEKDAYS` (`world/fade.ts`), `ARCHETYPE_LABELS` (`copy.ts`).
- Produces:

  ```ts
  export type Headline = { kicker: string; big: string; line: string; estimated: boolean; accent: string };
  export function headlineFor(stop: Stop, data: RecapData): Headline | null // null for "letter"
  ```
- Exact copy (sample values in brackets; `Y` = `meta.year`, `span` = "Jan to {Mon} {Y}" when not final):

  | kind          | kicker                                                      | big                                                | line                                                                                                     |
  | ------------- | ----------------------------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
  | hello         | `Welcome back`                                              | `@{login}`                                         | `Let's ride through your {Y}.`                                                                           |
  | first-day     | `It all started on`                                         | `{formatDay(firstDay)}` [Jan 2]                    | `Your first contribution of {Y}.`                                                                        |
  | active-days   | `Days you showed up`                                        | `{n}` [186]                                        | final: `Out of {days in year} days in {Y}.`; else `Out of {days so far} days so far.`                    |
  | streak        | `Your longest streak`                                       | `{n} days`                                         | `In a row, {start} to {end}.`                                                                            |
  | busiest-month | `Your busiest month`                                        | `{Month}`                                          | `{n} contributions.`                                                                                     |
  | busiest-day   | `Your biggest day`                                          | `{date}`                                           | `{n} contributions in one day.`                                                                          |
  | weekday       | `Your favourite day`                                        | `{Weekday}`                                        | `{n} contributions landed on {Weekday}s.`                                                                |
  | hours         | `Your commits peaked`                                       | `in the {part}` / `at night`                       | `{share}% of sampled commits.` (estimated)                                                               |
  | private       | `Behind the scenes`                                         | `{n}`                                              | `Contributions nobody else could see.`                                                                   |
  | languages     | `You spoke`                                                 | `{top.name}`                                       | `{round(share*100)}% of your code.`                                                                      |
  | top-repo      | `Your top repository`                                       | `{repo name without owner}`                        | `{n} commits` + (`, {stars} stars` if > 0) + `.`                                                         |
  | starred       | `Repos you loved`                                           | `{n} starred`                                      | `Most of them {top language}.` (omit if no languages: `Your corner of GitHub.`)                          |
  | stars         | `Stars earned`                                              | `{n}`                                              | `New stars this year. People noticed.`                                                                   |
  | reviews       | `Helping others`                                            | `{n} reviews`                                      | `You had their back.`                                                                                    |
  | prs           | `Pull requests merged`                                      | `{n}`                                              | externalRepos > 0: `Your work reached {k} other people's repos.`; else `Shipped and merged.`             |
  | growth        | `Compared with {Y-1}` (not final: `Compared with {span-1}`) | ≥ +5: `+{p}%`; within ±4: `Steady`; ≤ −5: `Calmer` | `More contributions than last time.` / `About the same as last time.` / `A quieter year than last time.` |
  | archetype     | `You are`                                                   | `{ARCHETYPE_LABELS[id]}`                           | `{identity.reasons[0]}`                                                                                  |
  | closing       | `That was your {Y}`                                         | `{total}`                                          | `Contributions, all yours.`                                                                              |

  `estimated` is true for `hours`, and wherever the source metric is `estimated` (stars, prs, starred, growth, private). `accent` is one colour per kind from the soft-look palette (`ride/palette.ts`), checked ≥ 4.5:1 against the scrim in Task 5.

- [ ] **Step 1: Write failing tests** `headlineFor gives the sample's words`: one `expect(headlineFor(stopOf(kind), sampleRecap)).toMatchObject({...})` per kind with the bracketed sample values, e.g. `streak` → `{ big: "24 days", line: "In a row, Jun 2 to Jun 25." }`, `growth` → `{ big: "+25%" }`, `prs` → `{ big: "51", line: "Your work reached 5 other people's repos." }`; a provisional recap (`isFinal:false`, `periodEnd:"2026-11-30"`) gives `active-days` line `Out of 334 days so far.` and growth kicker `Compared with Jan to Nov 2025`; growth 3% gives big `Steady`; no headline contains `—`.
- [ ] **Step 2: Run** `bun test packages/video/src/world/ride/headlines.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `headlineFor` with the table above.
- [ ] **Step 4: Run** the same — Expected: PASS.
- [ ] **Step 5: Commit** `feat(video): the words each ride moment says`.

### Task 5: the headline layer

**Files:**

- Create: `packages/video/src/world/ride/Headline.tsx`, `packages/video/src/world/ride/headline.ts` (beat and layout, pure), `headline.test.ts`
- Modify: `packages/video/src/world/ride/RideStory.tsx` (render `<Headline>` between the canvas and `Chrome`; update the component's doc comment, which says no text is laid over the scene), `packages/video/src/world/ride/readable.test.ts`

**Interfaces:**

- Consumes: `headlineFor` (Task 4); `RideModel.timeline` (`stopFrames`, `holdFrames`, `restFrames`, `moveFrames`).
- Produces:

  ```ts
  export type HeadlineBeat = { stop: number; opacity: number; rise: number } | null; // rise 0..1
  export function headlineBeat(model: RideModel, frame: number): HeadlineBeat
  export type HeadlineLayout = { kicker: number; big: number; line: number; top: number; left: number; width: number }; // px
  export function headlineLayout(size: { width: number; height: number }, headline: Headline): HeadlineLayout
  ```
- Timing: visible from `stopFrames[i] - round(0.3*fps)` to the end of the stop's rest (the hold in video; in interactive mode until the next move starts), fading in over 0.5 s and out over the first 0.4 s of the next move; `rise` eases the block up from 3% of the short side with `easeOutCubic`, no overshoot. None during the letter's stops.
- Layout: portrait puts the block in the top third, compact and landscape in the left 55%; `big` shrinks to fit `width` (`fitText`-style, `min(base, width / (0.58 * chars))`) but never below 4% of the short side, and wraps to two lines before shrinking under that. A scrim (a soft vertical fade of the sky colour at 70% behind the block) keeps contrast over any scene.

- [ ] **Step 1: Write failing tests** in `headline.test.ts`:
  - `headlineBeat` at `stopFrames[3]` has `opacity` 1 and `stop` 3; at `stopFrames[3] + holdFrames + 0.4*fps` it is null; at a letter page's frame it is null.
  - Interactive model (`mode: "interactive"`): at `stopFrames[3] + 5 * restFrames` (still resting) opacity is 1.
  - For each format in `VIDEO_FORMATS` and each kind, `headlineLayout(...).big / short ≥ 0.04` and `.kicker / short ≥ 0.022`, with a 39-character login and the repo name `"an-extremely-long-repository-name-here"`; the block's `left + width ≤ frame width`.
  - Contrast: each kind's `accent` and white text against the scrim colour are ≥ 4.5:1 (use the WCAG formula in a test helper).
  - In `readable.test.ts`: replace the per-station headline checks of removed stations with one check that every shown stop has a headline whose layout passes HEADLINE.
- [ ] **Step 2: Run** `bun test packages/video/src/world/ride` — Expected: FAIL.
- [ ] **Step 3: Implement** `headline.ts`, `Headline.tsx` (absolute-positioned divs, fonts from `theme.ts`, opacity and transform from the beat only), and mount it in `RideStory`.
- [ ] **Step 4: Run** `bun run typecheck && bun test && bun run lint`; render stills of stops 0, 3, 10 and 16 in all four formats (`bun scripts/ride-stills.ts <kind> <dir> --format <id>`) and look at them. Expected: tests PASS; text sharp, readable, inside the frame.
- [ ] **Step 5: Commit** `feat(video): a large headline over each ride moment`.

### Task 6: soundtrack on the dev page, story checks, PR

**Files:**

- Modify: `apps/web/src/app/recap/ride/ride-gate.tsx` (`PROPS.music: true`)
- Modify: `apps/web/src/app/recap/controller.test.ts` (new kinds), any web test the suite names

- [ ] **Step 1:** Set `music: true` in `ride-gate.tsx`'s `PROPS`.
- [ ] **Step 2: Run** `bun run typecheck && bun test && bun run lint` — Expected: PASS.
- [ ] **Step 3:** Start the `web` preview (`.claude/launch.json`), open `/recap/ride`, play: music audible, all stops present in order, headlines readable, no console errors. Open `/recap` signed in on wyg-dev: music still plays, headlines show in interactive mode. Render one 9x16 MP4 from the gate page; note its length and seconds per frame against today's (budget +15%).
- [ ] **Step 4: Commit** `fix(web): play the soundtrack on the ride's dev page`, open the PR with the stills, the MP4 length and timing, self-review comment, merge to `dev` after green CI and the maintainer's look.

---

## PR C…: one scene per stop (outline)

Each scene PR: its own issue and branch from `dev`; build the scene in `packages/video/src/world/ride/stations/<kind>.ts` from the spec table, replace `platform` for that kind in HEROES, add its tags to `HERO_TAGS` where the camera should frame it, delete the old station file it replaces with its tests, add `stations.test.ts` cases (the scene's parts scale with the data, caps hold, nothing drawn when the data's part is zero), update frame hashes, send stills in all four formats to the maintainer, merge to `dev` after their OK.

| PR  | Stop(s)       | Scene essentials                                                                                                                                   | Replaces            |
| --- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| C1  | hello         | platform at the edge of the town, avatar and name board, train lights up; camera comes down from above the town                                    | `hello.ts` board    |
| C2  | first-day     | dawn platform, first block on an empty foundation, open calendar page at the date                                                                  | `firstDay.ts`       |
| C3  | active-days   | 365 sleepers, active ones lit as the train passes (lit from frame and train position)                                                              | —                   |
| C4  | streak        | lamp posts, one per streak day (cap 60, headline carries the real number), lit in order                                                            | —                   |
| C5  | busiest-month | 12 stalls, height by month, the busiest with flags                                                                                                 | `busiest.ts` page   |
| C6  | busiest-day   | one tall bright building with banners in the town                                                                                                  | —                   |
| C7  | weekday       | seven wagons, the favourite one fullest and first                                                                                                  | `rhythm.ts`         |
| C8  | hours         | sky and window light set to the part of day; moon or sun                                                                                           | —                   |
| C9  | private       | dark tunnel with small nameless lamps                                                                                                              | `private.ts`        |
| C10 | languages     | tunnel bands in language colours, length by share                                                                                                  | `languages.ts`      |
| C11 | top-repo      | tower rising from the ground, name on roof sign, gold star; two smaller buildings                                                                  | `projects.ts`       |
| C12 | starred       | shop window with up to three starred repos' name signs                                                                                             | —                   |
| C13 | stars         | observatory, star lamps round the dome light in turn (cap 40)                                                                                      | `community.ts`      |
| C14 | reviews       | junction with signals turning green (cap 30)                                                                                                       | `engineering.ts`    |
| C15 | prs           | pier, bridges to islands (one per external repo, cap 8), crate on each quay, lamps light                                                           | —                   |
| C16 | growth        | grey last-year tower, this year's tower growing past or stopping below it                                                                          | `versus.ts`         |
| C17 | archetype     | Cell large in the archetype's look from `cast.ts`; new ADR superseding ADR-0039 item 4 for the ride only; drop `archetypeFigures` from `RideStory` | `archetype.ts`      |
| C18 | closing       | finish arch kept from PR #297, no podium, train passes under it                                                                                    | `closing.ts` podium |

Last scene PR also deletes `city.ts` and any station file no kind uses, and renders one MP4 per format with sound for the maintainer.
