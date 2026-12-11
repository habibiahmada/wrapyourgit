import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DASH_ART, dashArtSrc } from "./dash-art";

const publicDir = fileURLToPath(new URL("../../../public", import.meta.url));

describe("dashboard art", () => {
  test("ids are unique", () => {
    expect(new Set(DASH_ART).size).toBe(DASH_ART.length);
  });

  test.each([...DASH_ART])("%s has its file in public", (id) => {
    expect(existsSync(`${publicDir}${dashArtSrc(id)}`)).toBe(true);
  });

  // An icon dropped from the list must leave public too, or the site keeps serving dead weight.
  test("every file in public has its id", () => {
    const files = readdirSync(`${publicDir}/dashboard-art`).sort();
    expect(files).toEqual(DASH_ART.map((id) => `${id}.webp`).sort());
  });
});
