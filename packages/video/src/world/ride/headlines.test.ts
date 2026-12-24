import { expect, test } from "bun:test";
import type { RecapData } from "@wyg/schema";
import { busyRecap, emptyRecap, provisionalRecap } from "../../fixtures/edge-recaps";
import { sampleRecap } from "../../fixtures/sample-recap";
import { formatCount } from "../../theme";
import { busiestModel } from "../scenes/busiest.model";
import { STOP_KINDS } from "../stops";
import { headlineFor } from "./headlines";

const recaps: Record<string, RecapData> = {
  sample: sampleRecap,
  empty: emptyRecap,
  busy: busyRecap,
  provisional: provisionalRecap,
};

test("every stop but the letter has words, for every kind of recap", () => {
  for (const [name, data] of Object.entries(recaps)) {
    for (const kind of STOP_KINDS) {
      const words = headlineFor(kind, data);
      const where = `${name} ${kind}`;
      if (kind === "letter") {
        expect({ where, words }).toEqual({ where, words: null });
        continue;
      }
      expect({ where, has: Boolean(words?.kicker && words.big) }).toEqual({ where, has: true });
    }
  }
});

test("the busiest day's big value is the count the station draws", () => {
  const model = busiestModel(sampleRecap);
  if (!model) throw new Error("the sample has a busiest day");
  expect(headlineFor("busiest", sampleRecap)?.big).toBe(formatCount(model.count));
});

test("an estimated private count says so in words", () => {
  const data: RecapData = {
    ...sampleRecap,
    contributions: {
      ...sampleRecap.contributions,
      privateCount: { status: "ok", value: 210, estimated: true },
    },
  };
  const words = headlineFor("private", data);
  expect(words?.big).toBe("about 210");
  expect(words?.estimated).toBe(true);
});

test("a private count GitHub would not give is never shown as 0", () => {
  const data: RecapData = {
    ...sampleRecap,
    contributions: {
      ...sampleRecap.contributions,
      privateCount: { status: "unavailable", reason: "not given" },
    },
  };
  const words = headlineFor("private", data);
  expect(words?.big).not.toBe("0");
  expect(words?.line).toContain("couldn't be read");
});
