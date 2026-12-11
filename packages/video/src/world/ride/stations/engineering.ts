import { formatCount } from "../../../theme";
import { planesModel } from "../../scenes/planes.model";
import { LIT, TONE, toneOf } from "../palette";
import type { Box, Decal, FaceText, Solid } from "../prims";
import { PLAZA_TOP, part, plaza, type Station } from "./kit";

/** The board of counts: how wide it is, and its three rows in world units from its top. */
const BOARD = { wide: 9.2, tall: 3.05, lift: 0.5 };
/** The plaza is a little longer than usual: the board stands between two signals. */
const LONG = 10.8;
const ROWS: readonly [number, number][] = [
  [0.12, 1.3],
  [1.36, 2.08],
  [2.14, 2.86],
];
/** Where things lie across the plaza, from its middle: the board at the back, main by the rail. */
const BACK = 1.95;
/**
 * The graph on the ground: main's commits in a row by the rail, the merged branches' commits in a
 * lane behind it and the open ones' in a lane behind that. A commit is a small cube; an edge is a
 * flat bar on the plaza from one commit to the next.
 */
const GRAPH = { main: 1.95, merged: 0.85, open: -0.35, commits: 13, pitch: 0.8 };
const COMMIT = 0.36;
const EDGE = { wide: 0.2, tall: 0.08 };
/**
 * Most branches drawn of each kind. From the ride's low camera a graph with more reads as a wall
 * of cubes, not as branches; the board carries the real numbers, as it did for the wagons.
 */
export const GRAPH_CAP = { merged: 6, open: 4 };
const MAIN = toneOf("#c9d1d9");
const MERGED = toneOf("#8957e5");
const OPEN = toneOf("#3fb950");
const easeOut = (t: number) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 3;

/** `n` slots spread evenly over `slots`, so a few branches do not all crowd one end. */
const spread = (n: number, slots: number) =>
  Array.from({ length: n }, (_, i) => Math.min(slots - 1, Math.floor(((i + 0.5) * slots) / n)));

/**
 * Pull requests as a git graph on the plaza (the approved render, engineering4). Main runs along
 * the rail as a row of grey commits. Each merged pull request is a purple branch: it leaves a
 * commit on main, makes its commit in the lane behind, and merges back into the next. Each one
 * still open is a green branch that leaves main and has not come back. Both are drawn up to
 * GRAPH_CAP; the board behind carries the model's three rows (sent, merged, reviews), each
 * figure beside its words, between two signals whose lights change. When GitHub could not say
 * how many were merged, no branch is drawn as merged and the row says so in words: not knowing is
 * not zero. Main is there from the start; the branches grow up out of the plaza as the board lands.
 */
export const engineering: Station = (ctx) => {
  const { data, c, yaw, build, frame, stop } = ctx;
  const model = planesModel(data);
  const out: Solid[] = plaza(ctx, LONG);
  const side = stop.side;
  const far = -side * BACK;
  const loop = (((frame % 60) + 60) % 60) / 60;
  // From high over the year the sleepers, wheels and shed doors are too small to see, and every
  // station is in the picture at once: the paint is left off, the boxes stay (scenery.ts).
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const along = (k: number) => (k - (GRAPH.commits - 1) / 2) * GRAPH.pitch;
  /** A flat bar on the plaza from one point to another, `dx` along the rail and `dy` across. */
  const edge = (
    from: [number, number],
    to: [number, number],
    tone: typeof MAIN,
    tag: string,
  ): Box => {
    const mx = (from[0] + to[0]) / 2;
    const my = side * ((from[1] + to[1]) / 2);
    const mid: [number, number] = [c[0] + mx * cos - my * sin, c[1] + mx * sin + my * cos];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const size: [number, number, number] = [long, EDGE.wide, EDGE.tall];
    return {
      kind: "box",
      at: [mid[0] - size[0] / 2, mid[1] - size[1] / 2, c[2] + PLAZA_TOP],
      size,
      tone,
      pivot: mid,
      yaw: yaw + side * Math.atan2(to[1] - from[1], to[0] - from[0]),
      tag,
      under: 1,
      edge: false,
    };
  };
  const commit = (dx: number, lane: number, tall: number, tone: typeof MAIN, tag: string): Box =>
    part(c, yaw, dx, side * lane, PLAZA_TOP, [COMMIT, COMMIT, tall], tone, { tag, lit: true });

  // Main is there from the start: its commits, and the line through them.
  out.push(edge([along(0), GRAPH.main], [along(GRAPH.commits - 1), GRAPH.main], MAIN, "main-edge"));
  for (let k = 0; k < GRAPH.commits; k++)
    out.push(commit(along(k), GRAPH.main, COMMIT, MAIN, "main-commit"));

  const landed = easeOut(build / 0.4);
  if (landed <= 0) return out;
  const drop = (1 - landed) * 5;

  // Before the board has landed a figure rises (never below 1 for a count that is not zero).
  const rising = (value: string, n: number) => {
    if (build >= 1 || n === 0) return value;
    const shown = Math.min(Math.max(1, Math.round(n * build * 0.9)), Math.max(1, n - 1));
    return `${value.startsWith("about ") ? "about " : ""}${formatCount(shown)}`;
  };
  const counts = [model.sent, model.merged ?? 0, model.reviews];
  // The figures' column is as wide as the longest of them needs ("about 1,011" is not "57").
  const longest = Math.max(...model.rows.map((row) => row.value?.length ?? 0));
  const split = Math.max(0.2, Math.min(0.46, 0.06 + longest * 0.04));
  const texts: FaceText[] = model.rows.flatMap((row, i): FaceText[] => {
    const [top, bottom] = ROWS[i] ?? [0, 1];
    const v0 = 1 - bottom / BOARD.tall;
    const v1 = 1 - top / BOARD.tall;
    const fill = i === 0 ? "#ffffff" : "#c9d1d9";
    if (row.value === null)
      return [{ on: "sides", rect: [0.03, v0, 0.97, v1], text: row.label, fill, weight: 700 }];
    return [
      {
        on: "sides",
        rect: [0.03, v0, split, v1],
        text: rising(row.value, counts[i] ?? 0),
        fill: "#ffffff",
      },
      { on: "sides", rect: [split + 0.03, v0, 0.97, v1], text: row.label, fill, weight: 700 },
    ];
  });
  const top = PLAZA_TOP + BOARD.lift + BOARD.tall;
  out.push(
    part(c, yaw, 0, far, PLAZA_TOP + BOARD.lift + drop, [BOARD.wide, 0.16, BOARD.tall], TONE.ink, {
      tag: "pr-board",
      lit: true,
      texts,
      decals: [
        { on: "sides", rect: [0, 0, 1, 0.03], fill: LIT },
        // A rule under each row but the last.
        ...ROWS.slice(0, 2).map(
          ([, bottom]): Decal => ({
            on: "sides",
            rect: [
              0.02,
              1 - (bottom + 0.035) / BOARD.tall,
              0.98,
              1 - (bottom + 0.015) / BOARD.tall,
            ],
            fill: "#30363d",
          }),
        ),
      ],
    }),
  );

  // A signal at each end of the board: a mast and a head of three lamps. Green shows on one
  // while amber shows on the other, and they change over twice a loop.
  const ends = BOARD.wide / 2 + 0.36;
  const swap = Math.floor(loop * 2) % 2;
  [-ends, ends].forEach((dx, k) => {
    const green = (k + swap) % 2 === 0;
    const lamp = (v: number, on: boolean, colour: string): Decal => ({
      on: "sides",
      rect: [0.2, v, 0.8, v + 0.2],
      fill: on ? colour : "#30363d",
      round: true,
    });
    out.push(
      part(c, yaw, dx, far, PLAZA_TOP + drop, [0.16, 0.16, top - PLAZA_TOP - 0.5], TONE.mid, {
        tag: "signal",
        edge: false,
      }),
      part(c, yaw, dx, far, top - 0.5 + drop, [0.42, 0.3, 1.26], TONE.ink, {
        tag: "signal",
        lit: true,
        decals: [lamp(0.7, false, "#da3633"), lamp(0.4, !green, "#e3b341"), lamp(0.1, green, LIT)],
      }),
    );
  });

  // Merged: a branch off one commit on main, its commit in the lane behind, and back into main
  // two commits on.
  const pairs = (GRAPH.commits - 1) / 2;
  spread(Math.min(model.drawnLanded, GRAPH_CAP.merged), pairs).forEach((j, i) => {
    const on = easeOut((build - 0.3 - i * 0.04) / 0.3);
    if (on <= 0) return;
    const x = along(2 * j + 1);
    out.push(
      edge([along(2 * j), GRAPH.main], [x, GRAPH.merged], MERGED, "merged-edge"),
      edge([x, GRAPH.merged], [along(2 * j + 2), GRAPH.main], MERGED, "merged-edge"),
      commit(x, GRAPH.merged, COMMIT * on, MERGED, "pr-merged"),
    );
  });

  // Open: a branch off a commit on main into the lane at the back, two commits on it, and not
  // back again. They come up over the second half of the build.
  spread(Math.min(model.drawnFlying, GRAPH_CAP.open), pairs).forEach((j, i) => {
    const on = easeOut((build - 0.5 - i * 0.04) / 0.3);
    if (on <= 0) return;
    const first = along(2 * j + 1) + GRAPH.pitch * 0.5;
    const second = first + GRAPH.pitch;
    out.push(
      edge([along(2 * j + 1), GRAPH.main], [first, GRAPH.open], OPEN, "open-edge"),
      edge([first, GRAPH.open], [second, GRAPH.open], OPEN, "open-edge"),
      commit(first, GRAPH.open, COMMIT * on, OPEN, "pr-open"),
      commit(second, GRAPH.open, COMMIT * on, OPEN, "pr-open"),
    );
  });
  return out;
};
