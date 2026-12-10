import type { RecapData } from "@wyg/schema";
import { ARCHETYPE_LABELS } from "@wyg/video/copy";
import { runnerUps } from "@wyg/video/present";
import { Panel } from "./panel";

/** What earned the archetype shown in the hero: its rules, met, in the user's own numbers. */
export function ArchetypeWhy({ data }: { data: RecapData }) {
  const { identity } = data;
  const id = identity.archetype;
  const also = id ? runnerUps(identity) : [];
  return (
    <Panel
      id="archetype-title"
      title={id ? `Why ${ARCHETYPE_LABELS[id]}` : "Your archetype"}
      icon="archetype"
    >
      <div className="flex-1 p-5">
        {identity.reasons.length > 0 ? (
          // A full-width row: the reasons sit side by side as tiles instead of a short list
          // stranded at the top of a tall box.
          <ul className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {identity.reasons.map((reason) => (
              <li key={reason} className="flex gap-3 rounded-lg bg-overlay p-4">
                <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-[2px] bg-cell" />
                {reason}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">
            None of the archetypes' rules is met yet. A few more weeks of work usually settle it.
          </p>
        )}
        {also.length > 0 && (
          <p className="mt-4 border-t border-line pt-4 text-sm text-muted">
            Also part {also.map((other) => ARCHETYPE_LABELS[other]).join(" and part ")}
          </p>
        )}
      </div>
    </Panel>
  );
}
