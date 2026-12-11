import { expect, test } from "bun:test";
import { withoutPrivateNames } from "@wyg/analytics";
import { NOT_SHARED_PUBLICLY, type RecapData } from "@wyg/schema";
import { busyRecap, emptyRecap } from "../../../fixtures/edge-recaps";
import { sampleRecap } from "../../../fixtures/sample-recap";
import { formatCount } from "../../../theme";
import { buildCity } from "../../city";
import { ARCHETYPE_NONE, archetypeModel } from "../../scenes/archetype.model";
import { busiestModel } from "../../scenes/busiest.model";
import { cityModel } from "../../scenes/city.model";
import { closingModel } from "../../scenes/closing.model";
import { firstDayModel } from "../../scenes/firstDay.model";
import { gardenModel } from "../../scenes/garden.model";
import { planesModel } from "../../scenes/planes.model";
import { commitsText, projectsModel } from "../../scenes/projects.model";
import { rhythmModel } from "../../scenes/rhythm.model";
import { seesawModel } from "../../scenes/seesaw.model";
import { countText, skyModel } from "../../scenes/sky.model";
import type { StopKind } from "../../stops";
import { TONE } from "../palette";
import type { Box, Solid } from "../prims";
import { rideStops } from "../stops";
import { archetype, archetypeFigures } from "./archetype";
import { monthDays } from "./busiest";
import { GRAPH_CAP } from "./engineering";
import { firstWeeks } from "./firstDay";
import { STATIONS } from "./index";
import { clip, PLAZA_TOP, stationContext } from "./kit";
import { blockName } from "./languages";

const oneLanguage: RecapData = {
  ...sampleRecap,
  languages: { top: [{ name: "Rust", color: "#dea584", share: 1 }], distinctCount: 1 },
};

function build(
  kind: StopKind,
  data: RecapData,
  progress = 1,
  frame = 10,
  overview = kind === "city" ? 1 : 0,
): Solid[] {
  const city = buildCity(data);
  const stop = rideStops(data, city).find((s) => s.kind === kind);
  const station = STATIONS[kind];
  if (!stop || !station) throw new Error(`no station for ${kind}`);
  return station(stationContext(data, city, stop, progress, frame, overview));
}
const boxes = (solids: Solid[], tag: string) =>
  solids.filter((s): s is Box => s.kind === "box" && s.tag === tag);
const printed = (solids: Solid[]) =>
  solids.flatMap((s) => (s.kind === "box" ? (s.texts ?? []).map((t) => t.text) : []));

test("the stations built so far exist", () => {
  expect(Object.keys(STATIONS).sort()).toEqual([
    "archetype",
    "busiest",
    "city",
    "closing",
    "community",
    "engineering",
    "first-day",
    "hello",
    "languages",
    "letter",
    "private",
    "projects",
    "rhythm",
    "versus",
  ]);
});

test("languages: every tree's label and name are printed, in the model's words", () => {
  const model = gardenModel(sampleRecap);
  const text = printed(build("languages", sampleRecap));
  for (const tree of model.trees) {
    expect(text).toContain(tree.label);
    expect(text).toContain(blockName(tree.name));
  }
  expect(text).toContain(model.title);
  if (model.otherNote) expect(text).toContain(model.otherNote);
});

test("languages: one screen lists every language in order, each with its colour, under a bar split by share", () => {
  const model = gardenModel(busyRecap);
  const all = build("languages", busyRecap);
  const screens = boxes(all, "language");
  expect(screens).toHaveLength(1);
  const screen = screens[0] as Box;
  const texts = screen.texts ?? [];
  // Top to bottom in the model's order: a row's text sits lower on the face than the one before.
  const rowOf = (name: string) => texts.find((t) => t.text === blockName(name))?.rect[1] ?? -1;
  model.trees.forEach((tree, i) => {
    if (i > 0) expect(rowOf(tree.name)).toBeLessThan(rowOf(model.trees[i - 1]?.name ?? ""));
  });
  // Each language's colour is on the screen twice: its square in the list and its part of the bar.
  const decals = screen.decals ?? [];
  for (const tree of model.trees)
    expect(decals.filter((d) => d.fill === tree.color).length).toBeGreaterThanOrEqual(2);
  // The bar's parts are as wide as their shares.
  // The bar is the run of parts on the first language's colour's band, in the model's order.
  const first = decals.find((d) => d.fill === model.trees[0]?.color);
  if (!first) throw new Error("no bar");
  const bar = decals.filter((d) => d.rect[1] === first.rect[1] && d.rect[3] === first.rect[3]);
  const widths = model.trees.map((_, i) =>
    bar[i] ? (bar[i]?.rect[2] ?? 0) - (bar[i]?.rect[0] ?? 0) : 0,
  );
  widths.forEach((w, i) => {
    expect(w / (widths[0] ?? 1)).toBeCloseTo(
      (model.trees[i]?.share ?? 0) / (model.trees[0]?.share ?? 1),
      2,
    );
  });
  // The keyboard stands in front of the screen, nearer the rail.
  expect(boxes(all, "keyboard")).toHaveLength(1);
});

test("languages: one language is one row, none leaves the screen off and says so", () => {
  const one = boxes(build("languages", oneLanguage), "language")[0];
  expect(printed([one as Box])).toContain("Rust");
  const empty = build("languages", emptyRecap);
  const none = gardenModel(emptyRecap);
  if (none.empty) {
    expect(boxes(empty, "language")).toHaveLength(0);
    expect(printed(empty)).toContain(none.title);
    expect(boxes(empty, "covered").length).toBeGreaterThan(0);
  }
});

test("languages: the monitor stands on the plaza in every frame shape", () => {
  const city = buildCity(busyRecap);
  const stop = rideStops(busyRecap, city).find((x) => x.kind === "languages");
  if (!stop) throw new Error("no stop");
  const station = STATIONS.languages as NonNullable<typeof STATIONS.languages>;
  for (const layout of ["portrait", "compact", "landscape"] as const) {
    const all = station(stationContext(busyRecap, city, stop, 1, 0, 0, layout));
    const slab = boxes(all, "plaza")[0] as Box;
    for (const b of [...boxes(all, "language"), ...boxes(all, "keyboard")]) {
      expect(b.at[0]).toBeGreaterThanOrEqual(slab.at[0]);
      expect(b.at[0] + b.size[0]).toBeLessThanOrEqual(slab.at[0] + slab.size[0]);
    }
  }
});

test("projects: one folder per repository, a shelf level each with the first at the bottom", () => {
  const stacks = projectsModel(sampleRecap).stacks;
  for (const layout of ["portrait", "compact", "landscape"] as const) {
    const city = buildCity(sampleRecap);
    const stop = rideStops(sampleRecap, city).find((x) => x.kind === "projects");
    if (!stop) throw new Error("no stop");
    const station = STATIONS.projects as NonNullable<typeof STATIONS.projects>;
    const solids = station(stationContext(sampleRecap, city, stop, 1, 0, 0, layout));
    const folders = boxes(solids, "folder");
    expect(folders).toHaveLength(stacks.length);
    // A board under every level and one on top; each level stands on the board below it.
    const boards = boxes(solids, "shelf-board").sort((a, b) => a.at[2] - b.at[2]);
    expect(boards).toHaveLength(stacks.length + 1);
    folders.forEach((box, i) => {
      const board = boards[i] as Box;
      expect(box.at[2]).toBeCloseTo(board.at[2] + board.size[2]);
      expect((boards[i + 1] as Box).at[2]).toBeCloseTo(box.at[2] + box.size[2]);
    });
    // Four posts carry the shelf, as tall as it is.
    const posts = boxes(solids, "shelf-post");
    expect(posts).toHaveLength(4);
    const top = boards.at(-1) as Box;
    for (const post of posts)
      expect(post.at[2] + post.size[2]).toBeCloseTo(top.at[2] + top.size[2]);
    expect(printed([folders[0] as Box])).toContain(clip(stacks[0]?.label ?? "", 14));
  }
});

test("projects: a folder is as long as its share of the largest repository", () => {
  const stacks = projectsModel(sampleRecap).stacks;
  const most = Math.max(...stacks.map((stack) => stack.commits));
  boxes(build("projects", sampleRecap), "folder").forEach((box, i) => {
    const folder = (box.decals ?? []).find((d) => d.on === "sides" && d.rect[0] === 0);
    expect(folder?.rect[2] ?? 0).toBeCloseTo((stacks[i]?.commits ?? 0) / most);
  });
});

test("projects: the shelf grows up out of the plaza and the folders slide in along it", () => {
  const height = (progress: number) =>
    Math.max(
      0,
      ...boxes(build("projects", sampleRecap, progress), "shelf-post").map(
        (b) => b.at[2] + b.size[2],
      ),
    );
  expect(height(0.1)).toBeLessThan(height(0.25));
  expect(height(0.25)).toBeLessThan(height(1));
  const length = (progress: number) => {
    const first = boxes(build("projects", sampleRecap, progress), "folder")[0];
    return (first?.decals ?? []).find((d) => d.on === "sides" && d.rect[0] === 0)?.rect[2] ?? 0;
  };
  expect(length(0.35)).toBeGreaterThan(0);
  expect(length(0.35)).toBeLessThan(length(1));
});

test("languages: the monitor grows up out of the plaza and stands on its neck at rest", () => {
  const screen = (progress: number) =>
    boxes(build("languages", sampleRecap, progress), "language")[0];
  const neck = (progress: number) =>
    boxes(build("languages", sampleRecap, progress), "monitor-stand");
  const rest = screen(1);
  const early = screen(0.3);
  if (!rest || !early) throw new Error("no screen");
  expect(early.at[2] + early.size[2]).toBeLessThan(rest.at[2] + rest.size[2]);
  const top = Math.max(...neck(1).map((b) => b.at[2] + b.size[2]));
  expect(rest.at[2]).toBeCloseTo(top, 5);
});

test("projects: every stack's label and exact commits are printed at rest, and count up before", () => {
  const model = projectsModel(sampleRecap);
  const rest = printed(build("projects", sampleRecap));
  for (const stack of model.stacks) {
    // The model's figure, with its unit beside it.
    expect(rest).toContain(clip(stack.label, 14));
    expect(rest).toContain(commitsText(stack.commits));
  }
  expect(rest).toContain(model.title);
  const figure = commitsText(model.stacks[0]?.commits ?? 0);
  expect(printed(build("projects", sampleRecap, 0.3))).not.toContain(figure);
});

test("projects: no folder is there before it slides in, and none ever reads zero", () => {
  expect(printed(boxes(build("projects", sampleRecap, 0), "folder"))).toEqual([]);
  for (const progress of [0.05, 0.2, 0.5, 0.8]) {
    for (const text of printed(boxes(build("projects", sampleRecap, progress), "folder"))) {
      expect(text).not.toBe("0");
    }
  }
});

test("projects: long names are cut, an empty shelf says so", () => {
  const labels = boxes(build("projects", busyRecap), "folder").flatMap((b) =>
    (b.texts ?? []).map((t) => t.text),
  );
  for (const label of labels.filter((text) => !/ commits?$/.test(text)))
    expect(label.length).toBeLessThanOrEqual(14);
  const none = projectsModel(emptyRecap);
  const empty = build("projects", {
    ...emptyRecap,
    repositories: { ...emptyRecap.repositories, top: [] },
  });
  expect(boxes(empty, "folder")).toHaveLength(0);
  // The sign may break a long title over two rows.
  expect(printed(empty).join(" ")).toContain(none.empty ? none.title : "No repository commits yet");
});

test("projects: no station names a repository the data hides", () => {
  const hidden = withoutPrivateNames(sampleRecap);
  const model = projectsModel(hidden);
  const text = printed(boxes(build("projects", hidden), "folder"));
  // A level prints on both of its long sides, so every name appears twice; the commits are not names.
  const names = [...new Set(text.filter((t) => !/ commits?$/.test(t)))].sort();
  expect(names).toEqual(model.stacks.map((stack) => clip(stack.label, 14)).sort());
});

test("hello prints the year and the login, and the scope line when the recap is public", () => {
  const text = printed(build("hello", sampleRecap));
  expect(text).toContain("2026");
  expect(text).toContain(`@${sampleRecap.profile.login}`);
  const open = printed(
    build("hello", { ...sampleRecap, meta: { ...sampleRecap.meta, scope: "public" } }),
  );
  expect(open.join(" ")).toContain("Public GitHub activity only");
});

test("hello stands its board on a platform beside the rail, under a canopy, with a bench", () => {
  const solids = build("hello", sampleRecap);
  const [deck] = boxes(solids, "platform");
  if (!deck) throw new Error("no platform");
  const top = deck.at[2] + deck.size[2];
  expect(boxes(solids, "canopy").length).toBeGreaterThan(0);
  expect(boxes(solids, "bench").length).toBeGreaterThan(0);
  // The board's posts stand on the deck, not through it.
  for (const post of boxes(solids, "board-post")) expect(post.at[2]).toBeCloseTo(top, 5);
  // The canopy's roof is over the board, so it never hides the year or the login.
  const board = boxes(solids, "board")[0];
  const roof = Math.max(...boxes(solids, "canopy").map((b) => b.at[2] + b.size[2]));
  if (!board) throw new Error("no board");
  expect(roof).toBeGreaterThan(board.at[2] + board.size[2]);
});

test("hello breaks a long login over rows instead of printing it small", () => {
  const login = `@${busyRecap.profile.login}`;
  const text = [...new Set(printed(build("hello", busyRecap)))];
  const rows = text.filter((line) => line !== String(busyRecap.meta.year));
  expect(rows.length).toBeGreaterThan(1);
  expect(rows.join("")).toBe(login);
  for (const row of rows) expect(row.length).toBeLessThanOrEqual(20);
});

test("city prints the model's headline, the exact total and the legend of a year still running", () => {
  const model = cityModel(sampleRecap);
  const text = printed(build("city", sampleRecap));
  // The billboard may break a long line over rows, and prints each row on both of its faces.
  const rows = (lines: string[]) => [...new Set(lines)].join(" ");
  expect(rows(text)).toContain(model.headline);
  expect(text).toContain(formatCount(model.total));
  const running: RecapData = {
    ...sampleRecap,
    meta: { ...sampleRecap.meta, isFinal: false, periodEnd: "2026-11-09" },
  };
  expect(rows(printed(build("city", running)))).toContain(cityModel(running).legend ?? "");
});

test("city's billboard is only there for the overview", () => {
  expect(build("city", sampleRecap, 1, 10, 0)).toEqual([]);
  expect(build("city", sampleRecap, 1, 10, 1).length).toBeGreaterThan(0);
});

test("city's billboard is lowered in as the overview settles, not put there all at once", () => {
  const foot = (overview: number) =>
    Math.min(...boxes(build("city", sampleRecap, 1, 10, overview), "board").map((b) => b.at[2]));
  // While the camera is still near the train there is nothing: a billboard that size would fill the frame.
  expect(build("city", sampleRecap, 1, 10, 0.3)).toEqual([]);
  expect(foot(0.6)).toBeGreaterThan(foot(1) + 10);
  expect(foot(0.95)).toBeGreaterThan(foot(1));
});

test("a town lays no avenue of its own: the land's avenue runs through it", () => {
  const roads = boxes(build("busiest", sampleRecap), "scenery").filter(
    (b) => b.size[0] > 10 && Math.abs(b.size[1] - 1.5) < 0.01 && b.size[2] < 0.05,
  );
  expect(roads).toEqual([]);
});

test("closing is a party: the gate carries the date and the year, the podium the numbers", () => {
  const model = closingModel(sampleRecap);
  const all = build("closing", sampleRecap);
  const text = printed(boxes(all, "gate"));
  expect(text).toContain(model.date);
  expect(text).toContain(String(model.year));
  const podium = printed(boxes(all, "podium"));
  const { total, activeDays } = sampleRecap.contributions;
  expect(podium).toContain(formatCount(total));
  expect(podium).toContain(formatCount(activeDays));
  expect(podium).toContain("contributions");
  expect(podium).toContain("active days");
  if (sampleRecap.identity.archetype) expect(podium).toContain(model.lines[2] ?? "");
  expect(boxes(all, "trophy").length).toBeGreaterThan(0);
  // No old billboard across the rail.
  expect(boxes(all, "board")).toEqual([]);
});

test("closing's gate is a finish arch, a checkered line crosses the plaza, and the podium is white", () => {
  const all = build("closing", sampleRecap);
  const banner = boxes(all, "gate")[0] as Box;
  // Two green pillars, one past each end of the banner.
  const pillars = boxes(all, "arch-pillar");
  expect(pillars).toHaveLength(2);
  const mid = (b: Box) => b.at[0] + b.size[0] / 2;
  const ends = pillars.map(mid).sort((a, b) => a - b);
  expect(ends[0] ?? 0).toBeLessThan(banner.at[0]);
  expect(ends[1] ?? 0).toBeGreaterThan(banner.at[0] + banner.size[0]);
  // The banner's checkered edges, and the finish line's squares.
  const squares = (box: Box) => (box.decals ?? []).filter((d) => d.fill === "#f0f3f6").length;
  expect(squares(banner)).toBeGreaterThanOrEqual(16);
  const line = boxes(all, "finish-line");
  expect(line).toHaveLength(1);
  expect(squares(line[0] as Box)).toBeGreaterThanOrEqual(8);
  // White steps, with their words in dark ink so they read.
  for (const step of boxes(all, "podium")) {
    expect(step.tone.left).toBe("#e6e9ec");
    for (const text of step.texts ?? []) expect(text.fill).not.toBe("#ffffff");
  }
});

test("closing's twelve month bars stand as tall as each month's contributions", () => {
  const bars = boxes(build("closing", sampleRecap), "month");
  expect(bars).toHaveLength(12);
  const monthly = sampleRecap.contributions.monthly;
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 12; j++) {
      if ((monthly[i] ?? 0) > (monthly[j] ?? 0)) {
        expect(bars[i]?.size[2] ?? 0).toBeGreaterThan(bars[j]?.size[2] ?? 0);
      }
    }
  }
});

test("closing's party is lowered in as the train arrives, never put there at once", () => {
  const foot = (progress: number, tag: string) =>
    Math.min(...boxes(build("closing", sampleRecap, progress), tag).map((b) => b.at[2]));
  for (const tag of ["gate", "podium", "trophy"]) {
    expect(foot(0.5, tag)).toBeGreaterThan(foot(1, tag) + 1);
  }
});

test("closing's balloons float on strings, and the party has its carpet, gifts and lights", () => {
  const all = build("closing", sampleRecap);
  const strings = boxes(all, "balloon-string");
  const balloons = all.filter((s) => s.kind === "ball" && s.r >= 0.25);
  expect(strings.length).toBeGreaterThanOrEqual(10);
  expect(balloons).toHaveLength(strings.length);
  // Every balloon is just above the top of a string.
  for (const balloon of balloons) {
    if (balloon.kind !== "ball") continue;
    const tied = strings.some((t) => {
      const top = t.at[2] + t.size[2];
      return Math.abs(balloon.c[2] - balloon.r - top) < 0.15;
    });
    expect(tied).toBe(true);
  }
  expect(boxes(all, "carpet").length).toBeGreaterThan(0);
  expect(boxes(all, "gift").length).toBeGreaterThanOrEqual(3);
  expect(boxes(all, "spotlight").length).toBeGreaterThanOrEqual(2);
});

test("closing without an archetype still has a full podium", () => {
  const text = printed(boxes(build("closing", emptyRecap), "podium"));
  expect(text).toContain("0");
  expect(text.length).toBeGreaterThanOrEqual(5);
});

test("a station at rest is the same 60 frames later, and still moving in between", () => {
  for (const kind of [
    "hello",
    "first-day",
    "private",
    "city",
    "busiest",
    "rhythm",
    "languages",
    "projects",
    "community",
    "engineering",
    "archetype",
    "versus",
    "closing",
  ] as const) {
    expect(build(kind, sampleRecap, 1, 10)).toEqual(build(kind, sampleRecap, 1, 70));
  }
  expect(build("closing", sampleRecap, 1, 10)).not.toEqual(build("closing", sampleRecap, 1, 25));
});

test("first-day: a calendar page carries the month, the day and the weekday, the sign the title", () => {
  const model = firstDayModel(sampleRecap);
  if (!model) throw new Error("the sample has a first day");
  const all = build("first-day", sampleRecap);
  const [month = "", day = ""] = model.date.split(" ");
  expect(printed(boxes(all, "calendar"))).toEqual(
    expect.arrayContaining([month.toUpperCase(), day, model.weekday]),
  );
  // The square lies on a stepped plinth, each step narrower than the one under it.
  const steps = boxes(all, "plinth").sort((a, b) => a.at[2] - b.at[2]);
  expect(steps).toHaveLength(3);
  for (let k = 1; k < steps.length; k++)
    expect(steps[k]?.size[0] ?? 0).toBeLessThan(steps[k - 1]?.size[0] ?? 0);
  const square = boxes(all, "first-square")[0];
  const last = steps[2];
  if (!square || !last) throw new Error("no square");
  expect(square.at[2]).toBeCloseTo(last.at[2] + last.size[2], 5);
  expect(printed(all)).toContain("First square");
  expect(boxes(all, "first-square")).toHaveLength(1);
});

test("first-day: the wall shows the year's first weeks: empty before the first day, that day lit, the rest dim", () => {
  const cells = firstWeeks(sampleRecap);
  const first = cells.filter((cell) => cell.state === "first");
  expect(first).toHaveLength(1);
  // The sample's first contribution is on its first calendar day with a count: every day before
  // it is empty and none after it is claimed.
  const days = sampleRecap.contributions.calendar;
  const index = days.findIndex((day) => day.count > 0);
  const offset = new Date(`${days[0]?.date}T00:00:00Z`).getUTCDay();
  expect(first[0]).toMatchObject({
    col: Math.floor((index + offset) / 7),
    row: (index + offset) % 7,
  });
  expect(cells.filter((cell) => cell.state === "empty")).toHaveLength(index);
  expect(
    cells.every((cell) => cell.col >= 0 && cell.col < 12 && cell.row >= 0 && cell.row < 7),
  ).toBe(true);
  // On the wall the lit cell is the only green one, and it lights as the train comes to rest.
  const green = (progress: number) =>
    (boxes(build("first-day", sampleRecap, progress), "graph-wall")[0]?.decals ?? []).filter(
      (d) => d.fill === "#39d353" && d.rect[3] - d.rect[1] > 0.05,
    ).length;
  expect(green(0.5)).toBe(0);
  expect(green(1)).toBe(2);
  // The calendar page is lowered in with the build.
  expect(boxes(build("first-day", sampleRecap, 0), "calendar")).toHaveLength(0);
  expect(boxes(build("first-day", sampleRecap, 1), "calendar").length).toBeGreaterThan(0);
});

test("first-day: a first contribution late in the year is shown from four weeks before it", () => {
  const late: RecapData = {
    ...sampleRecap,
    contributions: {
      ...sampleRecap.contributions,
      calendar: sampleRecap.contributions.calendar.map((day, i) => ({
        ...day,
        count: i < 200 ? 0 : day.count || 1,
      })),
    },
  };
  const cells = firstWeeks(late);
  const first = cells.find((cell) => cell.state === "first");
  expect(first?.col).toBe(4);
  expect(cells.filter((cell) => cell.col < 4).every((cell) => cell.state === "empty")).toBe(true);
});

test("first-day: a year with no contributions has a wall of empty days, no calendar page and no date, and says so", () => {
  const all = build("first-day", emptyRecap);
  expect(firstDayModel(emptyRecap)).toBeNull();
  expect(boxes(all, "calendar")).toHaveLength(0);
  expect(firstWeeks(emptyRecap).every((cell) => cell.state === "empty")).toBe(true);
  expect(printed(all).join(" ")).toContain("A blank graph: no contributions this year");
});

test("the stations' fittings: a siding and couplings, folder tabs, a stepped fulcrum and spare weights", () => {
  // rhythm: one length of track for the one row, and a coupling between each pair of wagons.
  const week = build("rhythm", sampleRecap);
  expect(boxes(week, "siding")).toHaveLength(1);
  expect(boxes(week, "coupling")).toHaveLength(6);
  for (const tag of ["siding", "coupling", "cargo"]) expect(printed(boxes(week, tag))).toEqual([]);
  // A coupling stands in the gap between two wagons and touches neither.
  const wagons = boxes(week, "wagon").sort((a, b) => a.at[0] - b.at[0]);
  const link = boxes(week, "coupling").sort((a, b) => a.at[0] - b.at[0])[0] as Box;
  expect(link.at[0]).toBeGreaterThan((wagons[0]?.at[0] ?? 0) + (wagons[0]?.size[0] ?? 0));
  expect(link.at[0] + link.size[0]).toBeLessThan(wagons[1]?.at[0] ?? 0);
  // projects: every folder has a tab.
  for (const box of boxes(build("projects", sampleRecap), "folder"))
    expect(
      (box.decals ?? []).some((d) => d.on === "sides" && d.rect[0] > 0 && d.rect[1] > 0.5),
    ).toBe(true);
  // versus: the post is a foot and a column, each pan hangs on a rod, a yoke and two chains, and
  // three small weights stand by, largest first.
  const scale = build("versus", sampleRecap);
  expect(boxes(scale, "fulcrum")).toHaveLength(2);
  expect(boxes(scale, "chain")).toHaveLength(8);
  const spare = boxes(scale, "spare-weight");
  expect(spare.map((b) => b.size[0])).toEqual([0.7, 0.52, 0.38]);
  expect(printed(spare)).toEqual([]);
});

const withPrivate = (privateCount: RecapData["contributions"]["privateCount"]): RecapData => ({
  ...sampleRecap,
  contributions: { ...sampleRecap.contributions, privateCount },
});

test("private: the vault carries the count, the sign the model's phrase, and nothing is named", () => {
  const all = build("private", sampleRecap);
  expect(printed(boxes(all, "vault"))).toContain("210");
  expect(printed(all).join(" ")).toContain("private contributions, counted");
  const text = printed(all).join(" ");
  for (const repo of sampleRecap.repositories.top) {
    for (const part of repo.nameWithOwner.split("/")) expect(text).not.toContain(part);
  }
});

test("private: the vault has its fittings, a cabinet of deposit boxes, a keypad and two lamps lit in turn", () => {
  const all = build("private", sampleRecap, 1, 10);
  const vault = boxes(all, "vault")[0] as Box;
  // Rivets, hinges and the bolts round the door: far more paint than the bare block had.
  expect((vault.decals ?? []).length).toBeGreaterThan(30);
  expect(boxes(all, "lockers")).toHaveLength(1);
  expect(boxes(all, "keypad")).toHaveLength(2);
  // None of it prints a word or a number: the count is on the vault alone.
  for (const tag of ["lockers", "keypad", "warning-lamp", "base"]) {
    expect(printed(boxes(all, tag))).toEqual([]);
  }
  const lit = (frame: number) =>
    boxes(build("private", sampleRecap, 1, frame), "warning-lamp").map((b) => b.tone.left);
  expect(lit(10)).not.toEqual(lit(40));
  expect(lit(70)).toEqual(lit(10));
  // An open, empty vault has no bolts shot: fewer fittings than a shut one.
  const empty = boxes(
    build("private", withPrivate({ status: "ok", value: 0, estimated: false })),
    "vault",
  )[0];
  expect((empty?.decals ?? []).length).toBeLessThan((vault.decals ?? []).length);
});

test("private: an estimated count says about", () => {
  const all = build("private", withPrivate({ status: "ok", value: 1500, estimated: true }));
  expect(printed(boxes(all, "vault"))).toContain("about 1,500");
});

test("private: none and unavailable print their own words and no figure, never a zero", () => {
  const none = printed(build("private", withPrivate({ status: "ok", value: 0, estimated: false })));
  expect(none.join(" ")).toContain("Nothing private this year");
  const unread = printed(
    build("private", withPrivate({ status: "unavailable", reason: "not granted" })),
  );
  expect(unread.join(" ")).toContain("Private contributions couldn't be read");
  for (const text of [...none, ...unread]) expect(text).not.toMatch(/\d/);
});

test("private: a count not shared publicly says so, never that there was nothing", () => {
  const text = printed(
    build("private", withPrivate({ status: "unavailable", reason: NOT_SHARED_PUBLICLY })),
  ).join(" ");
  expect(text).toContain("Private work isn't shown publicly");
  expect(text).not.toContain("Nothing private");
  expect(text).not.toContain("couldn't be read");
});

test("private: the count rises as the vault lands and never reads zero", () => {
  for (const progress of [0.1, 0.4, 0.8]) {
    const texts = printed(boxes(build("private", sampleRecap, progress), "vault"));
    expect(texts).not.toContain("0");
    expect(texts).not.toContain("210");
  }
  expect(boxes(build("private", sampleRecap, 0), "vault")).toHaveLength(0);
});

test("busiest: the month lies on the plaza as a page, its days as blocks, the busiest day a tower", () => {
  const model = busiestModel(sampleRecap);
  if (!model) throw new Error("the sample has a busiest day");
  const all = build("busiest", sampleRecap);
  const days = monthDays(sampleRecap);
  const busy = sampleRecap.contributions.busiestDay?.date ?? "";
  // Every day of the month is on the page, in its weekday's column.
  expect(days.length).toBe(new Date(Date.UTC(2026, Number(busy.slice(5, 7)), 0)).getUTCDate());
  for (const day of days) expect(day.col).toBe(new Date(`${day.date}T00:00:00Z`).getUTCDay());
  expect(boxes(all, "month-floor")).toHaveLength(1);
  // A block for each other day with contributions; the busiest day is the tower instead.
  const others = days.filter((day) => day.count > 0 && day.date !== busy);
  expect(boxes(all, "day-block")).toHaveLength(others.length);
  const tower = boxes(all, "record-tower");
  const top = Math.max(...tower.map((b) => b.at[2] + b.size[2]));
  for (const block of boxes(all, "day-block"))
    expect(block.at[2] + block.size[2]).toBeLessThan(top);
  // The month's name on the band behind, the day and its count on the sign and the tag.
  const month = new Date(`${busy}T00:00:00Z`)
    .toLocaleString("en-US", { month: "long", timeZone: "UTC" })
    .toUpperCase();
  expect(printed(boxes(all, "calendar"))).toContain(month);
  const text = printed(all);
  expect(text).toContain(model.headline);
  expect(text).toContain(`${model.weekday}, ${model.date}`);
  expect(text).toContain(`${formatCount(model.count)} contributions`);
  expect(printed(boxes(all, "count-tag"))).toContain(formatCount(model.count));
});

test("busiest: the sign says one contribution in the singular", () => {
  const one: RecapData = {
    ...sampleRecap,
    contributions: { ...sampleRecap.contributions, busiestDay: { date: "2026-03-04", count: 1 } },
  };
  const text = printed(build("busiest", one));
  expect(text).toContain("1 contribution");
  expect(text.join(" ")).not.toContain("1 contributions");
});

test("busiest: the tower goes up on the way in, and the count block only ever shows the exact count", () => {
  const model = busiestModel(sampleRecap);
  expect(boxes(build("busiest", sampleRecap, 0), "record-tower")).toHaveLength(0);
  const half = boxes(build("busiest", sampleRecap, 0.5), "record-tower").length;
  expect(half).toBeLessThan(boxes(build("busiest", sampleRecap, 1), "record-tower").length);
  for (const progress of [0.4, 0.7, 1]) {
    const tag = printed(boxes(build("busiest", sampleRecap, progress), "count-tag"));
    for (const text of tag) expect(text).toBe(formatCount(model?.count ?? 0));
  }
});

test("busiest: the plate on the tower turns about the tower, and is back after 60 frames", () => {
  const plate = (frame: number) => boxes(build("busiest", sampleRecap, 1, frame), "medal")[0];
  expect(plate(10)?.yaw).not.toBe(plate(25)?.yaw);
  expect(plate(70)?.yaw).toBeCloseTo(plate(10)?.yaw ?? 0);
  // It stands over the tower's top tier: same middle on the ground, and above it.
  const tiers = boxes(build("busiest", sampleRecap, 1, 10), "record-tower");
  const highest = tiers.reduce((a, b) => (b.size[0] > 0.5 && b.at[2] > a.at[2] ? b : a));
  const medal = plate(10);
  if (!medal) throw new Error("no plate");
  expect(medal.at[2]).toBeGreaterThan(highest.at[2] + highest.size[2]);
  expect(printed([medal])).toContain("#1");
});

test("rhythm: seven wagons, Sunday to Saturday, each with its day and its count", () => {
  const model = rhythmModel(sampleRecap);
  const wagons = boxes(build("rhythm", sampleRecap), "wagon");
  expect(wagons).toHaveLength(7);
  wagons.forEach((wagon, i) => {
    const car = model.cars[i];
    expect(printed([wagon])).toEqual(
      expect.arrayContaining([car?.day ?? "", formatCount(car?.count ?? 0)]),
    );
  });
  // The sign may break the title over two rows.
  expect(printed(build("rhythm", sampleRecap)).join(" ")).toContain(model.title);
});

test("rhythm: cargo is as tall as the weekday's share of the busiest, and a day with nothing has none", () => {
  const quiet: RecapData = {
    ...sampleRecap,
    contributions: { ...sampleRecap.contributions, weekday: [0, 220, 240, 230, 210, 190, 104] },
  };
  const model = rhythmModel(quiet);
  const cargo = boxes(build("rhythm", quiet), "cargo");
  // Sunday has nothing to carry.
  expect(cargo).toHaveLength(6);
  const tallest = Math.max(...cargo.map((box) => box.size[2]));
  const fills = model.cars.filter((car) => car.count > 0).map((car) => car.fill);
  cargo.forEach((box, i) => {
    expect(box.size[2] / tallest).toBeCloseTo(fills[i] ?? 0);
  });
});

test("rhythm: a load reads as crates, a row of them to each half unit of its height", () => {
  for (const box of boxes(build("rhythm", sampleRecap), "cargo")) {
    const rows = Math.max(1, Math.round(box.size[2] / 0.5));
    const decals = box.decals ?? [];
    // Seams between the rows of crates run across every side face.
    const across = decals.filter(
      (d) => d.on === "sides" && d.rect[0] === 0 && d.rect[2] === 1 && d.rect[3] - d.rect[1] < 0.1,
    );
    expect(across).toHaveLength(rows - 1);
    // Seams between crates side by side, on the sides and the top.
    expect(
      decals.filter((d) => d.on === "sides" && d.rect[1] === 0 && d.rect[3] === 1),
    ).toHaveLength(2);
    expect(decals.filter((d) => d.on === "top").length).toBeGreaterThanOrEqual(3);
  }
});

test("rhythm: a narrow frame stands four wagons behind and three in front; a wide one keeps a row", () => {
  const city = buildCity(sampleRecap);
  const stop = rideStops(sampleRecap, city).find((x) => x.kind === "rhythm");
  if (!stop) throw new Error("no stop");
  const station = STATIONS.rhythm as NonNullable<typeof STATIONS.rhythm>;
  const rows = (layout: "portrait" | "compact" | "landscape") =>
    new Set(
      boxes(station(stationContext(sampleRecap, city, stop, 1, 0, 0, layout)), "wagon").map((b) =>
        b.at[2].toFixed(2),
      ),
    ).size;
  expect(rows("landscape")).toBe(1);
  expect(rows("portrait")).toBe(2);
  expect(rows("compact")).toBe(2);
});

test("rhythm: counts rise as the wagons land, and a year with nothing says so", () => {
  const model = rhythmModel(sampleRecap);
  const top = formatCount(model.busiest?.count ?? 0);
  expect(boxes(build("rhythm", sampleRecap, 0), "wagon")).toHaveLength(0);
  expect(printed(build("rhythm", sampleRecap, 0.6))).not.toContain(top);
  const none = rhythmModel(emptyRecap);
  const empty = build("rhythm", emptyRecap);
  expect(boxes(empty, "wagon")).toHaveLength(7);
  expect(boxes(empty, "cargo")).toHaveLength(0);
  expect(printed(empty).join(" ")).toContain(none.caption);
});

const withCommunity = (community: Partial<RecapData["community"]>): RecapData => ({
  ...sampleRecap,
  community: { ...sampleRecap.community, ...community },
});

test("community: a plinth before the observatory carries the stars, the sign says what they are and the forks", () => {
  const model = skyModel(sampleRecap);
  const all = build("community", sampleRecap);
  expect(printed(boxes(all, "plinth"))).toContain(countText(model.stars.value, false));
  expect(printed(boxes(all, "observatory"))).toEqual([]);
  // The plinth stands between the hall and the rail, on the plaza.
  const city = buildCity(sampleRecap);
  const stop = rideStops(sampleRecap, city).find((x) => x.kind === "community");
  if (!stop) throw new Error("no stop");
  const c = stationContext(sampleRecap, city, stop, 1, 0, 0).c;
  // A part's box is stored unturned about its pivot, so its offset across is read straight off.
  const across = (box: Box) => (box.at[1] + box.size[1] / 2 - c[1]) * stop.side;
  const plinth = boxes(all, "plinth")[0] as Box;
  expect(across(plinth)).toBeGreaterThan(across(boxes(all, "observatory")[0] as Box));
  expect(plinth.at[2]).toBeCloseTo(c[2] + PLAZA_TOP);
  const text = printed(all).join(" ");
  expect(text).toContain(model.stars.label);
  expect(text).toContain(`${countText(model.forks.value, false)} ${model.forks.label}`);
});

test("community: the dome is stepped and slit, and a telescope stands beside the hall", () => {
  const all = build("community", sampleRecap);
  const dome = boxes(all, "dome");
  expect(dome).toHaveLength(5);
  // Each step is narrower than the one under it, and carries the slit.
  dome.forEach((step, i) => {
    if (i > 0) expect(step.size[0]).toBeLessThan(dome[i - 1]?.size[0] ?? 0);
    expect((step.decals ?? []).some((d) => d.fill === "#0d1117")).toBe(true);
  });
  expect(boxes(all, "telescope")).toHaveLength(2);
  expect(printed(boxes(all, "telescope"))).toEqual([]);
});

test("community: one small star per star earned, up to a sky that still reads", () => {
  expect(boxes(build("community", sampleRecap), "star")).toHaveLength(28);
  const few = withCommunity({ starsGained: { status: "ok", value: 5, estimated: false } });
  expect(boxes(build("community", few), "star")).toHaveLength(5);
});

test("community: no stars is said in words, with no figure on the plinth and no small stars", () => {
  const none = withCommunity({ starsGained: { status: "ok", value: 0, estimated: false } });
  const all = build("community", none);
  expect(printed(boxes(all, "plinth"))).toEqual([]);
  expect(boxes(all, "star")).toHaveLength(0);
  expect(printed(all).join(" ")).toContain("No stars this year");
});

test("community: a total is never passed off as this year's gain, and an estimate says about", () => {
  const totals = withCommunity({ starsGained: { status: "unavailable", reason: "no history" } });
  expect(printed(build("community", totals)).join(" ")).toContain("stars on your repositories");
  const rough = withCommunity({ starsGained: { status: "ok", value: 12_900, estimated: true } });
  expect(printed(boxes(build("community", rough), "plinth"))).toContain(countText(12_900, true));
});

test("engineering: the board carries the model's three rows", () => {
  const model = planesModel(sampleRecap);
  const text = printed(boxes(build("engineering", sampleRecap), "pr-board"));
  for (const row of model.rows) {
    expect(text).toContain(row.label);
    if (row.value) expect(text).toContain(row.value);
  }
});

test("engineering: a git graph: grey commits on main, a purple branch merged back for each merged, a green one left open for each open", () => {
  const model = planesModel(sampleRecap);
  const city = buildCity(sampleRecap);
  const stop = rideStops(sampleRecap, city).find((x) => x.kind === "engineering");
  if (!stop) throw new Error("no stop");
  const c = stationContext(sampleRecap, city, stop, 1, 0, 0).c;
  // A part's box is stored unturned about its pivot, so its offset across is read straight off.
  const across = (box: Box) => (box.at[1] + box.size[1] / 2 - c[1]) * stop.side;
  const all = build("engineering", sampleRecap);
  const main = boxes(all, "main-commit");
  const merged = boxes(all, "pr-merged");
  const open = boxes(all, "pr-open");
  expect(main.length).toBeGreaterThan(model.drawnLanded);
  const branches = {
    merged: Math.min(model.drawnLanded, GRAPH_CAP.merged),
    open: Math.min(model.drawnFlying, GRAPH_CAP.open),
  };
  expect(branches.merged).toBeGreaterThan(0);
  expect(merged).toHaveLength(branches.merged);
  // An open branch has two commits on it.
  expect(open).toHaveLength(branches.open * 2);
  // Main runs in one row by the rail; merged commits lie behind it, open ones further back still.
  const line = across(main[0] as Box);
  for (const commit of main) expect(across(commit)).toBeCloseTo(line);
  for (const commit of merged) expect(across(commit)).toBeLessThan(line);
  for (const commit of open) expect(across(commit)).toBeLessThan(Math.min(...merged.map(across)));
  // A merged branch leaves main and comes back to it; an open one only leaves.
  expect(boxes(all, "merged-edge")).toHaveLength(branches.merged * 2);
  expect(boxes(all, "open-edge")).toHaveLength(branches.open * 2);
  expect(printed([...main, ...merged, ...open])).toEqual([]);
  // Main is there before anything is built; the branches are not.
  const bare = build("engineering", sampleRecap, 0);
  expect(boxes(bare, "main-commit")).toHaveLength(main.length);
  expect(boxes(bare, "pr-merged")).toHaveLength(0);
  expect(boxes(bare, "pr-board")).toHaveLength(0);
});

test("engineering: a signal stands at each end of the board, and their lights change over", () => {
  const all = build("engineering", sampleRecap, 1, 10);
  const board = boxes(all, "pr-board")[0] as Box;
  const signals = boxes(all, "signal");
  expect(signals).toHaveLength(4);
  for (const signal of signals) {
    const mid = signal.at[0] + signal.size[0] / 2;
    expect(mid < board.at[0] || mid > board.at[0] + board.size[0]).toBe(true);
  }
  const lit = (frame: number) =>
    boxes(build("engineering", sampleRecap, 1, frame), "signal")
      .flatMap((b) => b.decals ?? [])
      .map((d) => d.fill)
      .join();
  expect(lit(10)).not.toBe(lit(40));
  expect(lit(70)).toBe(lit(10));
});

test("engineering: merged unknown puts no wagon on the main line and says so in words, with no figure", () => {
  const unknown: RecapData = {
    ...sampleRecap,
    engineering: {
      ...sampleRecap.engineering,
      prsMerged: { status: "unavailable", reason: "not counted" },
    },
  };
  const all = build("engineering", unknown);
  expect(boxes(all, "pr-merged")).toHaveLength(0);
  const text = printed(boxes(all, "pr-board"));
  expect(text).toContain("merged: couldn't be read");
  // Two rows have figures; the third is a sentence.
  expect(text.filter((line) => /^[\d,.k]+$/.test(line))).toHaveLength(2);
});

test("engineering: the branches grow out of the plaza, and the figures rise as the board lands", () => {
  const height = (progress: number, tag: string) =>
    Math.max(0, ...boxes(build("engineering", sampleRecap, progress), tag).map((b) => b.size[2]));
  expect(height(0.4, "pr-merged")).toBeGreaterThan(0);
  expect(height(0.4, "pr-merged")).toBeLessThan(height(1, "pr-merged"));
  expect(boxes(build("engineering", sampleRecap, 0.45), "pr-open")).toHaveLength(0);
  expect(height(1, "pr-open")).toBeCloseTo(height(1, "pr-merged"));
  const sent = planesModel(sampleRecap).rows[0].value ?? "";
  expect(boxes(build("engineering", sampleRecap, 0), "pr-board")).toHaveLength(0);
  expect(printed(build("engineering", sampleRecap, 0.5))).not.toContain(sent);
  expect(printed(build("engineering", sampleRecap, 0.5))).not.toContain("0");
});

test("archetype: the picture is the station: Cell in costume with what floats round it, large on the stage", () => {
  const model = archetypeModel(sampleRecap);
  if (!model) throw new Error("the sample has an archetype");
  const all = build("archetype", sampleRecap, 1, 0);
  const figures = all.filter((solid) => solid.kind === "picture");
  expect(figures).toHaveLength(1);
  const figure = figures[0];
  if (figure?.kind !== "picture") throw new Error("no figure");
  // The archetype's Blender still, the same file the pages show (ADR-0039).
  expect(figure.href).toContain(`art/skin-${model.id}.webp`);
  // It stands on the stage. Apart from its title board, which the next test places, nothing
  // rises anywhere near it: it reaches twice as high as any other box.
  const stage = boxes(all, "stage")[0];
  expect(figure.c[2]).toBeCloseTo((stage?.at[2] ?? 0) + (stage?.size[2] ?? 0));
  const boxTops = all.flatMap((solid) =>
    solid.kind === "box" && !["board", "board-post"].includes(solid.tag ?? "")
      ? [solid.at[2] + solid.size[2]]
      : [],
  );
  expect(figure.reach).toBeGreaterThan(5);
  expect(Math.max(...boxTops)).toBeLessThan((figure.reach ?? 0) / 2);
  // The block is wider than its stage: the picture itself tells the camera how far it reaches.
  expect(figure.spread).toBeGreaterThan((stage?.size[0] ?? 0) / 2);
});

test("archetype: the figure is one still, the same in every frame", () => {
  const href = (frame: number) => {
    const figure = build("archetype", sampleRecap, 1, frame).find((s) => s.kind === "picture");
    return figure?.kind === "picture" ? figure.href : "";
  };
  const seen = new Set(Array.from({ length: 60 }, (_, frame) => href(frame)));
  expect(seen.size).toBe(1);
  // The canvas loads exactly the file the station draws.
  const listed = archetypeFigures(sampleRecap);
  expect(listed).toHaveLength(1);
  expect(href(0).endsWith(listed[0] ?? "-")).toBe(true);
  expect(archetypeFigures(emptyRecap)).toEqual(["art/cutout-cell-think.png"]);
});

test("archetype: the title board stands behind the picture, never between it and the rail", () => {
  const city = buildCity(sampleRecap);
  const stop = rideStops(sampleRecap, city).find((s) => s.kind === "archetype");
  if (!stop) throw new Error("no archetype stop");
  for (const layout of ["portrait", "compact", "landscape"] as const) {
    const ctx = stationContext(sampleRecap, city, stop, 1, 0, 0, layout);
    const all = archetype(ctx);
    const board = boxes(all, "board")[0];
    const figure = all.find((solid) => solid.kind === "picture");
    if (!board || figure?.kind !== "picture") throw new Error("no board or no figure");
    // A part is placed across the rail from the plaza's middle, and the rail is on `stop.side`.
    const across = board.at[1] + board.size[1] / 2 - (board.pivot?.[1] ?? 0);
    expect({ layout, behind: across * stop.side < 0 }).toEqual({ layout, behind: true });
    // Its foot is at the roofs where the frame is narrow; lower, beside the towers, where it is wide.
    const under = figure.c[2] + (figure.reach ?? 0) - board.at[2];
    const atRoofs = under < 1;
    expect({ layout, atRoofs }).toEqual({ layout, atRoofs: layout !== "landscape" });
  }
});

test("archetype: the board carries the intro and the title, and nothing else", () => {
  const model = archetypeModel(sampleRecap);
  if (!model) throw new Error("the sample has an archetype");
  const lines = [...new Set(printed(boxes(build("archetype", sampleRecap), "board")))];
  expect(lines).toEqual([model.intro, model.title]);
  // The reasons are not printed at this stop: the picture carries it.
  for (const reason of model.reasons)
    expect(printed(build("archetype", sampleRecap))).not.toContain(reason);
});

test("archetype: with no style to name the board says so, and Cell stands there thinking", () => {
  const all = build("archetype", emptyRecap);
  expect(archetypeModel(emptyRecap)).toBeNull();
  expect([...new Set(printed(boxes(all, "board")))].join(" ")).toContain(ARCHETYPE_NONE);
  const figures = all.filter((solid) => solid.kind === "picture");
  expect(figures).toHaveLength(1);
  expect(figures[0]?.kind === "picture" ? figures[0].href : "").toContain(
    "art/cutout-cell-think.png",
  );
});

test("archetype: the board's bulbs chase, the board is always there, and the figure steps on as the train pulls in", () => {
  const bulbs = (frame: number) =>
    (boxes(build("archetype", sampleRecap, 1, frame), "board")[0]?.decals ?? []).map((d) => d.fill);
  expect(bulbs(10)).not.toEqual(bulbs(25));
  expect(bulbs(70)).toEqual(bulbs(10));
  const before = build("archetype", sampleRecap, 0);
  expect(boxes(before, "board")).toHaveLength(1);
  expect(before.filter((solid) => solid.kind === "picture")).toHaveLength(0);
});

const withLastYear = (contributions: number): RecapData => {
  const prev = sampleRecap.previousYear;
  if (prev.status !== "ok") throw new Error("the sample has a last year");
  return {
    ...sampleRecap,
    previousYear: {
      ...prev,
      value: { ...prev.value, sameSpan: { ...prev.value.sameSpan, contributions } },
    },
  };
};
const noLastYear: RecapData = {
  ...sampleRecap,
  previousYear: { status: "unavailable", reason: "not fetched" },
};

/** The parts of the versus scale on last year's end (behind) and this year's (ahead). */
function scaleEnds(data: RecapData, progress = 1) {
  const city = buildCity(data);
  const stop = rideStops(data, city).find((x) => x.kind === "versus");
  if (!stop) throw new Error("no stop");
  const all = build("versus", data, progress);
  const c = stationContext(data, city, stop, 1, 0, 0).c;
  // A part's box is stored unturned about its pivot, so its offset along is read straight off.
  const along = (box: Box) => box.at[0] + box.size[0] / 2 - c[0];
  const end = (sign: number) => ({
    pan: boxes(all, "pan").find((b) => Math.sign(along(b)) === sign),
    load: boxes(all, "load").filter((b) => Math.sign(along(b)) === sign),
    sign: boxes(all, "year-sign").find((b) => Math.sign(along(b)) === sign),
  });
  return { all, last: end(-1), current: end(1) };
}

test("versus: each year's sign carries its year and its exact value, the boards the change and the span", () => {
  const model = seesawModel(sampleRecap);
  if ("unavailable" in model) throw new Error("the sample has a last year");
  const { all, last, current } = scaleEnds(sampleRecap);
  expect(boxes(all, "year-sign")).toHaveLength(2);
  expect(printed([last.sign as Box])).toEqual(
    expect.arrayContaining([String(model.last.year), formatCount(model.last.value)]),
  );
  expect(printed([current.sign as Box])).toEqual(
    expect.arrayContaining([String(model.current.year), formatCount(model.current.value)]),
  );
  // Nothing on the scale itself is printed: the blocks are the weight, the signs the figures.
  expect(printed([...boxes(all, "pan"), ...boxes(all, "load"), ...boxes(all, "beam")])).toEqual([]);
  const sign = printed(all).join(" ");
  expect(printed(all)).toContain("Contributions, year over year");
  expect(printed(all)).toContain(model.span);
  expect(sign).toContain(model.change);
});

test("versus: the heavier year's pan hangs lower and carries more blocks, one unit for both", () => {
  const up = scaleEnds(withLastYear(400));
  expect(up.current.pan?.at[2] ?? 0).toBeLessThan(up.last.pan?.at[2] ?? 0);
  expect(up.current.load.length).toBeGreaterThan(up.last.load.length);
  expect(up.last.load.length).toBeGreaterThan(0);
  const down = scaleEnds(withLastYear(5000));
  expect(down.current.pan?.at[2] ?? 0).toBeGreaterThan(down.last.pan?.at[2] ?? 0);
  expect(down.current.load.length).toBeLessThan(down.last.load.length);
  const level = scaleEnds(withLastYear(sampleRecap.contributions.total));
  expect(level.current.pan?.at[2] ?? 0).toBeCloseTo(level.last.pan?.at[2] ?? 0);
  expect(level.current.load).toHaveLength(level.last.load.length);
  // However large the year, the pile stays one a pan can hold.
  const huge = scaleEnds(withLastYear(250_000));
  expect(huge.last.load.length).toBeLessThanOrEqual(24);
  expect(huge.current.load.length).toBeGreaterThan(0);
});

test("versus: last year unread is a covered load with no figure, never a zero", () => {
  const { all, last } = scaleEnds(noLastYear);
  const model = seesawModel(noLastYear);
  expect(boxes(all, "year-sign")).toHaveLength(1);
  expect(boxes(all, "covered")).toHaveLength(1);
  expect(last.load).toHaveLength(0);
  expect(printed(boxes(all, "covered"))).toEqual([]);
  expect(printed(boxes(all, "year-sign"))).toEqual(
    expect.arrayContaining([String(model.current.year), formatCount(model.current.value)]),
  );
  // The sign may break the line over two rows, and prints each row on both of its faces.
  expect([...new Set(printed(all))].join(" ")).toContain("Last year couldn't be read from GitHub");
  expect(printed(all)).not.toContain("0");
  // Nothing to weigh against: the beam stays level.
  const beam = boxes(all, "beam").map((b) => b.at[2]);
  expect(Math.max(...beam) - Math.min(...beam)).toBeCloseTo(0);
});

test("versus: the scale grows up out of the plaza, the blocks come on after, and the figures are exact at rest", () => {
  const top = (progress: number) =>
    Math.max(0, ...boxes(build("versus", sampleRecap, progress), "beam").map((b) => b.at[2]));
  expect(top(0)).toBe(0);
  expect(top(0.15)).toBeGreaterThan(0);
  expect(top(0.15)).toBeLessThan(top(1));
  expect(boxes(build("versus", sampleRecap, 0.2), "load")).toHaveLength(0);
  const model = seesawModel(sampleRecap);
  const midway = printed(boxes(build("versus", sampleRecap, 0.5), "year-sign"));
  expect(midway).not.toContain(formatCount(model.current.value));
  expect(midway).not.toContain("0");
});

test("plaza lamps glow, and only lamp-coloured boxes do", () => {
  for (const kind of Object.keys(STATIONS) as StopKind[]) {
    const solids = build(kind, sampleRecap);
    for (const s of solids) {
      if (s.kind === "box" && s.glow) expect(s.tone).toBe(TONE.lamp);
    }
  }
  const lamps = build("community", sampleRecap).filter(
    (s): s is Box => s.kind === "box" && s.tag === "bollard" && s.tone === TONE.lamp,
  );
  expect(lamps.length).toBeGreaterThan(0);
  for (const lamp of lamps) expect(lamp.glow).toBe(true);
});

test("a station's hero casts contact shadows on its plaza", () => {
  expect(boxes(build("community", sampleRecap), "shadow").length).toBeGreaterThan(0);
  // The overview's city has no plaza, so nothing to cast on.
  expect(boxes(build("city", sampleRecap), "shadow")).toHaveLength(0);
});
