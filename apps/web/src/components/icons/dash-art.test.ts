import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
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
});
