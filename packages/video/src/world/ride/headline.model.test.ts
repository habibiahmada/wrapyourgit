import { describe, expect, test } from "bun:test";
import { layoutForSize, type RecapData, VIDEO_FORMATS } from "@wyg/schema";
import { sampleRecap } from "../../fixtures/sample-recap";
import { STOP_KINDS, type StopKind } from "../stops";
import {
  HEADLINE_INK,
  HEADLINE_SOFT,
  headlineBeat,
  headlineLayout,
  headlineRoom,
  headlineScrim,
  SCRIM_WORST,
} from "./headline.model";
import { headlineFor } from "./headlines";
import { buildRide } from "./model";

const fps = 30;
const video = buildRide(sampleRecap, VIDEO_FORMATS["16x9"], "video", fps);
const web = buildRide(sampleRecap, VIDEO_FORMATS["16x9"], "interactive", fps);
const { stopFrames, holdFrames } = video.timeline;

describe("headlineBeat", () => {
  test("is whole at the stop's frame, and gone 0.4 s into the move away", () => {
    expect(headlineBeat(video, stopFrames[3] ?? 0)).toMatchObject({ stop: 3, opacity: 1, rise: 1 });
    expect(headlineBeat(video, (stopFrames[3] ?? 0) + holdFrames + 0.4 * fps)).toBeNull();
  });

  test("fades in before the train stops, rising without overshoot", () => {
    const at = stopFrames[3] ?? 0;
    let last = -1;
    for (let f = at - fps; f <= at; f++) {
      const beat = headlineBeat(video, f);
      const opacity = beat?.stop === 3 ? beat.opacity : 0;
      const rise = beat?.stop === 3 ? beat.rise : 0;
      expect(opacity).toBeGreaterThanOrEqual(last);
      expect(rise).toBeLessThanOrEqual(1);
      last = opacity;
    }
    expect(last).toBe(1);
  });

  test("is whole through the whole rest on the web, until the move starts", () => {
    const { stopFrames: at, holdFrames: hold } = web.timeline;
    expect(headlineBeat(web, (at[3] ?? 0) + hold - 1)).toMatchObject({ stop: 3, opacity: 1 });
  });

  test("never shows at the letter", () => {
    video.stops.forEach((stop, i) => {
      if (stop.kind !== "letter") return;
      expect(headlineBeat(video, stopFrames[i] ?? 0)).toBeNull();
    });
  });

  test("the welcome is there from the first frame", () => {
    expect(headlineBeat(video, 0)).toMatchObject({ stop: 0, opacity: 1 });
  });
});

/** The sample with a 39-letter login and a very long top repository name. */
const long: RecapData = {
  ...sampleRecap,
  profile: { ...sampleRecap.profile, login: "a-very-long-login-of-thirty-nine-chars-" },
  repositories: {
    ...sampleRecap.repositories,
    top: sampleRecap.repositories.top.map((repo, i) =>
      i === 0
        ? { ...repo, nameWithOwner: "octo-sample/an-extremely-long-repository-name-here" }
        : repo,
    ),
  },
};

describe("headlineLayout", () => {
  test("the login has 39 letters", () => {
    expect(long.profile.login).toHaveLength(39);
  });

  test("every headline is big enough and inside the frame, in every format", () => {
    for (const [id, format] of Object.entries(VIDEO_FORMATS)) {
      const short = Math.min(format.width, format.height);
      for (const kind of STOP_KINDS) {
        const words = headlineFor(kind, long);
        if (!words) continue;
        const l = headlineLayout(format, words);
        const where = `${id} ${kind}`;
        expect({ where, big: l.big / short >= 0.04 }).toEqual({ where, big: true });
        expect({ where, kicker: l.kicker / short >= 0.022 }).toEqual({ where, kicker: true });
        expect({ where, line: l.line / short >= 0.022 }).toEqual({ where, line: true });
        expect({ where, inside: l.left >= 0 && l.left + l.width <= format.width }).toEqual({
          where,
          inside: true,
        });
        // The big value fits its width on the lines it is given.
        const perLine = Math.ceil(words.big.length / l.bigLines);
        expect({ where, fits: perLine * l.big * 0.62 <= l.width + 0.5 }).toEqual({
          where,
          fits: true,
        });
      }
    }
  });

  test("portrait puts the block in the top third, the others in the left 40%", () => {
    const words = headlineFor("community", sampleRecap);
    if (!words) throw new Error("no community headline");
    const tall = VIDEO_FORMATS["9x16"];
    const p = headlineLayout(tall, words);
    expect(p.top).toBeLessThan(tall.height / 3);
    expect(p.top).toBeGreaterThanOrEqual(tall.height * 0.1);
    for (const id of ["4x5", "1x1", "16x9"] as const) {
      const format = VIDEO_FORMATS[id];
      const l = headlineLayout(format, words);
      expect(l.left + l.width).toBeLessThanOrEqual(format.width * 0.4 + 0.5);
    }
  });
});

/** WCAG 2.x contrast ratio of two #rrggbb colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (bl ?? 0);
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

test("every accent and the white text read at 4.5:1 on the scrim, even over a white scene", () => {
  const kinds = STOP_KINDS.filter((kind): kind is Exclude<StopKind, "letter"> => kind !== "letter");
  for (const kind of kinds) {
    const words = headlineFor(kind, long);
    if (!words) continue;
    const ratio = contrast(words.accent, SCRIM_WORST);
    expect({ kind, ok: ratio >= 4.5 }).toEqual({ kind, ok: true });
  }
  expect(contrast(HEADLINE_INK, SCRIM_WORST)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(HEADLINE_SOFT, SCRIM_WORST)).toBeGreaterThanOrEqual(4.5);
});

test("a 100-letter repository name still meets the 4% bar in every format", () => {
  const name = `octo-sample/${"a-very-long-name-".repeat(6).slice(0, 100)}`;
  const data: RecapData = {
    ...sampleRecap,
    repositories: {
      ...sampleRecap.repositories,
      top: sampleRecap.repositories.top.map((repo, i) =>
        i === 0 ? { ...repo, nameWithOwner: name } : repo,
      ),
    },
  };
  const words = headlineFor("projects", data);
  if (!words) throw new Error("no projects headline");
  expect(words.big).toHaveLength(100);
  for (const [id, format] of Object.entries(VIDEO_FORMATS)) {
    const l = headlineLayout(format, words);
    const short = Math.min(format.width, format.height);
    expect({ id, ok: l.big / short >= 0.04 }).toEqual({ id, ok: true });
    const perLine = Math.ceil(words.big.length / l.bigLines);
    expect({ id, fits: perLine * l.big * 0.62 <= l.width + 0.5 }).toEqual({ id, fits: true });
  }
});

test("the words never cover the room the camera keeps for the hero, with the sample's words", () => {
  for (const [id, format] of Object.entries(VIDEO_FORMATS)) {
    const room = headlineRoom(format);
    const portrait = layoutForSize(format.width, format.height) === "portrait";
    for (const kind of STOP_KINDS) {
      const words = headlineFor(kind, sampleRecap);
      if (!words) continue;
      const l = headlineLayout(format, words);
      const where = `${id} ${kind}`;
      const clear = portrait
        ? l.top + l.height <= room.top * format.height
        : l.left + l.width <= room.left * format.width;
      expect({ where, clear }).toEqual({ where, clear: true });
    }
  }
});

describe("headlineScrim", () => {
  test("is solid sky behind the whole block, and its fades give stops in % only", () => {
    // The MP4 and slide exports draw CSS with @remotion/web-renderer, which drops px stop
    // positions and mask-composite: % stops on plain backgrounds draw the same in both.
    const words = headlineFor("community", sampleRecap);
    if (!words) throw new Error("no community headline");
    for (const [id, format] of Object.entries(VIDEO_FORMATS)) {
      const l = headlineLayout(format, words);
      const layers = headlineScrim(format, l);
      for (const layer of layers) {
        expect({ id, px: /\d+px/.test(layer.background) }).toEqual({ id, px: false });
      }
      const solid = layers.find((layer) => !layer.background.includes("gradient"));
      expect(solid).toBeDefined();
      if (!solid) continue;
      expect(solid.left).toBeLessThanOrEqual(l.left);
      expect(solid.top).toBeLessThanOrEqual(l.top);
      expect(solid.left + solid.width).toBeGreaterThanOrEqual(l.left + l.width);
      expect(solid.top + solid.height).toBeGreaterThanOrEqual(l.top + l.height);
    }
  });
});
