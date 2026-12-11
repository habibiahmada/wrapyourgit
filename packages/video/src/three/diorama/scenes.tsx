import type { ReactNode } from "react";
import type { V3 } from "./isokit";
import { Closing, Letter, Privacy } from "./landing";

/*
 * The landing's isometric dioramas (ADR-0021, ADR-0022): the letter, privacy and closing pictures
 * of landing.tsx, built from the kit in city.tsx on the island of block.tsx. The archetypes' city
 * blocks (`skin-*`) were drawn here too; they are Blender renders now (ADR-0039). The camera is at
 * +x, +y, +z.
 */

/** The landing-only dioramas. */
export const DIORAMA_IDS = ["iso-letter", "iso-privacy", "iso-closing"] as const;
export type LandingDioramaId = (typeof DIORAMA_IDS)[number];

/** A whole city block with Cell in its middle: corner to corner, and up to its tallest roof. */
export const BLOCK_FRAMING = { look: [0, 1.55, 0] as V3, span: 13.8 };

/** What the camera looks at and how many units fit across the frame, per landing diorama. */
export const DIORAMA_FRAMING: Record<LandingDioramaId, { look: V3; span: number }> = {
  "iso-letter": BLOCK_FRAMING,
  "iso-privacy": BLOCK_FRAMING,
  // The year's island is long and the frame wide: from its far end to the stage's near corner.
  "iso-closing": { look: [-0.3, 0.35, 0.3], span: 16.2 },
};

/** The scene for a diorama id, drawn at time `t` (seconds, looping every two). */
export function dioramaScene(id: LandingDioramaId, t: number): ReactNode {
  switch (id) {
    case "iso-letter":
      return <Letter t={t} />;
    case "iso-privacy":
      return <Privacy t={t} />;
    case "iso-closing":
      return <Closing t={t} />;
  }
}
