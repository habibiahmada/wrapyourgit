import { expect, test } from "bun:test";
import { layoutForSize, type RecapData, VIDEO_FORMATS } from "@wyg/schema";
import { busyRecap } from "../../fixtures/edge-recaps";
import { sampleRecap } from "../../fixtures/sample-recap";
import { headlineRoom } from "./headline.model";
import { buildRide, HERO_TAGS, rideFrame } from "./model";
import type { Box } from "./prims";
import { projectPoint, type RideCamera } from "./project";
import { stationContext } from "./stations/kit";
import { at } from "./track";
import { CELL_SEAT } from "./train";

/** One repository far larger than the rest: the stack must still fit its stop. */
const hugeRecap: RecapData = {
  ...busyRecap,
  repositories: {
    ...busyRecap.repositories,
    top: busyRecap.repositories.top.map((repo, i) =>
      i === 0 ? { ...repo, commits: 30_000 } : repo,
    ),
  },
};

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
        if (stop.kind === "hello" || stop.kind === "city") return;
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
        // The headline covers its own part of the frame: the hero stands in the rest (ADR-0040).
        const room = headlineRoom(format);
        const slack = 0.03;
        const clearOfWords = points.every(([x, y]) =>
          layoutForSize(format.width, format.height) === "portrait"
            ? y > room.top - slack
            : x > room.left - slack,
        );
        expect({ where, clearOfWords }).toEqual({ where, clearOfWords: true });
        const cell = projectPoint(at(stop.s + CELL_SEAT, 0, 1.0), frame.cam, format);
        const cx = cell ? cell[0] / format.width : -1;
        const clear = cell ? cell[1] / format.height < 0.9 && cx > 0.06 && cx < 0.94 : false;
        expect({ where, clear }).toEqual({ where, clear: true });
      });
    }
  }
});
