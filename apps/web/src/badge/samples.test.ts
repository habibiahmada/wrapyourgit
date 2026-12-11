import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { landingSamples } from "./samples";

test("the landing's README samples are what badge.ts draws today (bun scripts/badge-samples.ts)", () => {
  const dir = join(import.meta.dir, "../../public/landing");
  for (const [name, svg] of Object.entries(landingSamples())) {
    expect([name, readFileSync(join(dir, name), "utf8") === svg]).toEqual([name, true]);
  }
});
