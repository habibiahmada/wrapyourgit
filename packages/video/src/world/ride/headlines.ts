import type { RecapData } from "@wyg/schema";
import { formatCount } from "../../theme";
import { ARCHETYPE_INTRO, ARCHETYPE_NONE, archetypeModel } from "../scenes/archetype.model";
import { busiestModel } from "../scenes/busiest.model";
import { cityModel } from "../scenes/city.model";
import { closingModel } from "../scenes/closing.model";
import { firstDayModel } from "../scenes/firstDay.model";
import { gardenModel } from "../scenes/garden.model";
import { helloModel } from "../scenes/hello.model";
import { planesModel } from "../scenes/planes.model";
import { privateModel } from "../scenes/private.model";
import { commitsText, projectsModel } from "../scenes/projects.model";
import { rhythmModel } from "../scenes/rhythm.model";
import { seesawModel } from "../scenes/seesaw.model";
import { countText, skyModel } from "../scenes/sky.model";
import type { StopKind } from "../stops";

/**
 * What a stop says over its scene (ADR-0040): a small kicker, one big value, and a line that tells
 * what the value means. The values come from the same scene models the stations draw from, so the
 * words and the picture always agree.
 */
export type Headline = {
  kicker: string;
  big: string;
  line: string;
  /** The value comes from estimated data, and the words say so. */
  estimated: boolean;
  /** The big value's colour: light enough to read on the dark scrim. */
  accent: string;
};

/** One colour per stop, so neighbouring stops differ. */
const ACCENTS: Record<StopKind, string> = {
  hello: "#7ee787",
  "first-day": "#56d364",
  private: "#ffd866",
  city: "#9ecbff",
  busiest: "#ff9b8f",
  rhythm: "#d2a8ff",
  languages: "#7ee787",
  projects: "#ffa657",
  community: "#ffd866",
  engineering: "#9ecbff",
  archetype: "#ff9bce",
  versus: "#56d364",
  letter: "#f0f6fc",
  closing: "#7ee787",
};

/** "contribution" or "contributions", for `count`. */
const noun = (count: number) => (count === 1 ? "contribution" : "contributions");

/**
 * The words over a stop of `kind`; null for the letter, whose sheet of paper is its words. Every
 * other stop says something even when its value is missing: unavailable is said in words, never
 * shown as 0.
 */
export function headlineFor(kind: StopKind, data: RecapData): Headline | null {
  const year = data.meta.year;
  const say = (kicker: string, big: string, line: string, estimated = false): Headline => ({
    kicker,
    big,
    line,
    estimated,
    accent: ACCENTS[kind],
  });

  switch (kind) {
    case "hello": {
      const model = helloModel(data);
      return say(
        `@${model.login}`,
        String(model.year),
        model.scopeLine ?? "Your year on GitHub, one stop at a time.",
      );
    }
    case "first-day": {
      const model = firstDayModel(data);
      return model
        ? say("Your first day", model.date, `${model.weekday}, your first contribution of ${year}.`)
        : say("Your first day", "A blank graph", `No contributions in ${year} yet.`);
    }
    case "private": {
      const model = privateModel(data);
      switch (model.kind) {
        case "count":
          return say(
            "Private work",
            countText(model.count, model.estimated),
            `private ${noun(model.count)}, counted.`,
            model.estimated,
          );
        case "none":
          return say("Private work", "None", "Nothing private this year.");
        case "not-shared":
          return say("Private work", "Not shown", "Private work isn't shown publicly.");
        case "unavailable":
          return say("Private work", "Unknown", "Private contributions couldn't be read.");
      }
      break;
    }
    case "city": {
      const model = cityModel(data);
      return say(model.headline, formatCount(model.total), `${noun(model.total)}.`);
    }
    case "busiest": {
      const model = busiestModel(data);
      return model
        ? say(
            "Your busiest day",
            formatCount(model.count),
            `${noun(model.count)} on ${model.weekday}, ${model.date}.`,
          )
        : say("Your busiest day", "Not yet", "No contributions to count yet.");
    }
    case "rhythm": {
      const model = rhythmModel(data);
      return model.busiest
        ? say(
            "Your rhythm",
            `${model.busiest.day}s`,
            `${formatCount(model.busiest.count)} ${noun(model.busiest.count)} landed on ${model.busiest.day}s.`,
          )
        : say("Your rhythm", "A quiet week", model.caption);
    }
    case "languages": {
      const model = gardenModel(data);
      const top = model.trees[0];
      return top && !model.empty
        ? say("Languages", top.name, `${top.label} of your commits, weighted by repo language.`)
        : say("Languages", "None yet", model.caption);
    }
    case "projects": {
      const model = projectsModel(data);
      const top = model.stacks[0];
      return top && !model.empty
        ? say(
            "Your top project",
            top.label,
            [`${commitsText(top.commits)}.`, model.subtitle].filter(Boolean).join(" "),
          )
        : say("Projects", "None yet", model.title);
    }
    case "community": {
      const { stars, forks } = skyModel(data);
      return say(
        "Community",
        countText(stars.value, stars.estimated),
        `${stars.label} · ${countText(forks.value, forks.estimated)} ${forks.label}`,
        stars.estimated || forks.estimated,
      );
    }
    case "engineering": {
      const { rows } = planesModel(data);
      const lead = rows.find((row) => row.value !== null);
      const rest = rows
        .filter((row) => row !== lead)
        .map((row) => (row.value === null ? row.label : `${row.value} ${row.label}`));
      return lead?.value
        ? say(`Pull requests ${lead.label}`, lead.value, rest.join(" · "))
        : say("Pull requests", "Unknown", rest.join(" · "));
    }
    case "archetype": {
      const model = archetypeModel(data);
      return model
        ? say(ARCHETYPE_INTRO, model.title, model.reasons[0] ?? "")
        : say("Your archetype", "Not yet", ARCHETYPE_NONE);
    }
    case "versus": {
      const model = seesawModel(data);
      return "unavailable" in model
        ? say(
            "Against last year",
            formatCount(model.current.value),
            `${noun(model.current.value)} this year; last year couldn't be read from GitHub.`,
          )
        : say("Against last year", model.change, model.span);
    }
    case "letter":
      return null;
    case "closing": {
      const model = closingModel(data);
      return say(
        `${model.date} ${model.year}`,
        formatCount(data.contributions.total),
        [noun(data.contributions.total), ...model.lines.slice(1)].join(" · "),
      );
    }
  }
  return null;
}
