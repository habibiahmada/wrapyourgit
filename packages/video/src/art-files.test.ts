import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { archetypeIdSchema } from "@wyg/schema";

const root = resolve(import.meta.dir, "../../..");
const art = join(root, "packages/video/public/art");
// sharp is Next's optional dependency, so it resolves from the web app (as scripts/badge-art.ts).
const next = Bun.resolveSync("next/package.json", join(root, "apps/web"));
const sharp = (await import(Bun.resolveSync("sharp", dirname(next)))).default;

test("each archetype's block is one Blender still: 1200 x 900, transparent round it, no loop", async () => {
  for (const id of archetypeIdSchema.options) {
    const { data, info } = await sharp(join(art, `skin-${id}.png`))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect([id, info.width, info.height]).toEqual([id, 1200, 900]);
    const alpha = (x: number, y: number) => data[(y * info.width + x) * 4 + 3];
    const w = info.width - 1;
    const h = info.height - 1;
    expect([id, alpha(0, 0), alpha(w, 0), alpha(0, h), alpha(w, h)]).toEqual([id, 0, 0, 0, 0]);
    for (const file of [`skin-${id}.webp`, `skin-${id}.avif`, `skin-${id}-still.avif`]) {
      expect([file, existsSync(join(art, file))]).toEqual([file, true]);
    }
    // The old loop's layers and frames are gone, so nothing can still ask for them.
    for (const file of [`skin-${id}-base.webp`, `skin-${id}-base.avif`, `skin-${id}`]) {
      expect([file, existsSync(join(art, file))]).toEqual([file, false]);
    }
  }
});
