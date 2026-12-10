import type { RecapData } from "@wyg/schema";
import type { VoxelIconId } from "@/components/icons/voxel";
import { VoxelIcon } from "@/components/icons/voxel-icon";
import { lastYear, sameSpanText } from "../figures";
import { Panel } from "./panel";
import { Delta } from "./stat-tiles";

const n = (value: number) => value.toLocaleString("en-US");

type Item = {
  icon: VoxelIconId;
  label: string;
  now: number;
  before: number | undefined;
  note?: string;
};

/** What reached other people's work: pull requests, issues and the repositories touched. */
export function Impact({ data }: { data: RecapData }) {
  const { engineering, repositories, contributions } = data;
  const before = lastYear(data);
  const span = sameSpanText(data);
  const items: Item[] = [
    {
      icon: "pull-requests",
      label: "Pull requests",
      now: engineering.prsOpened,
      before: before?.pullRequests,
      note:
        engineering.prsMerged.status === "ok"
          ? `${n(engineering.prsMerged.value)} merged`
          : undefined,
    },
    {
      icon: "issues",
      label: "Issues opened",
      now: engineering.issuesOpened,
      before: before?.issues,
    },
    {
      icon: "repositories",
      label: "Repositories committed to",
      now: repositories.contributedTo,
      // No "N not yours" note here: externalRepos also counts repositories that got only a pull
      // request, so it can be larger than this count and would contradict it.
      before: before?.reposWithCommits,
    },
    contributions.privateCount.status === "ok" && contributions.privateCount.value > 0
      ? {
          icon: "private",
          label: "Private contributions",
          now: contributions.privateCount.value,
          before: before?.privateCount,
        }
      : {
          icon: "repositories",
          label: "New repositories",
          now: repositories.createdThisYear,
          before: undefined,
        },
  ];
  return (
    <Panel id="impact-title" title="Your impact" icon="pull-requests">
      <ul className="grid flex-1 grid-cols-2 gap-3 p-5">
        {items.map((item) => (
          <li key={item.label} className="flex flex-col gap-3 rounded-lg bg-overlay p-4">
            <VoxelIcon id={item.icon} className="size-10" />
            <div>
              <p className="text-2xl font-semibold tabular-nums">{n(item.now)}</p>
              <p className="text-sm text-muted">{item.label}</p>
              {item.note && <p className="text-sm text-muted tabular-nums">{item.note}</p>}
              <div className="mt-1">
                <Delta now={item.now} before={item.before} span={span} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
