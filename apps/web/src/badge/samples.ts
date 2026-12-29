import { sampleRecap } from "@wyg/video/sample";
import { badgeSvg, cardOptions, cardSvg, snakeSvg } from "./badge";

/**
 * The landing page's README samples (issue #193), drawn from the story's public sample recap:
 * file name under apps/web/public/landing to its SVG. scripts/badge-samples.ts writes them.
 */
export function landingSamples(): Record<string, string> {
  return {
    "readme-badge.svg": badgeSvg(sampleRecap, ["contributions", "streak", "language"]),
    "readme-card.svg": cardSvg(sampleRecap, cardOptions({})),
    "readme-card-compact.svg": cardSvg(sampleRecap, cardOptions({ layout: "compact" })),
    "readme-snake.svg": snakeSvg(sampleRecap),
  };
}
