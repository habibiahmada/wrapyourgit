/**
 * The dashboard's illustrations, one per measure: Sculta renders in the ride palette, keyed to a
 * transparent background and stored as 192px WebP in public/dashboard-art (shown at up to 96px).
 * Each draws what its title says, in GitHub's own iconography where GitHub has one (the pull
 * request and issue marks, the repository book, the star).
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
  "languages",
  "activity",
  "compare",
  "starred",
  "archetype",
  "download",
  "readme",
] as const;

export type DashArtId = (typeof DASH_ART)[number];

/** The rendered size in pixels; the art is square. */
export const DASH_ART_SIZE = 192;

export const dashArtSrc = (id: DashArtId) => `/dashboard-art/${id}.webp`;
