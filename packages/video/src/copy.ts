import type { ArchetypeId } from "@wyg/schema";
import type { StopKind } from "./world/stops";

/**
 * Display names for archetypes, shared by the web dashboard and the identity scene (M4) so both
 * say the same thing. Definitions live in docs/analytics/metrics.md.
 */
export const ARCHETYPE_LABELS: Record<ArchetypeId, string> = {
  builder: "Builder",
  consistent: "Consistent",
  explorer: "Explorer",
  collaborator: "Collaborator",
  "night-owl": "Night owl",
  "open-sourcer": "Open sourcer",
};

/** Shown when no archetype's minimum was met: an honest result, not a forced label. */
export const NO_ARCHETYPE = "Your story is just beginning";

/** What each stop of the story world shows, in story order, for the landing page's list. */
export const STOP_TITLES: Record<StopKind, string> = {
  hello: "Welcome",
  "first-day": "Your first day",
  "active-days": "Days you showed up",
  streak: "Your longest streak",
  "busiest-month": "Your busiest month",
  "busiest-day": "Your biggest day",
  weekday: "Your favourite day",
  hours: "When your commits peaked",
  private: "Behind the scenes",
  languages: "Languages",
  "top-repo": "Your top repository",
  starred: "Repos you loved",
  stars: "Stars earned",
  reviews: "Helping others",
  prs: "Pull requests merged",
  growth: "Against last year",
  archetype: "Your archetype",
  letter: "A letter from Cell",
  closing: "That was your year",
};
