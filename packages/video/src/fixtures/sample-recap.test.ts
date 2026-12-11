import { describe, expect, test } from "bun:test";
import { recapDataSchema, SCHEMA_VERSION } from "@wyg/schema";
import { busyRecap, emptyRecap, provisionalRecap } from "./edge-recaps";
import { sampleRecap } from "./sample-recap";

describe("the recap schema's moments", () => {
  test("is version 6", () => {
    expect(SCHEMA_VERSION).toBe(6);
  });

  test("every fixture parses", () => {
    for (const recap of [sampleRecap, emptyRecap, busyRecap, provisionalRecap]) {
      expect(recapDataSchema.safeParse(recap).success).toBe(true);
    }
  });

  test("the sample's moments are the ones computed by hand", () => {
    expect(sampleRecap.moments).toEqual({
      firstDay: "2026-01-02",
      favoriteWeekday: 2,
      commitPeak: { status: "unavailable", reason: "Not computed in fixture" },
      growth: {
        status: "ok",
        estimated: false,
        value: { percent: 25, versus: 1031, through: "2025-12-31" },
      },
    });
  });

  test("a weekday of 7 is rejected", () => {
    const bad = { ...sampleRecap, moments: { ...sampleRecap.moments, favoriteWeekday: 7 } };
    expect(recapDataSchema.safeParse(bad).success).toBe(false);
  });
});
