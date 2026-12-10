/**
 * The dashboard's icons: Sculta renders in the ride palette, seen straight from the front with
 * nothing under them, keyed to a transparent background and stored as 192px WebP in
 * public/dashboard-art (shown at up to 96px). Only numbers get one, so a figure is found at a
 * glance; section titles are words enough. Each draws what its number counts, in GitHub's own
 * iconography where GitHub has one (the pull request and issue marks, the repository book).
 */
export const DASH_ART = [
  "contributions",
  "active-days",
  "streak",
  "commits",
  "pull-requests",
  "reviews",
  "issues",
  "repositories",
  "private",
] as const;

export type DashArtId = (typeof DASH_ART)[number];

/** The rendered size in pixels; the art is square. */
export const DASH_ART_SIZE = 192;

export const dashArtSrc = (id: DashArtId) => `/dashboard-art/${id}.webp`;
