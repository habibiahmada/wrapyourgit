import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Spike3DGate } from "./spike-gate";

export const metadata: Metadata = {
  title: "Story ride in three.js: spike",
  robots: { index: false, follow: false },
};

/**
 * SPIKE (#311), development only: the streak's stop drawn in three.js, played and rendered as an
 * MP4 in the browser to measure it against the current ride (/recap/ride). Linked from nowhere.
 */
export default function Spike3DPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return (
    <Suspense fallback={<p className="px-4 py-8 text-muted">Loading the spike.</p>}>
      <Spike3DGate />
    </Suspense>
  );
}
