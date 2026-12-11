# Dashboard Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the signed-in dashboard as an editorial analytics page (mockup 1) with a distinct visual per data kind and custom isometric voxel icons.

**Architecture:** Pure helpers (`figures.ts`, `voxel.ts`) do every calculation and are unit-tested; server components render SVG from them; one client island adds the trend chart's tooltip. `page.tsx` only fetches and composes sections.

**Tech Stack:** Next.js 16 App Router (server components), React 19, Tailwind 4 tokens, hand-written SVG, `bun:test`.

**Spec:** `docs/superpowers/specs/2026-12-10-dashboard-redesign-design.md`

## Global Constraints

- No new dependency, no schema or analytics change; public pages untouched.
- Every delta compares with `previousYear.value.sameSpan` and says so in accessible text; none when `previousYear` is unavailable or the old value is 0.
- No sidebar, no year picker, no 6m/1y/2y toggle, no count-up numbers.
- Starred keeps the title "Starred"; never "Top repositories".
- Archetype `Art` appears once (hero). Below-the-fold card is "Why <label>" without `Art`.
- Colours only from `globals.css` tokens or `TONES`/`EDGE` in `components/landing/iso.ts`; colour is never the only cue.
- antislop Hard Gates R-39/R-40/R-41: real `<a>`/`<button>`, focus-visible, pointer cursor, `prefers-reduced-motion`, fixed media sizes, no console errors.
- Every run (bun test, typecheck, lint, dev server, browser) happens on `wyg-dev`; the laptop only edits, `git`, `gh`. Sync: push the branch, then `ssh wyg-dev "cd ~/projects/wrapyourgit && git fetch && git checkout <branch> && git pull"`.

## Review Focus

- A brand-new account: `contributions.total = 0`, empty `languages.top`, `starred` unavailable: every section shows its empty text, no NaN, no empty SVG (test in Task 2, check in Task 5).
- A provisional recap (`isFinal = false`, `periodEnd` in June): trend chart draws only Jan–Jun, not zeros for later months (test in Task 2).
- `previousYear` unavailable: tiles and journey line render without deltas or "From X to Y" (test in Task 2).
- Language shares summing to ~1 already: no "Other" slice of 0 or negative (test in Task 2).
- A 360 px phone: tiles wrap 2 per row, donut and chart don't overflow (check in Task 5).

---

### Task 0: Issue and branch

- [ ] Confirm `gh auth status` shows `habibiahmada`; create issue "feat(web): editorial dashboard with varied visuals and voxel icons" (`--assignee @me`, existing label such as `enhancement`/`web` from `gh label list`), criteria = spec goals.
- [ ] `git checkout main && git pull`, then `gh issue develop N --name feat/N-dashboard-redesign --base main --checkout`.
- [ ] Commit the spec and this plan: `docs: add dashboard redesign spec and plan`.

### Task 1: Voxel icon set

**Files:** Create `apps/web/src/components/icons/voxel.ts`, `voxel.test.ts`, `voxel-icon.tsx`.

**Interfaces:**

- Produces: `type VoxelIconId = "contributions" | "active-days" | "streak" | "commits" | "pull-requests" | "reviews" | "issues" | "repositories" | "private" | "languages" | "activity" | "compare" | "starred" | "archetype" | "download" | "readme"`; `VOXEL_ICONS: Record<VoxelIconId, Box[]>`; `VoxelIcon({ id, className }: { id: VoxelIconId; className?: string })` (decorative, `aria-hidden`).
- Consumes: `Box`, `TONES`, `intersects`, `viewBoxOf` from `components/landing/iso.ts`; `IsoArt` from `components/landing/iso-art.tsx`.

- [ ] **Step 1: Failing test** `voxel.test.ts`: for every id: `boxes.length >= 2`; no pair `intersects`; at least one box uses `TONES.lit`; every box has `edge: false` (icons are 24–40 px). And `Object.keys(VOXEL_ICONS).length === 16`.
- [ ] **Step 2: Run on wyg-dev** `bun test apps/web/src/components/icons` → FAIL (module missing).
- [ ] **Step 3: Implement** the shapes from the spec ("Voxel icon set") on a grid of at most 4×4×4 units; `VoxelIcon` = `<IsoArt boxes viewBox={viewBoxOf(boxes, [], 0.2)} className />`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(web): add isometric voxel icon set`.

### Task 2: Figures helpers

**Files:** Create `apps/web/src/app/dashboard/figures.ts`, `figures.test.ts`.

**Interfaces (produces):**

- `change(now: number, before: number | undefined): { pct: number; dir: "up" | "down" | "same" } | null` — null when `before` is undefined or 0; `pct` rounded, absolute.
- `lastYear(data: RecapData): PeriodTotals | null` — `sameSpan` when ok.
- `monthsCovered(data: RecapData): number` — 12 if `isFinal`, else month of `meta.periodEnd` (1–12).
- `donutSlices(top: RecapData["languages"]["top"], max = 4): { name: string; share: number; color: string }[]` — first `max` languages, plus `"Other"` when the remainder ≥ 0.005; colour falls back to `var(--color-ramp-3)`, Other uses `var(--color-muted)`.
- `trendPoints(monthly: number[], months: number, w: number, h: number): { x: number; y: number; count: number; month: number }[]` and `areaPath(points, h): { line: string; area: string }` — y scales to `niceMax(max)`.
- `niceMax(value: number): number` — next of 1/2/5×10ⁿ ≥ value, minimum 10.
- `journeyLine(data: RecapData): string` — e.g. "From 5,421 to 6,687 contributions against the same span of 2025, and a 66-day longest streak."; drops the "From…" clause when `lastYear` is null and the streak clause when `days < 2`; "No contributions yet in 2026." when total is 0.

- [ ] **Step 1: Failing tests** with a fixture built from `apps/web` test fixtures if one exists, else a minimal `RecapData` literal in the test:
  - `change(6687, 5421)` → `{ pct: 23, dir: "up" }`; `change(5, 0)` → `null`; `change(3, undefined)` → `null`; `change(9, 9)` → `{ pct: 0, dir: "same" }`.
  - `monthsCovered` with `isFinal: false, periodEnd: "2026-06-14"` → 6.
  - `donutSlices([{TS .78},{HTML .083},{PHP .051}])` → 4 slices, last `Other` ≈ 0.086; shares summing to 1 → no Other; `[]` → `[]`.
  - `trendPoints(monthly, 6, …)` → length 6; all zeros → every `y === h`, no NaN.
  - `niceMax(738)` → 1000; `niceMax(0)` → 10.
  - `journeyLine` with `previousYear` unavailable → no "From"; total 0 → the empty line.
- [ ] **Step 2: Run** `bun test apps/web/src/app/dashboard/figures.test.ts` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(web): add dashboard figure helpers`.

### Task 3: Section components

**Files:** Create in `apps/web/src/app/dashboard/sections/`: `panel.tsx`, `hero.tsx`, `stat-tiles.tsx`, `activity.tsx`, `languages-donut.tsx`, `trend-chart.tsx`, `trend-tooltip.tsx` (`"use client"`), `year-versus.tsx`, `impact.tsx`, `starred.tsx`, `archetype-why.tsx`, `journey.tsx`.

**Interfaces:**

- `Panel({ id, title, icon, meta?, className?, children })` — `icon: VoxelIconId` drawn at `size-7` before the `<h2>`.
- Every section takes `{ data: RecapData }`; `Hero` also `{ avatarUrl, login, syncedAt, retryAt }` (today's `PageHead` props); `Delta({ now, before, span })` exported from `stat-tiles.tsx`, arrow as inline SVG, sr text "23% more than the same span of 2025".
- `TrendTooltip({ points, labels })` wraps the server SVG; each month is a focusable `<button>` hit area (`aria-label="March: 738 contributions"`); tooltip shown on hover/focus; no motion under reduced motion.
- `YearVersus` shows two bars + big figures; the existing `YearComparison` goes inside a `<details>` "All measures".
- `Starred` avatar: `<Image src={`https://avatars.githubusercontent.com/${owner}?s=40`} width={20} height={20} alt="" loading="lazy" />`.
- Section rules from the spec "Page structure" items 1–7 apply verbatim (empty texts: reuse today's copy from `page.tsx`).

- [ ] **Step 1:** Build `Panel`, `Hero`, `StatTiles` (6 tiles, Contributions tile spans 2 columns on `sm` and uses `text-4xl`/`text-green`).
- [ ] **Step 2:** Build `Activity` (CellField + busiest-month/day callout) and `LanguagesDonut` (SVG `circle` strokes with `stroke-dasharray`, centre label, legend `<ul>`; empty → today's copy).
- [ ] **Step 3:** Build `TrendChart` (server SVG from `trendPoints`/`areaPath`, gradient fill from `--color-cell` to transparent, 3 y ticks, peak labelled, sr-only `<table>` of months) + `TrendTooltip`.
- [ ] **Step 4:** Build `YearVersus`, `Impact` (PRs opened + merged when ok, issues opened, `repositories.contributedTo`, private when ok and > 0, deltas where `sameSpan` has the measure), `Starred`, `ArchetypeWhy`, `Journey` (band with `journeyLine` + Play your story link).
- [ ] **Step 5:** On wyg-dev `bun run typecheck && bun run lint` → clean.
- [ ] **Step 6: Commit** one commit per two or three components, e.g. `feat(web): add dashboard hero and stat tiles`, `feat(web): add languages donut and monthly trend chart`, `feat(web): add impact, starred, archetype and journey sections`.

### Task 4: Compose the page

**Files:** Modify `apps/web/src/app/dashboard/page.tsx` (replace `Panel`, `PageHead`, `Overview`, `Calendar`, `Archetype`, `Languages`, `Starred` with the sections; keep `Dashboard` data loading, `Files`, `ReadmeImages`, `InstallPrivate`, `BLOCK_ALT`).

- [ ] **Step 1:** Order: Hero → StatTiles → grid `lg:grid-cols-[2fr_1fr]` (Activity | LanguagesDonut) → same grid (TrendChart | YearVersus) → `lg:grid-cols-3` (Impact | Starred | ArchetypeWhy) → Journey → `lg:grid-cols-2` tools (Files | ReadmeImages, InstallPrivate under Files). Update the file's top comment to describe the new structure.
- [ ] **Step 2:** On wyg-dev `bun run typecheck && bun test && bun run lint` → all pass.
- [ ] **Step 3: Commit** `feat(web): compose the editorial dashboard`.

### Task 5: Verify in the browser

- [ ] Start the preview with the `web` config (forwards wyg-dev :3000), sign in as the maintainer, open `/dashboard`.
- [ ] `read_console_messages` → no errors; `read_page` → each section's heading present, tooltip buttons have names.
- [ ] Screenshot desktop, then `resize_window` mobile (375) → no horizontal overflow (`document.documentElement.scrollWidth <= innerWidth`).
- [ ] Contrast check of muted text, delta green and donut legend on `surface` with the antislop contrast tool (≥ 4.5:1 text, ≥ 3:1 graphics).
- [ ] Fix, re-run Task 4 Step 2, commit `fix(web): …` per fix. Push; PR with `Closes #N` after the maintainer sees it.
