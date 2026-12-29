/**
 * Bakes the six archetype city blocks (`skin-<id>`, ADR-0039) from their Sculta models in
 * art-src/archetypes with Blender (scripts/blender/render-archetype.py): one still each, 1200 x 900
 * on a transparent background, written to packages/video/public/art as every file the pages, the
 * ride, the share card and the README card ask for:
 *
 * - `skin-<id>.png`: the still itself (share card, README card, reduced motion).
 * - `skin-<id>.webp`, `skin-<id>.avif`: the same still, 960 wide, for pages and the ride's canvas.
 * - `skin-<id>-still.avif`: the reduced-motion copy `<Art>` lists; here the same picture.
 *
 * The old three.js loop's files (`skin-<id>-base.*`, `skin-<id>/NN.webp`) are removed. Needs
 * Blender and ffmpeg (the dev box has both; it takes about eight minutes an archetype):
 *
 *   bun scripts/render-archetypes.ts              # all six
 *   bun scripts/render-archetypes.ts builder      # one
 *   SAMPLES=24 bun scripts/render-archetypes.ts   # a quick, noisier take
 */

import { copyFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type ArchetypeId, archetypeIdSchema } from "@wyg/schema";
import { $ } from "bun";
import { avifStill } from "./lib/avif";

const root = resolve(import.meta.dir, "..");
const artDir = join(root, "packages/video/public/art");
const sources = join(root, "art-src/archetypes");
const script = join(import.meta.dir, "blender/render-archetype.py");
const WIDTH = 1200;
const HEIGHT = 900;
const SAMPLES = Number(process.env.SAMPLES ?? 96);
/** Pages show the block at most ~600 CSS px wide and the ride up to ~800 px: 960 covers both. */
const PAGE_WIDTH = 960;

const asked = process.argv.slice(2);
const ids = asked.length
  ? asked.map((id) => archetypeIdSchema.parse(id))
  : [...archetypeIdSchema.options];

for (const tool of ["blender", "ffmpeg"]) {
  if (!Bun.which(tool)) throw new Error(`${tool} is not on PATH`);
}

async function bake(id: ArchetypeId) {
  const work = await mkdtemp(join(tmpdir(), `skin-${id}-`));
  const png = join(work, "still.png");
  await $`blender -b -P ${script} -- ${join(sources, `${id}.glb`)} ${png} ${WIDTH} ${HEIGHT} ${SAMPLES}`.quiet();
  const out = (ext: string) => join(artDir, `skin-${id}${ext}`);
  await copyFile(png, out(".png"));
  await $`ffmpeg -y -loglevel error -i ${png} -vf scale=${PAGE_WIDTH}:-1:flags=lanczos -c:v libwebp -quality 84 -pix_fmt yuva420p ${out(".webp")}`.quiet();
  await avifStill(png, out(".avif"), PAGE_WIDTH);
  await copyFile(out(".avif"), out("-still.avif"));
  for (const old of [out("-base.webp"), out("-base.avif"), join(artDir, `skin-${id}`)]) {
    await rm(old, { recursive: true, force: true });
  }
  await rm(work, { recursive: true, force: true });
  console.log(`art/skin-${id}: .png .webp .avif -still.avif`);
}

for (const id of ids) await bake(id);
