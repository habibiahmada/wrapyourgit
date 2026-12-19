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
 * MP4 in the browser to measure it against the current ride (/recap/ride). Linked from nowhere;
 * served in development and on Vercel previews only.
 */
export default function Spike3DPage() {
  // A Vercel preview serves it too, so the spike can be tried on a real phone (#311).
  if (process.env.NODE_ENV !== "development" && process.env.VERCEL_ENV !== "preview") notFound();
  return (
    <Suspense fallback={<p className="px-4 py-8 text-muted">Loading the spike.</p>}>
      <Spike3DGate />
    </Suspense>
  );
}
