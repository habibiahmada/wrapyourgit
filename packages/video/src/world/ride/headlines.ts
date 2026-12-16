import type { PartOfDay, RecapData } from "@wyg/schema";
import { ARCHETYPE_LABELS } from "../../copy";
import { formatCount } from "../../theme";
import { MONTHS, shortDay, WEEKDAYS } from "../fade";
import { PUBLIC_ONLY_LINE } from "../scenes/hello.model";
import type { Stop, StopKind } from "../stops";

/**
 * What a stop says over its scene (spec 2026-12-11-ride-wrapped-moments-design.md): a small
 * kicker, one big value, and a line that tells what the value means.
 */
export type Headline = {
  kicker: string;
  big: string;
  line: string;
  /** The value comes from estimated data, and the screen says so. */
  estimated: boolean;
  /** The big value's colour: light enough to read on the dark scrim. */
  accent: string;
};

/** One colour per moment, from the soft look's lights, so neighbouring stops differ. */
const ACCENTS: Record<StopKind, string> = {
  hello: "#7ee787",
  "first-day": "#7ee787",
  "active-days": "#56d364",
  streak: "#ffa657",
  "busiest-month": "#ffd866",
  "busiest-day": "#ff9b8f",
  weekday: "#d2a8ff",
  hours: "#9ecbff",
  private: "#ffd866",
  languages: "#7ee787",
  "top-repo": "#ffa657",
  starred: "#ff9bce",
  stars: "#ffd866",
  reviews: "#9ecbff",
  prs: "#d2a8ff",
  growth: "#56d364",
  archetype: "#ffd866",
  letter: "#f0f6fc",
  closing: "#7ee787",
};

const PART: Record<PartOfDay, string> = {
  morning: "in the morning",
  afternoon: "in the afternoon",
  evening: "in the evening",
  night: "at night",
};

/** Growth within this many percent either way is "Steady". */
const STEADY = 4;

/** Whole days from `start` to `end`, both counted. */
function daysBetween(start: string, end: string): number {
  return Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000) + 1;
}

/** "Jan to Nov 2025": the span a provisional recap covers, ending on `end`. */
function span(end: string): string {
  return `Jan to ${(MONTHS[Number(end.slice(5, 7)) - 1] ?? "").slice(0, 3)} ${end.slice(0, 4)}`;
}

/** "1 star", "211 stars": a count and its noun, singular for one. */
const count = (n: number, noun: string) => `${formatCount(n)} ${n === 1 ? noun : `${noun}s`}`;

/** The repository's own name, without its owner. */
const repoName = (nameWithOwner: string) => nameWithOwner.split("/").at(-1) ?? nameWithOwner;

/** The words over `stop`; null for the letter, whose page is its words, and for a stop with no value. */
export function headlineFor(stop: Stop, data: RecapData): Headline | null {
  const { meta, contributions: c, moments: m } = data;
  const year = meta.year;
  // An estimated number says so in words, not by colour alone (spec "The headline layer").
  const say = (kicker: string, big: string, line: string, estimated = false): Headline => ({
    kicker,
    big: estimated && /^[+\d]/.test(big) ? `about ${big}` : big,
    line,
    estimated,
    accent: ACCENTS[stop.kind],
  });

  switch (stop.kind) {
    case "hello":
      return say(
        "Welcome back",
        `@${data.profile.login}`,
        // A recap from public data only says so where it opens (AGENTS.md rule 6).
        meta.scope === "public"
          ? `${PUBLIC_ONLY_LINE}. Let's ride through ${year}.`
          : `Let's ride through your ${year}.`,
      );
    case "first-day":
      return m.firstDay === null
        ? null
        : say("It all started on", shortDay(m.firstDay), `Your first contribution of ${year}.`);
    case "active-days":
      return say(
        "Days you showed up",
        formatCount(c.activeDays),
        meta.isFinal
          ? `Out of ${daysBetween(meta.periodStart, `${year}-12-31`)} days in ${year}.`
          : `Out of ${daysBetween(meta.periodStart, meta.periodEnd)} days so far.`,
      );
    case "streak": {
      const { days, start, end } = c.longestStreak;
      if (start === null || end === null) return null;
      return say(
        "Your longest streak",
        `${formatCount(days)} days`,
        `In a row, ${shortDay(start)} to ${shortDay(end)}.`,
      );
    }
    case "busiest-month":
      return c.busiestMonth === null
        ? null
        : say(
            "Your busiest month",
            MONTHS[c.busiestMonth.month - 1] ?? "",
            `${count(c.busiestMonth.count, "contribution")}.`,
          );
    case "busiest-day":
      return c.busiestDay === null
        ? null
        : say(
            "Your biggest day",
            shortDay(c.busiestDay.date),
            `${count(c.busiestDay.count, "contribution")} in one day.`,
          );
    case "weekday": {
      if (m.favoriteWeekday === null) return null;
      const day = WEEKDAYS[m.favoriteWeekday] ?? "";
      const landed = c.weekday[m.favoriteWeekday] ?? 0;
      return say("Your favourite day", day, `${count(landed, "contribution")} landed on ${day}s.`);
    }
    case "hours":
      return m.commitPeak.status === "ok"
        ? say(
            "Your commits peaked",
            PART[m.commitPeak.value.part],
            `${Math.round(m.commitPeak.value.share * 100)}% of sampled commits.`,
            true,
          )
        : null;
    case "private":
      return c.privateCount.status === "ok"
        ? say(
            "Behind the scenes",
            formatCount(c.privateCount.value),
            "Contributions nobody else could see.",
            c.privateCount.estimated,
          )
        : null;
    case "languages": {
      const top = data.languages.top[0];
      return top
        ? say("You spoke", top.name, `${Math.round(top.share * 100)}% of your code.`)
        : null;
    }
    case "top-repo": {
      const top = data.repositories.top[0];
      if (!top) return null;
      const stars = top.stars > 0 ? `, ${count(top.stars, "star")}` : "";
      return say(
        "Your top repository",
        repoName(top.nameWithOwner),
        `${count(top.commits, "commit")}${stars}.`,
      );
    }
    case "starred": {
      if (data.starred.status !== "ok") return null;
      const { count: total, languages } = data.starred.value;
      const most = languages[0];
      return say(
        "Repos you loved",
        `${formatCount(total)} starred`,
        !most
          ? "Your corner of GitHub."
          : most.count * 2 > total
            ? `Most of them ${most.name}.`
            : `${most.name} caught your eye.`,
        data.starred.estimated,
      );
    }
    case "stars": {
      const gained = data.community.starsGained;
      return gained.status === "ok"
        ? say(
            "Stars earned",
            formatCount(gained.value),
            "New stars this year. People noticed.",
            gained.estimated,
          )
        : null;
    }
    case "reviews":
      return say(
        "Helping others",
        count(data.engineering.reviews, "review"),
        "You had their back.",
      );
    case "prs": {
      const merged = data.engineering.prsMerged;
      if (merged.status !== "ok") return null;
      const k = data.engineering.externalRepos;
      const line =
        k === 1
          ? "Your work reached 1 other person's repo."
          : k > 1
            ? `Your work reached ${formatCount(k)} other people's repos.`
            : "Shipped and merged.";
      return say("Pull requests merged", formatCount(merged.value), line, merged.estimated);
    }
    case "growth": {
      const g = m.growth;
      if (g.status !== "ok") return null;
      const { percent, through } = g.value;
      const kicker = `Compared with ${meta.isFinal ? year - 1 : span(through)}`;
      const [big, line] =
        percent > STEADY
          ? [`+${percent}%`, "More contributions than last time."]
          : percent < -STEADY
            ? ["Calmer", "A quieter year than last time."]
            : ["Steady", "About the same as last time."];
      return say(kicker, big, line, g.estimated);
    }
    case "archetype": {
      const id = data.identity.archetype;
      return id === null
        ? null
        : say("You are", ARCHETYPE_LABELS[id], data.identity.reasons[0] ?? "");
    }
    case "letter":
      return null;
    case "closing":
      return say(`That was your ${year}`, formatCount(c.total), "Contributions, all yours.");
    default: {
      const unreachable: never = stop.kind;
      return unreachable;
    }
  }
}
