import { viewBoxOf } from "../landing/iso";
import { IsoArt } from "../landing/iso-art";
import { VOXEL_ICONS, type VoxelIconId } from "./voxel";

/**
 * One of the dashboard's isometric icons. Always decorative: the label next to it names the
 * measure, so the SVG is hidden from assistive tech (IsoArt does that when there is no label).
 * Size it with `className` (e.g. `size-7`); the view box hugs the boxes.
 */
export function VoxelIcon({ id, className }: { id: VoxelIconId; className?: string }) {
  const boxes = VOXEL_ICONS[id];
  return <IsoArt boxes={boxes} viewBox={viewBoxOf(boxes, [], 0.2)} className={className} />;
}
