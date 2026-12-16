import { helloModel } from "../../scenes/hello.model";
import { SHOTS } from "../camera";
import { TONE, toneOf } from "../palette";
import type { Box, Solid } from "../prims";
import type { V3 } from "../project";
import { avatarSrc, board, part, type Station } from "./kit";

/**
 * A board `dx` along and `dy` across from the train, turned square to the hello shot's camera.
 * That camera is close with a wide lens: a board seen at a slant from there has edges that run
 * at different slopes, and no flat line of text can follow them all.
 */
function facing(c: V3, yaw: number, dx: number, dy: number): { c: V3; yaw: number } {
  const { theta, radius } = SHOTS.HELLO;
  const turn = Math.atan2(Math.sin(theta) * radius - dy, Math.cos(theta) * radius - dx);
  return {
    c: [
      c[0] + dx * Math.cos(yaw) - dy * Math.sin(yaw),
      c[1] + dx * Math.sin(yaw) + dy * Math.cos(yaw),
      c[2],
    ],
    yaw: yaw + turn,
  };
}

/**
 * The platform behind the train, from its middle along the rail and across it (negative is the
 * side away from the hello camera). It runs from just clear of the rail to past the board's far end.
 */
const PLATFORM = { dx: -1.75, dy: -2.75, long: 9.5, deep: 3.4, tall: 0.35 };
/** The canopy over the board: its roof's middle and size, its height, and where its posts stand. */
const CANOPY = {
  dx: -3.6,
  dy: -2.75,
  long: 4.4,
  deep: 3.3,
  z: 3.55,
  thick: 0.34,
  posts: [
    [-5.9, -4.1],
    [-1.3, -4.1],
  ] as const,
};

/** The platform, its canopy and a bench, as in the approved render (hello-blender). */
function platform(c: V3, yaw: number): Solid[] {
  const top = PLATFORM.tall;
  const out: Solid[] = [
    part(
      c,
      yaw,
      PLATFORM.dx,
      PLATFORM.dy,
      0,
      [PLATFORM.long, PLATFORM.deep, top],
      toneOf("#aab4bf"),
      {
        tag: "platform",
        under: 3,
        decals: [
          // The safety line along the edge by the rail.
          { on: "top", rect: [0, 0.86, 1, 0.91], fill: "#e3b341" },
          { on: "all", rect: [0, 0, 1, 0.3], fill: "#26a641" },
        ],
      },
    ),
  ];
  for (const [dx, dy] of CANOPY.posts)
    out.push(
      part(c, yaw, dx, dy, top, [0.16, 0.16, CANOPY.z - top], TONE.dark, {
        tag: "canopy-post",
        edge: false,
      }),
    );
  out.push(
    part(
      c,
      yaw,
      CANOPY.dx,
      CANOPY.dy,
      CANOPY.z,
      [CANOPY.long, CANOPY.deep, CANOPY.thick],
      toneOf("#2ea043"),
      {
        tag: "canopy",
        // The hello camera stands lower than the roof and sees only its edge: a pale fascia on it.
        decals: [{ on: "all", rect: [0, 0, 1, 0.3], fill: "#7ee08f" }],
      },
    ),
  );
  // A wooden bench along the far edge, its back to the town.
  const wood = toneOf("#8a5a3b");
  const [bx, by] = [1.9, -3.9];
  out.push(
    part(c, yaw, bx, by, top, [0.8, 0.3, 0.24], TONE.dark, { tag: "bench", edge: false }),
    part(c, yaw, bx, by, top + 0.24, [0.9, 0.36, 0.06], wood, { tag: "bench" }),
    part(c, yaw, bx, by - 0.17, top + 0.3, [0.9, 0.06, 0.3], wood, { tag: "bench" }),
  );
  return out;
}

/** The avatar's side on the board, in world units. */
const AVATAR = 1.45;
/** The board is narrow: it holds the avatar and the year under it, nothing more. */
const BOARD_WIDE = 3.2;
/** How high the board's top stands: under the canopy's roof, and inside the hello shot. */
const BOARD_TOP = 3.4;

/**
 * The first platform: a board behind the train with the user's avatar and the year, standing on
 * a platform under a canopy. The login is the welcome headline's (headlines.ts), so it is not
 * printed a second time here.
 */
/**
 * How far back along the rail the board stands. A wide frame keeps its left half for the welcome
 * headline's scrim (headline.model.ts), so there the board stands further back, which this shot
 * puts further right, clear of the scrim.
 */
const BOARD_BACK = { landscape: -5.0, compact: -3.6, portrait: -3.6 } as const;

export const hello: Station = ({ data, c, yaw, layout }) => {
  const model = helloModel(data);
  const main = facing(c, yaw, BOARD_BACK[layout], -2.6);
  const deck: V3 = [main.c[0], main.c[1], main.c[2] + PLATFORM.tall];
  // A blank row as tall as the avatar keeps its place on the board; the year is printed under it.
  const lines = [
    { text: " ", tall: AVATAR * 1.2 },
    { text: String(model.year), tall: 0.62, fill: "#ffffff", weight: 800 },
  ];
  const sign = (lift: number) => board(deck, main.yaw, 0, 0, BOARD_WIDE, lines, "across", lift);
  const tall = sign(0).find((s): s is Box => s.kind === "box" && s.tag === "board")?.size[2] ?? 0;
  const avatar = avatarSrc(data.profile.avatarUrl);
  return [
    ...platform(c, yaw),
    ...sign(BOARD_TOP - PLATFORM.tall - tall).map((s) =>
      s.kind === "box" && s.tag === "board" ? { ...s, logo: avatar, logoSide: AVATAR } : s,
    ),
  ];
};
