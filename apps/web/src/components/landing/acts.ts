import type { STOP_TITLES } from "@wyg/video/copy";

type StopKind = keyof typeof STOP_TITLES;

/**
 * The story's stops in the landing's three acts, by kind, in story order: arrival and rhythm,
 * craft and community, then growth, identity and the letter.
 */
export const ACT_KINDS = [
  [
    "hello",
    "first-day",
    "active-days",
    "streak",
    "busiest-month",
    "busiest-day",
    "weekday",
    "hours",
  ],
  ["private", "languages", "top-repo", "starred", "stars", "reviews", "prs"],
  ["growth", "archetype", "letter", "closing"],
] as const satisfies readonly (readonly StopKind[])[];
