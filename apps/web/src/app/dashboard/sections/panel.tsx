import type { VoxelIconId } from "@/components/icons/voxel";
import { VoxelIcon } from "@/components/icons/voxel-icon";

/**
 * A titled box with its voxel icon. Unlike the old header strip, the title sits inside the box
 * with the content, so a panel reads as one piece; sections vary what they put in it.
 */
export function Panel({
  id,
  title,
  icon,
  meta,
  className = "",
  children,
}: {
  id: string;
  title: string;
  icon: VoxelIconId;
  meta?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`flex min-w-0 flex-col rounded-xl border border-line bg-surface ${className}`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 pt-5">
        <VoxelIcon id={icon} className="size-8 shrink-0" />
        <h2 id={id} className="text-base font-semibold">
          {title}
        </h2>
        {meta && <p className="ml-auto text-sm text-muted tabular-nums">{meta}</p>}
      </div>
      {children}
    </section>
  );
}
