/**
 * A titled box. Unlike the old header strip, the title sits inside the box with the content, so a
 * panel reads as one piece; sections vary what they put in it. No icon: the title says it, and
 * icons are kept for the numbers (dash-art.ts).
 */
export function Panel({
  id,
  title,
  meta,
  className = "",
  children,
}: {
  id: string;
  title: string;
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
        <h2 id={id} className="text-base font-semibold">
          {title}
        </h2>
        {meta && <p className="ml-auto text-sm text-muted tabular-nums">{meta}</p>}
      </div>
      {children}
    </section>
  );
}
