/**
 * Writes the landing page's README samples (issue #193) to apps/web/public/landing: a badge, the
 * card and the snake, drawn from the story's public sample recap. Static files so the landing
 * loads them lazily below the fold instead of carrying them in its HTML; run again after a change
 * to badge.ts.
 *
 *   bun scripts/badge-samples.ts
 */
import { join, resolve } from "node:path";
import { landingSamples } from "../apps/web/src/badge/samples";

const out = join(resolve(import.meta.dir, ".."), "apps/web/public/landing");

for (const [name, svg] of Object.entries(landingSamples())) {
  await Bun.write(join(out, name), svg);
  console.log(`${name}: ${Math.round(svg.length / 1024)} KB`);
}
