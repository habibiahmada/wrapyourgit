import type { RecapData } from "@wyg/schema";
import { sampleRecap } from "./sample-recap";

/** Edge cases every scene must survive (scene-system rule 6). Fake data, not real accounts. */

/** A year with no activity: zero counts, no streak, no busiest month, no languages. */
export const emptyRecap: RecapData = {
  ...sampleRecap,
  profile: { ...sampleRecap.profile, login: "quiet-year" },
  contributions: {
    ...sampleRecap.contributions,
    total: 0,
    commits: 0,
    activeDays: 0,
    longestStreak: { days: 0, start: null, end: null },
    busiestMonth: null,
    busiestDay: null,
    monthly: Array(12).fill(0),
    weekday: Array(7).fill(0),
    calendar: sampleRecap.contributions.calendar.map((day) => ({ ...day, count: 0 })),
  },
  languages: { top: [], distinctCount: 0 },
  repositories: { ownedTotal: 0, contributedTo: 0, createdThisYear: 0, top: [] },
  community: {
    totalStars: 0,
    starsGained: { status: "unavailable", reason: "GitHub did not allow reading star history" },
    totalForks: 0,
    forksGained: { status: "ok", value: 0, estimated: false },
    mostStarred: null,
    mostStarredNew: null,
    mostForked: null,
  },
  engineering: {
    prsOpened: 0,
    prsMerged: { status: "ok", value: 0, estimated: false },
    issuesOpened: 0,
    issuesClosed: { status: "ok", value: 0, estimated: false },
    reviews: 0,
    externalRepos: 0,
  },
  previousYear: { status: "unavailable", reason: "Last year could not be read from GitHub" },
  moments: {
    firstDay: null,
    favoriteWeekday: null,
    commitPeak: {
      status: "unavailable",
      reason: "No commits found on default branches of top repos",
    },
    growth: { status: "unavailable", reason: "Last year could not be read from GitHub" },
  },
  identity: { archetype: null, scores: {}, reasons: [] },
};

/** Long login and language names, five languages and a five-digit total. */
export const busyRecap: RecapData = {
  ...sampleRecap,
  profile: { ...sampleRecap.profile, login: "a-very-long-github-login-name" },
  contributions: {
    ...sampleRecap.contributions,
    total: 48_211,
    activeDays: 365,
    longestStreak: { days: 365, start: "2026-01-01", end: "2026-12-31" },
  },
  languages: {
    top: [
      { name: "Jupyter Notebook", color: null, share: 0.38 },
      { name: "Vim Script", color: null, share: 0.24 },
      { name: "TypeScript", color: null, share: 0.2 },
      { name: "Dockerfile", color: null, share: 0.12 },
      { name: "Shell", color: null, share: 0.006 },
    ],
    distinctCount: 9,
  },
  repositories: {
    ...sampleRecap.repositories,
    top: sampleRecap.repositories.top.map((repo, index) =>
      index === 0
        ? {
            ...repo,
            nameWithOwner:
              "a-very-long-github-login-name/an-extremely-long-repository-name-for-testing",
            commits: 4_812,
          }
        : repo,
    ),
  },
  community: {
    ...sampleRecap.community,
    totalStars: 18_420,
    starsGained: { status: "ok", value: 12_906, estimated: true },
  },
  engineering: {
    prsOpened: 1_204,
    prsMerged: { status: "ok", value: 1_011, estimated: true },
    issuesOpened: 340,
    issuesClosed: { status: "unavailable", reason: "GitHub returned no details" },
    reviews: 2_877,
    externalRepos: 64,
  },
  // 48,211 against last year's 1,031.
  moments: {
    ...sampleRecap.moments,
    growth: {
      status: "ok",
      estimated: false,
      value: { percent: 4576, versus: 1031, through: "2025-12-31" },
    },
  },
  identity: {
    archetype: "collaborator",
    scores: { collaborator: 0.99 },
    reasons: ["2,877 pull request reviews", "1,204 pull requests to other people's repositories"],
  },
};

const PROVISIONAL_END = "2026-11-09";
const provisionalCalendar = sampleRecap.contributions.calendar.filter(
  (day) => day.date <= PROVISIONAL_END,
);
// Earliest day with the highest count, the same rule as analytics' busiestDay.
const provisionalBusiest = provisionalCalendar.reduce((best, day) =>
  day.count > best.count ? day : best,
);

const provisionalTotal = provisionalCalendar.reduce((sum, day) => sum + day.count, 0);

/** A year still running: the period ends Nov 9, later days are not in the calendar yet. */
export const provisionalRecap: RecapData = {
  ...sampleRecap,
  meta: { ...sampleRecap.meta, isFinal: false, periodEnd: PROVISIONAL_END },
  contributions: {
    ...sampleRecap.contributions,
    total: provisionalTotal,
    activeDays: provisionalCalendar.filter((day) => day.count > 0).length,
    busiestDay: { date: provisionalBusiest.date, count: provisionalBusiest.count },
    calendar: provisionalCalendar,
  },
  // Last year over the same span (Jan 1 to Nov 9), not the whole of it.
  previousYear:
    sampleRecap.previousYear.status === "ok"
      ? {
          ...sampleRecap.previousYear,
          value: {
            ...sampleRecap.previousYear.value,
            sameSpan: {
              ...sampleRecap.previousYear.value.sameSpan,
              through: "2025-11-09",
              contributions: 912,
            },
          },
        }
      : sampleRecap.previousYear,
  moments: {
    ...sampleRecap.moments,
    growth: {
      status: "ok",
      estimated: false,
      value: {
        percent: Math.round(((provisionalTotal - 912) / 912) * 100),
        versus: 912,
        through: "2025-11-09",
      },
    },
  },
};
