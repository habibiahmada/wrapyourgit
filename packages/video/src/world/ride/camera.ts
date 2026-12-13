/*
 * The ride's camera. Between stations it sits behind Cell and moves into the screen; in a long
 * move it also lifts overhead or drops beside the wheels; at a station it settles on the
 * landing's isometric angle, across the rail from the plaza. Everything is a function of the
 * frame, so the Player, the MP4 and the slides agree.
 */
import { layoutForSize, VIDEO_FORMATS } from "@wyg/schema";
import { easeInOutCubic } from "../timeline";
import { type Frame, projectPoint, type RideCamera, type V3 } from "./project";
import type { RideStop } from "./stops";
import { type RideTimeline, trainAt } from "./timeline";
import { at, heading, PLAZA_AHEAD, PLAZA_LATERAL } from "./track";

export type Look = "ahead" | "cell" | "train" | "hero";
/**
 * `theta` is the camera's angle round the engine from the direction of travel: 0 in front, π
 * straight behind, positive on the left of the rail.
 */
export type Shot = { theta: number; radius: number; height: number; fov: number; look: Look };

export const SHOTS = {
  /** Behind Cell, into the screen. */
  RIDE: { theta: Math.PI, radius: 4.6, height: 2.4, fov: 56, look: "ahead" },
  /** Overhead at the isometric angle, following the train. */
  OVER: { theta: Math.PI * 0.75, radius: 15, height: 8.7, fov: 34, look: "train" },
  /** Low and close beside the train, wheels at eye level. */
  SIDE: { theta: Math.PI * 0.56, radius: 5.6, height: 1.2, fov: 50, look: "train" },
  /** The landing's angle on a station: 45 degrees round, 30 up, far away through a long lens. */
  // Ahead of the train and to the side, looking back across the rail: Cell faces the camera with
  // the hero over its shoulder, and the camera stands over the station still to come, which has
  // nothing built yet.
  ISO: { theta: Math.PI * 0.25, radius: 19.5, height: 11.3, fov: 22, look: "hero" },
  /** hello: from the front and a little to the side, Cell and the platform board in frame. */
  HELLO: { theta: 1.0, radius: 3.2, height: 1.9, fov: 56, look: "cell" },
  /**
   * The ride's first frame: high over the year's town on hello's side of the train, so the glide
   * down to the hello shot only comes nearer and lower, never round.
   */
  TOWN: { theta: 1.0, radius: 26, height: 21, fov: 42, look: "ahead" },
} as const satisfies Record<string, Shot>;

/**
 * Stops with an angle of their own, so the ride does not rest on one view (maintainer,
 * 2026-12-13). All keep the iso shot's long lens and stand across the rail from the plaza; only
 * how far round, how high and how far away changes, so the glide between two stays one move.
 */
const STOP_SHOTS: Partial<Record<RideStop["kind"], Shot>> = {
  /** Low in front of the train, the foundation and its calendar at eye level. */
  "first-day": { theta: Math.PI * 0.14, radius: 16, height: 5.2, fov: 22, look: "hero" },
  /** High over the graph and square to the rail, so the year runs across the frame as on a profile. */
  "active-days": { theta: Math.PI * 0.42, radius: 11, height: 16, fov: 22, look: "hero" },
  /** Raised to one side of the lane, so the posts run along the frame from one end to the other. */
  streak: { theta: Math.PI * 0.32, radius: 18, height: 8, fov: 22, look: "hero" },
};

/** Where Cell sits on the engine, from its nose. */
const CELL_SEAT = -0.35;
/** The frame height the shots' lenses are written for (16:9). */
const REFERENCE_HEIGHT = 1080;

/** A camera described the way the shots are: round a point on the rail. */
type Pose = {
  /** The point the camera orbits and the heading its angle is measured from. */
  anchor: V3;
  heading: number;
  theta: number;
  radius: number;
  height: number;
  fov: number;
  look: V3;
  /** 1 for the shot behind Cell, where the camera sways with the ride. */
  ride: number;
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpV = (a: V3, b: V3, t: number): V3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
const logLerp = (a: number, b: number, t: number) => Math.exp(lerp(Math.log(a), Math.log(b), t));

/** The centre of a stop's hero: its plaza, or for closing the party's plaza beyond the rail. */
/** The shot a station rests on. */
export function stationShot(stop: RideStop): Shot {
  return STOP_SHOTS[stop.kind] ?? SHOTS.ISO;
}

function heroPoint(stop: RideStop): V3 {
  if (stop.plaza) return at(stop.s + PLAZA_AHEAD, stop.side * PLAZA_LATERAL, 3.4);
  // Closing's plaza stands 7 back along the rail and 5.8 out on its side (stations/closing.ts).
  return at(stop.s - 7, stop.side * 5.8, 2.6);
}

function lookPoint(look: Look, trainS: number, stop: RideStop): V3 {
  switch (look) {
    case "ahead":
      return at(trainS + 7, 0, 1.0);
    case "cell":
      return at(trainS + CELL_SEAT, 0, 1.2);
    case "train":
      return at(trainS - 1, 0, 0.8);
    case "hero":
      return lerpV(at(trainS, 0, 1.2), heroPoint(stop), 0.55);
  }
}

/**
 * The lens for this frame. On the ride the narrower layouts get a wider lens, so the rail ahead
 * fills the frame. At a station every format gets the same focal length in pixels as 16:9, so a
 * printed number is the same size on screen whatever the format (spec "How big printed text must
 * be"); in between the two blend.
 */
function lens(fov: number, frame: Frame): number {
  const family = layoutForSize(frame.width, frame.height);
  const narrowest = NARROWEST[family];
  const ratio = frame.width / frame.height;
  if (ratio >= narrowest.width / narrowest.height) {
    return formatLens(fov, frame.height, family);
  }
  // A frame narrower than its family's formats (a tall phone, a 4:3 screen on the web) would
  // crop the sides the shots were framed for. It sees as wide as the narrowest format does, and
  // more above and below.
  const half = Math.tan((formatLens(fov, narrowest.height, family) * Math.PI) / 360);
  return (2 * Math.atan((half * narrowest.width) / narrowest.height / ratio) * 180) / Math.PI;
}

/** The narrowest export format of each family. */
const NARROWEST = {
  portrait: VIDEO_FORMATS["9x16"],
  compact: VIDEO_FORMATS["4x5"],
  landscape: VIDEO_FORMATS["16x9"],
} as const;

function formatLens(fov: number, frameHeight: number, family: keyof typeof NARROWEST): number {
  const station = Math.max(
    0,
    Math.min(1, (SHOTS.RIDE.fov - fov) / (SHOTS.RIDE.fov - SHOTS.ISO.fov)),
  );
  const ride = fov * (family === "portrait" ? 1.42 : family === "compact" ? 1.15 : 1);
  const tall = frameHeight / REFERENCE_HEIGHT;
  const sameFocal = (2 * Math.atan(tall * Math.tan(((fov / 2) * Math.PI) / 180)) * 180) / Math.PI;
  return ride + (sameFocal - ride) * station;
}

/** A shot taken round the train at `trainS`. `side` mirrors it across the rail. */
function shotPose(shot: Shot, trainS: number, stop: RideStop, side: 1 | -1): Pose {
  return {
    anchor: at(trainS),
    heading: heading(trainS),
    // A plaza on the right puts the camera on the left (positive theta), and the other way round.
    theta: shot === SHOTS.RIDE || shot === SHOTS.HELLO ? shot.theta : shot.theta * side,
    radius: shot.radius,
    height: shot.height,
    fov: shot.fov,
    look: lookPoint(shot.look, trainS, stop),
    ride: shot === SHOTS.RIDE ? 1 : 0,
  };
}

function poseCamera(pose: Pose, frame: Frame): RideCamera {
  const a = pose.heading + pose.theta;
  return {
    pos: [
      pose.anchor[0] + Math.cos(a) * pose.radius,
      pose.anchor[1] + Math.sin(a) * pose.radius,
      pose.height,
    ],
    look: pose.look,
    fov: lens(pose.fov, frame),
  };
}

/** Where the hero and Cell may sit in the frame at a stop, as shares of its height and width. */
const HERO_TOP = 0.07;
const CELL_LOW = 0.9;
/**
 * Cell's lowest place at the closing stop, by layout: below it a tall frame is left to the grass. A
 * wider one has no height to spare, or the podium's words would be too small to read; the web
 * player puts its files beside the train there instead.
 */
const CLOSING_LOW = { portrait: 0.7, landscape: CELL_LOW, compact: CELL_LOW } as const;
const SIDE_MARGIN = 0.04;
/** How much closer or further than the shot's own distance the fit may go. */
const NEAREST = 0.55;
const FURTHEST = 2.2;

/**
 * The isometric shot on a station, fitted to its hero. The camera looks at the middle of what
 * must be in frame (the hero's top and Cell) and comes as close as it can while the hero's top,
 * its sides and Cell all stay inside the frame, so printed numbers are as large as the frame
 * allows whatever the data and the format. The fit is made for the train at rest and reused
 * while it pulls in, so the shot does not drift.
 */
function stationPose(stop: RideStop, trainS: number, frame: Frame): Pose {
  const base = shotPose(stationShot(stop), stop.s, stop, stop.side);
  const rest = stationRest(stop, base, frame);
  const now = shotPose(stationShot(stop), trainS, stop, stop.side);
  // While the train pulls in, the look point keeps the offset the fit found for the train at rest.
  const moved: V3 = [
    now.look[0] + (rest.look[0] - base.look[0]),
    now.look[1] + (rest.look[1] - base.look[1]),
    rest.look[2],
  ];
  return {
    ...now,
    radius: rest.radius,
    height: rest.height,
    look: trainS === stop.s ? rest.look : moved,
  };
}

const stationRests = new Map<string, Pose>();

/**
 * The fit for the train at rest. It depends only on the station, its hero and the frame, and
 * every frame of the move in and the stop asks for it (twice a frame while the camera glides
 * between two stations): worked out once, then kept.
 */
function stationRest(stop: RideStop, base: Pose, frame: Frame): Pose {
  const key = [
    stop.id,
    stop.s,
    stop.side,
    stop.heroTop,
    (stop.heroEdge ?? []).map((p) => p.map((n) => n.toFixed(3)).join(",")).join(";"),
    frame.width,
    frame.height,
  ].join("|");
  const kept = stationRests.get(key);
  if (kept) return kept;
  const found = fitStationRest(stop, base, frame);
  stationRests.set(key, found);
  return found;
}

function fitStationRest(stop: RideStop, base: Pose, frame: Frame): Pose {
  const centre = heroPoint(stop);
  const top: V3 = [centre[0], centre[1], (stop.heroTop ?? 3.4) + 0.2];
  const cell = at(stop.s + CELL_SEAT, 0, 0.6);
  // The hero's own outermost corners when known, else a ring round the plaza.
  const ring: V3[] =
    stop.heroEdge && stop.heroEdge.length > 0
      ? stop.heroEdge
      : Array.from({ length: 8 }, (_, k): V3 => {
          const a = (k / 8) * Math.PI * 2;
          return [centre[0] + Math.cos(a) * 5, centre[1] + Math.sin(a) * 5, 1];
        });
  const seat = [-0.8, 0.8].map((d) => at(stop.s + CELL_SEAT + d, 0, 0.6));
  const measure = (pose: Pose) => {
    const cam = poseCamera(pose, frame);
    // The highest point on screen: the hero's top over its centre, or a far corner that stands higher in the picture.
    const tops = [top, ...ring].map((p) => projectPoint(p, cam, frame));
    const a = tops.reduce(
      (high, p) => (p && (!high || p[1] < high[1]) ? p : high),
      tops[0] ?? null,
    );
    // The lowest point on screen: Cell, or a part of the hero that stands lower in the picture.
    const b = [...tops, projectPoint(cell, cam, frame)].reduce(
      (low, p) => (p && (!low || p[1] > low[1]) ? p : low),
      null,
    );
    // Cell counts among what must stay between the sides, with room for the engine round it.
    const xs = [...ring, ...seat].map((p) => projectPoint(p, cam, frame)?.[0] ?? Number.NaN);
    if (!a || !b || xs.some(Number.isNaN)) return null;
    return {
      span: (b[1] - a[1]) / frame.height,
      middle: (a[1] + b[1]) / 2 / frame.height,
      perUnit: Math.abs(b[1] - a[1]) / Math.max(0.5, top[2] - cell[2]),
      left: Math.min(...xs) / frame.width,
      right: Math.max(...xs) / frame.width,
    };
  };
  // The closing stop keeps the bottom of the frame as open grass: the web player stands its
  // "keep your year" files there, and in a file it is the ground the party stands on.
  const low =
    stop.kind === "closing" ? CLOSING_LOW[layoutForSize(frame.width, frame.height)] : CELL_LOW;
  const target = (HERO_TOP + low) / 2;
  const room = low - HERO_TOP;
  let rest = base;
  for (let i = 0; i < 200; i++) {
    const m = measure(rest);
    if (!m) break;
    const scale = rest.radius / base.radius;
    const tooBig = m.span > room || m.left < SIDE_MARGIN || m.right > 1 - SIDE_MARGIN;
    const roomy = m.span < room * 0.94 && m.left > SIDE_MARGIN * 2 && m.right < 1 - SIDE_MARGIN * 2;
    const offCentre = (m.left + m.right) / 2 - 0.5;
    if (Math.abs(offCentre) > 0.01) {
      // Turn the camera toward the side the hero leans to, so both its sides have the same room.
      const cam = poseCamera(rest, frame);
      const dx = cam.look[0] - cam.pos[0];
      const dy = cam.look[1] - cam.pos[1];
      const flat = Math.hypot(dx, dy) || 1;
      const shift = (offCentre * frame.width) / m.perUnit;
      rest = {
        ...rest,
        look: [
          rest.look[0] + (dy / flat) * shift,
          rest.look[1] - (dx / flat) * shift,
          rest.look[2],
        ],
      };
    } else if (tooBig && scale < FURTHEST) {
      rest = { ...rest, radius: rest.radius * 1.02, height: rest.height * 1.02 };
    } else if (roomy && scale > NEAREST) {
      rest = { ...rest, radius: rest.radius / 1.015, height: rest.height / 1.015 };
    } else if (Math.abs(m.middle - target) > 0.004) {
      // Looking at a higher point moves the picture down the frame, and the other way round.
      const z = rest.look[2] + ((target - m.middle) * frame.height) / m.perUnit;
      rest = { ...rest, look: [rest.look[0], rest.look[1], z] };
    } else break;
  }
  return rest;
}

function restPose(stop: RideStop, frame: Frame): Pose {
  return restPoseAt(stop, frame, stop.s);
}

/** The camera at a stop's rest frame, for this frame's size. */
export function restCamera(stop: RideStop, frame: Frame): RideCamera {
  return poseCamera(restPose(stop, frame), frame);
}

/**
 * Behind the engine is π or -π: the same place. Between two poses the angle must not swing round
 * the front, so a pose that is straight behind takes the sign of the pose it blends with.
 */
function behindLike(theta: number, other: number): number {
  return Math.abs(Math.abs(theta) - Math.PI) < 1e-9 ? Math.PI * (other < 0 ? -1 : 1) : theta;
}

function blend(a: Pose, b: Pose, t: number): Pose {
  const thetaA = behindLike(a.theta, b.theta);
  const thetaB = behindLike(b.theta, thetaA);
  return {
    anchor: lerpV(a.anchor, b.anchor, t),
    heading: lerp(a.heading, b.heading, t),
    theta: lerp(thetaA, thetaB, t),
    radius: logLerp(a.radius, b.radius, t),
    height: logLerp(a.height, b.height, t),
    fov: logLerp(a.fov, b.fov, t),
    look: lerpV(a.look, b.look, t),
    ride: lerp(a.ride, b.ride, t),
  };
}

export function rideCamera(
  frameIndex: number,
  stops: readonly RideStop[],
  timeline: RideTimeline,
  frame: Frame,
): { cam: RideCamera; roll: number; riding: boolean; speed: number } {
  const trainS = trainAt(frameIndex, stops, timeline);
  const speed = Math.abs(trainAt(frameIndex + 1, stops, timeline) - trainS);

  // The stop the camera is heading for: the first whose frame has not passed.
  let to = stops.findIndex((_, i) => frameIndex < (timeline.stopFrames[i] ?? 0));
  if (to === -1) to = stops.length;
  const from = stops[to - 1] ?? stops[0];
  const dest = stops[to];
  const arrive = timeline.stopFrames[to] ?? 0;
  const move = timeline.moveFrames[to] ?? 0;
  const start = arrive - move;

  let pose: Pose;
  const first = stops[0];
  const opening = timeline.stopFrames[0] ?? 0;
  if (first && frameIndex < opening) {
    // The opening (timeline.ts OPENING_SECONDS): one glide down from over the town to hello.
    pose = blend(
      shotPose(SHOTS.TOWN, trainS, first, 1),
      restPoseAt(first, frame, trainS),
      easeInOutCubic(Math.max(0, frameIndex) / opening),
    );
  } else if (!from) {
    pose = shotPose(SHOTS.RIDE, trainS, stops[0] as RideStop, 1);
  } else if (!dest || frameIndex <= start || move === 0) {
    pose = restPose(from, frame);
  } else {
    // One glide from the shot it rests on to the next one's, round the train as it goes. The
    // camera used to turn behind the train to ride with it, pass through a shot in the middle
    // of the move and turn back out: with the stations close together that was four changes of
    // direction in under three seconds.
    const keys: { at: number; pose: Pose }[] = [
      { at: 0, pose: restPoseAt(from, frame, trainS) },
      { at: 1, pose: restPoseAt(dest, frame, trainS) },
    ];
    const u = (frameIndex - start) / move;
    const k = Math.max(0, keys.findIndex((key) => key.at > u) - 1);
    const a = keys[k] as { at: number; pose: Pose };
    const b = keys[k + 1] ?? a;
    pose = blend(a.pose, b.pose, b.at === a.at ? 1 : easeInOutCubic((u - a.at) / (b.at - a.at)));
  }

  // The ride itself: a sway, a bump at each rail joint and a roll into the bends, all fading out
  // as the camera leaves the seat behind Cell or the train slows, so nothing jumps.
  const feel = pose.ride * Math.min(1, speed * 4);
  const sway = Math.sin((frameIndex / 62) * Math.PI * 2);
  pose = {
    ...pose,
    theta: pose.theta + sway * 0.2 * feel,
    height:
      pose.height +
      (Math.sin((frameIndex / 86) * Math.PI * 2) * 0.25 +
        Math.abs(Math.sin(trainS * Math.PI * 1.4)) * speed * 0.12) *
        feel,
  };
  const roll = (sway * -2.2 + (heading(trainS + 5) - heading(trainS)) * -14) * feel;
  return { cam: poseCamera(pose, frame), roll: roll === 0 ? 0 : roll, riding: feel > 0.5, speed };
}

/** A stop's rest pose while the train is still on its way: the same shot, round where the train is now. */
function restPoseAt(stop: RideStop, frame: Frame, trainS: number): Pose {
  if (stop.kind === "hello") return shotPose(SHOTS.HELLO, trainS, stop, 1);
  return stationPose(stop, trainS, frame);
}
