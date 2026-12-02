const NEVER =
  "Not shown on GitHub yet. Add the snippet to your profile README; it can take an hour to appear.";

/** The dashboard line about when GitHub's image proxy last showed one of the owner's images. */
export function seenLine(seenAt: Date | null, locale?: string): string {
  if (!seenAt) return NEVER;
  const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(seenAt);
  return `Shown on GitHub, last on ${date}`;
}
