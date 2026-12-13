import { describe, expect, test } from "bun:test";
import type { RecapData } from "@wyg/schema";
import { sampleRecap } from "../../fixtures/sample-recap";
import { buildCity } from "../city";
import { shortDay } from "../fade";
import { buildStops, STOP_KINDS, type Stop, type StopKind } from "../stops";
import { headlineFor } from "./headlines";

/** The sample with a clear night peak, so it has an hours stop too. */
const sample: RecapData = {
  ...sampleRecap,
  moments: {
    ...sampleRecap.moments,
    commitPeak: { status: "ok", estimated: true, value: { part: "night", share: 0.62 } },
  },
};

const stopOf = (kind: StopKind, data: RecapData = sample): Stop => {
  const stop = buildStops(data, buildCity(data)).find((s) => s.kind === kind);
  if (!stop) throw new Error(`no ${kind} stop`);
  return stop;
};
const words = (kind: StopKind, data: RecapData = sample) => headlineFor(stopOf(kind, data), data);

const withGrowth = (percent: number): RecapData => ({
  ...sample,
  moments: {
    ...sample.moments,
    growth: {
      status: "ok",
      estimated: false,
      value: { percent, versus: 100, through: "2025-12-31" },
    },
  },
});

const provisional: RecapData = {
  ...sample,
  meta: { ...sample.meta, periodEnd: "2026-11-30", isFinal: false },
  moments: {
    ...sample.moments,
    growth: {
      status: "ok",
      estimated: false,
      value: { percent: 25, versus: 900, through: "2025-11-30" },
    },
  },
};

describe("headlineFor gives the sample's words", () => {
  test("hello welcomes the login, with no number", () => {
    expect(words("hello")).toMatchObject({
      kicker: "Welcome back",
      big: "@octo-sample",
      line: "Let's ride through your 2026.",
    });
  });

  test("the first day, the days shown up and the streak", () => {
    expect(words("first-day")).toMatchObject({
      kicker: "It all started on",
      big: "Jan 2",
      line: "Your first contribution of 2026.",
    });
    expect(words("active-days")).toMatchObject({
      kicker: "Days you showed up",
      big: "186",
      line: "Out of 365 days in 2026.",
    });
    expect(words("streak")).toMatchObject({
      kicker: "Your longest streak",
      big: "24 days",
      line: "In a row, Jun 2 to Jun 25.",
    });
  });

  test("the busiest month, day and weekday", () => {
    expect(words("busiest-month")).toMatchObject({
      kicker: "Your busiest month",
      big: "June",
      line: "214 contributions.",
    });
    const day = sample.contributions.busiestDay;
    expect(words("busiest-day")).toMatchObject({
      kicker: "Your biggest day",
      big: shortDay(day?.date ?? ""),
      line: `${day?.count} contributions in one day.`,
    });
    expect(words("weekday")).toMatchObject({
      kicker: "Your favourite day",
      big: "Tuesday",
      line: "240 contributions landed on Tuesdays.",
    });
  });

  test("the hours are estimated, and night reads 'at night'", () => {
    expect(words("hours")).toMatchObject({
      kicker: "Your commits peaked",
      big: "at night",
      line: "62% of sampled commits.",
      estimated: true,
    });
    const morning: RecapData = {
      ...sample,
      moments: {
        ...sample.moments,
        commitPeak: { status: "ok", estimated: true, value: { part: "morning", share: 0.5 } },
      },
    };
    expect(words("hours", morning)?.big).toBe("in the morning");
  });

  test("private work, languages, the top repository and the starred ones", () => {
    expect(words("private")).toMatchObject({
      kicker: "Behind the scenes",
      big: "210",
      line: "Contributions nobody else could see.",
    });
    expect(words("languages")).toMatchObject({
      kicker: "You spoke",
      big: "TypeScript",
      line: "42% of your code.",
    });
    expect(words("top-repo")).toMatchObject({
      kicker: "Your top repository",
      big: "trailmix",
      line: "312 commits, 211 stars.",
    });
    expect(words("starred")).toMatchObject({
      kicker: "Repos you loved",
      big: "42 starred",
      // TypeScript is 14 of the 42: the most, not most of them.
      line: "TypeScript caught your eye.",
    });
  });

  test("stars, reviews, pull requests and growth", () => {
    expect(words("stars")).toMatchObject({
      kicker: "Stars earned",
      big: "128",
      line: "New stars this year. People noticed.",
    });
    expect(words("reviews")).toMatchObject({
      kicker: "Helping others",
      big: "40 reviews",
      line: "You had their back.",
    });
    expect(words("prs")).toMatchObject({
      kicker: "Pull requests merged",
      big: "51",
      line: "Your work reached 5 other people's repos.",
    });
    expect(words("growth")).toMatchObject({
      kicker: "Compared with 2025",
      big: "+25%",
      line: "More contributions than last time.",
    });
  });

  test("the archetype and the closing", () => {
    expect(words("archetype")).toMatchObject({
      kicker: "You are",
      big: "Builder",
      line: "1,204 commits to your own repositories",
    });
    expect(words("closing")).toMatchObject({
      kicker: "That was your 2026",
      big: "1,284",
      line: "Contributions, all yours.",
    });
  });
});

test("a public recap says so in its welcome", () => {
  const open: RecapData = { ...sample, meta: { ...sample.meta, scope: "public" } };
  expect(words("hello", open)?.line).toBe("Public GitHub activity only. Let's ride through 2026.");
});

test("the letter has no headline: its page is the words", () => {
  expect(words("letter")).toBeNull();
});

test("a provisional recap counts the days so far and names last year's span", () => {
  expect(words("active-days", provisional)?.line).toBe("Out of 334 days so far.");
  expect(words("growth", provisional)?.kicker).toBe("Compared with Jan to Nov 2025");
});

test("growth within 4% either way is steady, a drop of 5% or more is calmer", () => {
  expect(words("growth", withGrowth(3))).toMatchObject({
    big: "Steady",
    line: "About the same as last time.",
  });
  expect(words("growth", withGrowth(-4))?.big).toBe("Steady");
  expect(words("growth", withGrowth(5))?.big).toBe("+5%");
  expect(words("growth", withGrowth(-5))).toMatchObject({
    big: "Calmer",
    line: "A quieter year than last time.",
  });
});

test("a single other repository is said in the singular", () => {
  const one = { ...sample, engineering: { ...sample.engineering, externalRepos: 1 } };
  expect(words("prs", one)?.line).toBe("Your work reached 1 other person's repo.");
});

test("an estimated source makes an estimated headline", () => {
  const rough: RecapData = {
    ...sample,
    community: { ...sample.community, starsGained: { status: "ok", value: 9, estimated: true } },
  };
  expect(words("stars", rough)?.estimated).toBe(true);
  expect(words("stars")?.estimated).toBe(false);
});

test("an estimated number carries 'about', and a part of the day does not", () => {
  const rough: RecapData = {
    ...sample,
    community: { ...sample.community, starsGained: { status: "ok", value: 9, estimated: true } },
  };
  expect(words("stars", rough)?.big).toBe("about 9");
  expect(words("stars")?.big).toBe("128");
  expect(words("hours")?.big).toBe("at night");
});

test("no headline uses an em dash, and every one has an accent colour", () => {
  for (const kind of STOP_KINDS) {
    const h = words(kind);
    if (!h) continue;
    expect(`${h.kicker} ${h.big} ${h.line}`).not.toContain("—");
    expect(h.accent).toMatch(/^#[0-9a-f]{6}$/i);
  }
});

test("one of a thing is said in the singular", () => {
  const thin: RecapData = {
    ...sample,
    contributions: {
      ...sample.contributions,
      busiestMonth: { month: 3, count: 1 },
      busiestDay: { date: "2026-03-02", count: 1 },
      weekday: [0, 1, 0, 0, 0, 0, 0],
    },
    moments: { ...sample.moments, favoriteWeekday: 1 },
    repositories: {
      ...sample.repositories,
      top: sample.repositories.top.map((repo, i) =>
        i === 0 ? { ...repo, commits: 1, stars: 1 } : repo,
      ),
    },
    engineering: { ...sample.engineering, reviews: 1 },
  };
  expect(words("busiest-month", thin)?.line).toBe("1 contribution.");
  expect(words("busiest-day", thin)?.line).toBe("1 contribution in one day.");
  expect(words("weekday", thin)?.line).toBe("1 contribution landed on Mondays.");
  expect(words("top-repo", thin)?.line).toBe("1 commit, 1 star.");
  expect(words("reviews", thin)?.big).toBe("1 review");
});

test("'most of them' only when one language is more than half the starred repos", () => {
  const starred = (count: number, top: number): RecapData => ({
    ...sample,
    starred: {
      status: "ok",
      estimated: false,
      value: { count, top: [], languages: [{ name: "Rust", count: top }] },
    },
  });
  expect(words("starred", starred(42, 10))?.line).toBe("Rust caught your eye.");
  expect(words("starred", starred(10, 6))?.line).toBe("Most of them Rust.");
});
