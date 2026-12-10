# Dashboard redesign: editorial analytics, varied visuals, voxel icons

Date: 2026-12-10. Status: draft for the maintainer's approval.

## Intent

The signed-in dashboard (`apps/web/src/app/dashboard/page.tsx`) reads as a stack of identical
panels: every figure is a label and a number in the same box, languages and comparison are the
same horizontal bar. The maintainer wants it to feel like the user's own year at a glance:
a strong hierarchy (the year's total is the biggest thing on the page), a different visual for
each kind of data, and custom icons with real character instead of an icon library or emoji.

The story ride (`/<login>`) stays the "Wrapped" experience. The dashboard is the analytics
experience: explorable, dense where it helps, still personal. This redesign does not change the
story, the exports or any data.

Reference: the maintainer's mockup 1 (full width, no sidebar), shared as an image in the design
conversation and not stored in the repo: hero with avatar and archetype, a row of stat tiles,
contribution heatmap + languages donut, monthly area chart + year comparison, impact tiles + top
list + archetype card, and a closing "journey" band. It is a direction, not a pixel spec: the
section order and the forms below are binding; spacing, tile shapes and the band's styling are
the builder's within the tokens. As in the mockup, each panel title carries its voxel icon.

## Goals

- One clear hierarchy: hero → headline numbers → activity → languages → comparison → impact →
  starred → archetype → tools.
- Each data kind gets its own form: heatmap (calendar), donut (languages), area chart (monthly),
  two-bar + delta (year vs last year), tile grid (impact), ranked list (starred).
- Custom isometric voxel icons for every stat, built from `components/landing/iso.ts`
  (`boxPaths`, `paintOrder`, `TONES`), so they share the projection of the landing and the story.
- Every number stays correct and labelled (AGENTS.md core promise).

## Non-goals

- No new metrics, no schema change, no analytics change.
- No sidebar navigation, no year picker, no 6m/1y/2y range toggle: there is one edition and only
  this year's monthly series, so these would be controls with nothing behind them.
- No chart or icon library, no new dependency.
- Public pages (`/<login>`, OG images) are untouched.

## Anti-goals (fails even if it "works")

- A figure the data can't back: "Top Repositories" showing other people's starred repos as if
  they were the user's; a "+24%" without saying against what; a "2y" tab.
- Generic SaaS look: gradient-blob cards, glassmorphism, emoji, stock icon sets.
- Losing the tool: Sync, Play your story, file downloads, README images and Install private
  must all stay reachable.
- A heavy client bundle or layout shift: the page stays a server component.

## Constraints

- Next.js 16 App Router, server components, Tailwind 4 tokens from `globals.css`
  (`surface`, `line`, `muted`, `green`, `ramp-1..3`, `cell`, `overlay`).
- antislop Hard Gates (R-39 a11y, R-40 performance, R-41 hygiene): real buttons/links, focus
  states, pointer cursors, charts with text equivalents, `prefers-reduced-motion`, no CLS.
- Colour is never the only cue; series are labelled in text (as `compare.tsx` already does).
- All dev runs (dev server, typecheck, tests, lint, browser checks) happen on `wyg-dev`, viewed
  here through the `web` preview config (port 3000 forwarded). Nothing runs on the laptop.

## Approaches considered

1. **Hand-written SVG charts + voxel icons from `iso.ts` (chosen by the maintainer).** Server-
   rendered SVG for donut, area and comparison; one small client island for the area chart's
   month tooltip. Icons are pure functions over `boxPaths`, so they are testable with `bun test`.
   No dependency, near-zero JS, same visual family as landing and story. Cost: more chart code.
2. Chart library (e.g. Recharts) + static SVG icons. Free hover and animation, but client-only
   components, a large bundle, a generic look, and icons that can't follow tokens or be tested.
   Rejected.
3. Icons drawn in a design tool and exported. Inconsistent with the isometric projection used
   across the product. Rejected.

## Design

### Page structure (mockup 1, full width, `max-w-7xl`)

1. **Hero** (two columns on `lg`, stacked below): avatar with a green ring, name, `@login`,
   synced line (as today); actions Sync again + Play your story. Right: archetype card with the
   existing `Art` skin for the archetype, label and the first reason.
2. **Headline row**: six tiles: Contributions (lead, larger), Active days, Longest streak,
   Commits, Pull requests, Reviews. Each tile: voxel icon, figure, label, and when
   `previousYear` is `ok` a delta vs `previousYear.sameSpan` ("▲ 24%" with an accessible text
   "24% more than Jan 1–Dec 10, 2025"). The arrow is drawn as SVG, not a glyph. No delta when
   unavailable or last year was 0.
3. **Activity + Languages** (`lg`: 2fr / 1fr):
   - Contribution calendar: existing `CellField`, made dominant, with a callout naming the
     busiest month (`busiestMonth`) and busiest day.
   - Languages: SVG donut of `languages.top` (+ "Other" for the remainder), centre shows the top
     share and name, legend with percentages. Colours: GitHub language colour when present,
     else a ramp tone; legend text carries the meaning.
4. **Monthly trend + Year comparison** (`lg`: 2fr / 1fr):
   - Area chart of `contributions.monthly`, months up to `periodEnd` only, y-axis with 3 ticks,
     peak point labelled. Client island adds a hover/focus tooltip per month (keyboard
     reachable). Server-rendered table fallback in a `<details>` or `sr-only` for screen readers.
   - Year comparison: two columns (last year same span grey, this year green), big figures and
     the change. The existing detailed `YearComparison` rows move under it or into an expandable
     "All measures" so nothing is lost.
5. **Impact + Starred + Archetype** (three columns on `lg`):
   - Impact tiles: PRs opened (and merged if ok), Issues opened, Repositories contributed to,
     Private contributions (when ok and > 0), each with a voxel icon and delta.
   - Starred (title stays "Starred", meta "Repositories you starred in 2026"): ranked list, each
     row with the owner's avatar from `https://avatars.githubusercontent.com/<owner>?s=40`
     (host already in `remotePatterns`), fixed 20 px box, lazy, empty `alt`; stars compact.
     (Builder's call, settled in design: real avatars make rows distinct; the dashboard is the
     owner's private page, so a private owner's avatar is fine here.)
   - Archetype detail: "Why <label>": runner-ups and all reasons, with the archetype voxel icon,
     no `Art`. (Builder's call, settled in design: the skin art appears once, in the hero, so
     there is one large image above the fold and none repeated.)
6. **Journey band**: one sentence built from real numbers ("From 5,421 to 6,687 contributions
   against the same span of 2025, and a 66-day streak.") with Play your story as the action.
   Sentence parts are dropped when their data is missing.
7. **Tools** (two columns): Download your story (ExportPanel), Put it in your README,
   Install private. Same components as today, new placement.

### Voxel icon set

- New module `apps/web/src/components/icons/voxel.ts` (pure: returns box lists) and
  `voxel-icon.tsx` (renders SVG with `paintOrder` + `boxPaths`, `viewBox` fitted to bounds,
  `aria-hidden`, sized by `className`).
- Icons: contributions (stacked cube grid rising), active-days (calendar slab with lit cells),
  streak (staircase of rising columns, top one lit), commits (chain of three cubes on a rail),
  pull-request (two towers joined by a bridge), reviews (two blocks facing, one lit "eye" pane),
  issues (block with a lit pane ring), repositories (shelf of boxes), private (block with a
  padlock-shaped pane), languages, activity trend, comparison, starred, archetype, download.
- Tones from `TONES` (lit/mid/low/faint/dark); the edge hairline off for small sizes.
- Tests: each icon returns non-intersecting boxes (`intersects`) and renders a non-empty path.

### Motion

- Server-rendered, so no entrance animations beyond the existing `RevealTransition`. Optional:
  donut and area stroke draw-in via CSS, disabled under `prefers-reduced-motion`. Never animate
  numbers counting up (a wrong intermediate number is still a wrong number on screen).

## Left to the builder

- Exact spacing, type scale and tile sizes within the tokens.
- How the detailed comparison rows are tucked away (details vs. second panel).
- Breakpoints for tiles (2 / 3 / 6 columns).
- Icon shapes beyond the descriptions above, as long as they read at 24–40 px.
