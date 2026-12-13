import type { RecapData } from "@wyg/schema";
import type { City } from "../city";
import { buildStops, STOP_KINDS, type Stop, type StopKind } from "../stops";
import { stationPlace } from "./track";

/** The stops the ride draws: every moment (spec 2026-12-11-ride-wrapped-moments-design.md). */
export const RIDE_KINDS: readonly StopKind[] = STOP_KINDS;

/** Stops that tell their moment without a plaza beside the rail. */
const NO_PLAZA: readonly StopKind[] = ["hello", "closing"];

export type RideStop = Stop & {
  /** Where the train rests, as a distance along the rail. */
  s: number;
  /** Which side of the rail its plaza is on: 1 is the right. */
  side: 1 | -1;
  plaza: boolean;
  /** How high the stop's hero stands, so the camera can frame it. Filled in by `buildRide`. */
  heroTop?: number;
  /** The hero's outermost corners, one per compass direction, so the camera can keep its sides in frame. Filled in by `buildRide`. */
  heroEdge?: [number, number, number][];
  /**
   * The plaza's length along the rail and depth across it, as the station built it for this
   * frame, so the avenue can run just behind it. Filled in by `buildRide`.
   */
  plazaSize?: [number, number];
};

/**
 * The story's stops in their order (`buildStops`), each with a place on the rail. The plots
 * `buildStops` assigns are not used for position: stations stand at even intervals, because real
 * dates can be days apart and a station needs room (spec "Stations"). A letter's pages share one
 * place.
 */
export function rideStops(
  data: RecapData,
  city: City,
  options: { letterPages?: number; letter?: boolean } = {},
): RideStop[] {
  const stops = buildStops(data, city, options).filter((stop) => RIDE_KINDS.includes(stop.kind));
  const weeks = Math.max(...city.plots.map((plot) => plot.col)) + 1;
  const takesPlace = (stop: Stop) => (stop.page ?? 1) === 1;
  const count = stops.filter(takesPlace).length;

  let index = -1;
  return stops.map((stop) => {
    if (takesPlace(stop)) index++;
    const place = stationPlace(Math.max(0, index), count, weeks);
    return { ...stop, s: place.s, side: place.side, plaza: !NO_PLAZA.includes(stop.kind) };
  });
}
