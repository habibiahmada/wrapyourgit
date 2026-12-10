import Image from "next/image";
import { DASH_ART_SIZE, type DashArtId, dashArtSrc } from "./dash-art";

/**
 * One of the dashboard's illustrations. Always decorative: the label next to it names the
 * measure, so the image has an empty alt. Size it with `className` (e.g. `size-11`). The files
 * are already small WebP, so Next's optimizer is skipped.
 */
export function DashArt({ id, className }: { id: DashArtId; className?: string }) {
  return (
    <Image
      src={dashArtSrc(id)}
      alt=""
      width={DASH_ART_SIZE}
      height={DASH_ART_SIZE}
      unoptimized
      className={className}
    />
  );
}
