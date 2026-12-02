import { describe, expect, test } from "bun:test";
import { seenLine } from "./seen";

describe("seenLine", () => {
  test("says so when GitHub has never shown an image", () => {
    expect(seenLine(null)).toBe(
      "Not shown on GitHub yet. Add the snippet to your profile README; it can take an hour or two to appear.",
    );
  });

  test("names the day GitHub last showed one, without a time", () => {
    expect(seenLine(new Date("2026-12-02T08:00:00Z"))).toBe("Shown on GitHub, last on 2 Dec");
  });

  test("uses the UTC day, not the machine's time zone", () => {
    expect(seenLine(new Date("2026-12-02T23:30:00Z"))).toBe("Shown on GitHub, last on 2 Dec");
  });
});
