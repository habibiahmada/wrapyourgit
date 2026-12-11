import { expect, test } from "bun:test";
import { layoutForSize, type RecapData, VIDEO_FORMATS } from "@wyg/schema";
import { busyRecap, emptyRecap, provisionalRecap } from "../../fixtures/edge-recaps";
import { sampleRecap } from "../../fixtures/sample-recap";
import { headlineLayout } from "./headline.model";
import { headlineFor } from "./headlines";
import { buildRide, HERO_TAGS, rideFrame } from "./model";
import { type Box, type Prim, scenePrims } from "./prims";
import { projectPoint, type RideCamera } from "./project";
import { STATIONS } from "./stations";
import { stationContext } from "./stations/kit";
import { at } from "./track";
import { CELL_SEAT } from "./train";

/** Spec "How big printed text must be": shares of the frame's shorter side. */
const HEADLINE = 0.04;
const NAME = 0.022;

type Text = Extract<Prim, { kind: "text" }>;

/** One repository far larger than the rest: the stack must still read. */
const hugeRecap: RecapData = {
  ...busyRecap,
  repositories: {
    ...busyRecap.repositories,
    top: busyRecap.repositories.top.map((repo, i) =>
      i === 0 ? { ...repo, commits: 30_000 } : repo,
    ),
  },
};

/** The largest copy drawn of a string: a block prints on four sides, and the ones toward the camera count. */
const biggest = (texts: Text[], text: string) =>
  Math.max(0, ...texts.filter((t) => t.text === text).map((t) => t.capHeightPx));

/** Corners of a box on screen, as shares of the frame. */
function corners(
  box: Box,
  cam: RideCamera,
  format: { width: number; height: number },
): [number, number][] {
  const cos = Math.cos(box.yaw ?? 0);
  const sin = Math.sin(box.yaw ?? 0);
  const [px, py] = box.pivot ?? [box.at[0], box.at[1]];
  const out: [number, number][] = [];
  for (const i of [0, 1]) {
    for (const j of [0, 1]) {
      for (const k of [0, 1]) {
        const x = box.at[0] + i * box.size[0];
        const y = box.at[1] + j * box.size[1];
        const p = projectPoint(
          [
            px + (x - px) * cos - (y - py) * sin,
            py + (x - px) * sin + (y - py) * cos,
            box.at[2] + k * box.size[2],
          ],
          cam,
          format,
        );
        if (p) out.push([p[0] / format.width, p[1] / format.height]);
      }
    }
  }
  return out;
}

test("no hero is cut off at its stop, and Cell stands clear of the frame's edge", () => {
  for (const data of [sampleRecap, busyRecap, hugeRecap]) {
    for (const [id, format] of Object.entries(VIDEO_FORMATS)) {
      const m = buildRide(data, format, "video", 30);
      m.stops.forEach((stop, i) => {
        if (stop.kind === "hello") return;
        // On a page of the letter the camera is at the desk and the sheet is over the scene. Its
        // station is seen as the train stops there, before the camera goes in.
        if (stop.kind === "letter" && (stop.page ?? 1) > 1) return;
        const arrives = (m.timeline.stopFrames[i] ?? 0) - m.timeline.letterIntro;
        const shown = stop.kind === "letter" ? arrives : (m.timeline.stopFrames[i] ?? 0);
        const frame = rideFrame(m, data, shown, format, 30);
        const centre = stationContext(data, m.city, stop, 1, 0, 0).c;
        const mine = frame.objects.filter(
          (s): s is Box =>
            s.kind === "box" &&
            HERO_TAGS.includes(s.tag ?? "") &&
            Math.hypot((s.pivot?.[0] ?? 1e9) - centre[0], (s.pivot?.[1] ?? 1e9) - centre[1]) < 0.01,
        );
        const points = mine.flatMap((box) => corners(box, frame.cam, format));
        const where = `${id} ${stop.kind}`;
        const inside = points.every(([x, y]) => x > 0.01 && x < 0.99 && y > 0.03 && y < 0.97);
        expect({ where, inside }).toEqual({ where, inside: true });
        const cell = projectPoint(at(stop.s + CELL_SEAT, 0, 1.0), frame.cam, format);
        const cx = cell ? cell[0] / format.width : -1;
        const clear = cell ? cell[1] / format.height < 0.9 && cx > 0.06 && cx < 0.94 : false;
        expect({ where, clear }).toEqual({ where, clear: true });
      });
    }
  }
});

test("every line a station prints can be read at its stop, in every format", () => {
  const publicRecap: RecapData = { ...sampleRecap, meta: { ...sampleRecap.meta, scope: "public" } };
  for (const [name, data] of Object.entries({
    sampleRecap,
    busyRecap,
    emptyRecap,
    provisionalRecap,
    publicRecap,
  })) {
    for (const [id, format] of Object.entries(VIDEO_FORMATS)) {
      const m = buildRide(data, format, "video", 30);
      const layout = layoutForSize(format.width, format.height);
      const short = Math.min(format.width, format.height);
      m.stops.forEach((stop, i) => {
        const station = STATIONS[stop.kind];
        if (!station) return;
        const frame = rideFrame(m, data, m.timeline.stopFrames[i] ?? 0, format, 30);
        const solids = station(stationContext(data, m.city, stop, 1, 0, 0, layout));
        const texts = scenePrims(solids, frame.cam, format, frame.fog).filter(
          (p): p is Text => p.kind === "text",
        );
        const small = [...new Set(texts.map((t) => t.text))]
          .map((text) => ({ text, size: biggest(texts, text) / short }))
          .filter((line) => line.size < NAME)
          .map((line) => `${line.text} ${(line.size * 100).toFixed(1)}%`);
        expect({ where: `${name} ${id} ${stop.kind}`, small }).toEqual({
          where: `${name} ${id} ${stop.kind}`,
          small: [],
        });
      });
    }
  }
  // Twenty rides, every station of each: well over the default limit on a busy machine.
}, 30_000);

test("every stop but the letter says its moment in a headline big enough to read, in every format", () => {
  for (const [name, data] of Object.entries({ sampleRecap, busyRecap, emptyRecap, hugeRecap })) {
    for (const [id, format] of Object.entries(VIDEO_FORMATS)) {
      const short = Math.min(format.width, format.height);
      for (const stop of buildRide(data, format, "video", 30).stops) {
        if (stop.kind === "letter") continue;
        const where = `${name} ${id} ${stop.kind}`;
        const words = headlineFor(stop, data);
        expect({ where, has: words !== null }).toEqual({ where, has: true });
        if (!words) continue;
        const size = headlineLayout(format, words).big / short;
        expect({ where, ok: size >= HEADLINE }).toEqual({ where, ok: true });
      }
    }
  }
});
