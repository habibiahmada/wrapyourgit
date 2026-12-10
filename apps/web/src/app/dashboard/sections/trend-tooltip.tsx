"use client";

import { type KeyboardEvent, useEffect, useRef, useState } from "react";

export type MonthPoint = { left: number; top: number; label: string; count: number };

const n = (value: number) => value.toLocaleString("en-US");

/**
 * The trend chart's one interactive layer, over the server-drawn SVG. Each month is a band the
 * pointer can rest on; for the keyboard the months are one tab stop moved with the arrow keys
 * (roving tabindex), so twelve months are not twelve tab presses. The value is in each month's
 * accessible name; the floating label repeats it for sighted users and closes with Escape
 * (WCAG 1.4.13). Positions are percentages of the plot, the same space the SVG is drawn in.
 */
export function TrendTooltip({
  points,
  children,
}: {
  points: MonthPoint[];
  children: React.ReactNode;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [focusIndex, setFocusIndex] = useState(points.length - 1);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const point = active === null ? null : points[active];

  // A label opened by hover closes with Escape too, wherever focus is (WCAG 1.4.13: dismissible).
  useEffect(() => {
    if (active === null) return;
    const close = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setActive(null);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [active]);
  const band = 100 / Math.max(1, points.length);

  const move = (to: number) => {
    const next = Math.min(points.length - 1, Math.max(0, to));
    setFocusIndex(next);
    setActive(next);
    refs.current[next]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const keys: Record<string, number> = {
      ArrowRight: i + 1,
      ArrowLeft: i - 1,
      Home: 0,
      End: points.length - 1,
    };
    const to = keys[event.key];
    if (to !== undefined) {
      event.preventDefault();
      move(to);
    } else if (event.key === "Escape") setActive(null);
  };

  return (
    <div className="relative" onPointerLeave={() => setActive(null)}>
      {children}
      {/* biome-ignore lint/a11y/useSemanticElements: a group of buttons has no native element */}
      <div role="group" aria-label="Contributions per month" className="absolute inset-0">
        {points.map((p, i) => (
          <button
            key={p.label}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            tabIndex={i === focusIndex ? 0 : -1}
            aria-label={`${p.label}: ${n(p.count)} contributions`}
            onPointerEnter={() => setActive(i)}
            onFocus={() => {
              setFocusIndex(i);
              setActive(i);
            }}
            onBlur={() => setActive(null)}
            onKeyDown={(event) => onKeyDown(event, i)}
            className="absolute inset-y-0 -translate-x-1/2 rounded-md focus-visible:outline-2 focus-visible:outline-green"
            style={{ left: `${p.left}%`, width: `${band}%` }}
          />
        ))}
      </div>
      {point && (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute w-px bg-line"
            style={{ left: `${point.left}%`, top: `${point.top}%`, bottom: 0 }}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-canvas bg-cell"
            style={{ left: `${point.left}%`, top: `${point.top}%` }}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute z-10 whitespace-nowrap rounded-lg border border-line bg-overlay px-3 py-2 text-sm"
            style={{
              left: `${point.left}%`,
              top: `${point.top}%`,
              // Near either edge the label hangs inward, so it never leaves the panel.
              translate: `${point.left > 80 ? "-100%" : point.left < 20 ? "0%" : "-50%"} calc(-100% - 0.75rem)`,
            }}
          >
            <span className="block font-semibold tabular-nums">{n(point.count)} contributions</span>
            <span className="block text-muted">{point.label}</span>
          </span>
        </>
      )}
    </div>
  );
}
