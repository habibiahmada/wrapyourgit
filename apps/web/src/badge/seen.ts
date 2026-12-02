const NEVER =
  "Not shown on GitHub yet. Add the snippet to your profile README; it can take an hour or two to appear.";

// Fixed locale and UTC so the text is the same wherever it renders and the day never shifts.
const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** The dashboard line about when GitHub's image proxy last showed one of the owner's images. */
export function seenLine(seenAt: Date | null): string {
  if (!seenAt) return NEVER;
  const date = DAY.format(seenAt);
  return `Shown on GitHub, last on ${date}`;
}
