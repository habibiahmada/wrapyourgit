import type { StopKind } from "../../stops";
import { STOP_KINDS } from "../../stops";
import type { Box } from "../prims";
import { contactShadows } from "../soft";
import { closing } from "./closing";
import { hello } from "./hello";
import type { Station } from "./kit";
import { letter } from "./letter";
import { platform } from "./platform";
import { scenery } from "./scenery";

/** The hero each stop builds: a moment without its own scene yet stands on a plain platform. */
const HEROES: Record<StopKind, Station> = {
  ...(Object.fromEntries(STOP_KINDS.map((kind) => [kind, platform])) as Record<StopKind, Station>),
  hello,
  letter,
  closing,
};

/**
 * A station with the town round its plaza (scenery.ts): the plaza's own size says how far out
 * the town starts, so a station with a longer plaza needs to say nothing more.
 */
const inTown =
  (kind: StopKind, station: Station): Station =>
  (ctx) => {
    const solids = station(ctx);
    const slab = solids.find((s): s is Box => s.kind === "box" && s.tag === "plaza");
    if (!slab) return solids;
    // Shadows under the hero only: the town's buildings stand on their own street.
    const shadows = contactShadows(solids, slab.at[2] + slab.size[2]);
    return [...solids, ...shadows, ...scenery(ctx, kind, slab.size[0], slab.size[1])];
  };

/** What each stop draws: its hero, and the town round its plaza. */
export const STATIONS: Partial<Record<StopKind, Station>> = Object.fromEntries(
  Object.entries(HEROES).map(([kind, station]) => [kind, inTown(kind as StopKind, station)]),
);
