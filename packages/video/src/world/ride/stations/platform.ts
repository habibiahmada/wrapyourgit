import { TONE } from "../palette";
import { PLAZA_TOP, part, plaza, type Station } from "./kit";

/** How tall the shelter stands: low enough to rise from the ground with the others. */
const SHELTER = 1.6;

/**
 * A moment whose own scene is not built yet: a plaza with a plain shelter. It carries no words
 * and no numbers; the headline over the scene says what the stop is about.
 */
export const platform: Station = (ctx) => {
  const { c, yaw } = ctx;
  // A shelter standing on the plaza, so it grows from the ground like every hero.
  return [
    ...plaza(ctx),
    part(c, yaw, 0, 0, PLAZA_TOP, [3.2, 1.4, SHELTER], TONE.cellDark, { tag: "platform-canopy" }),
  ];
};
