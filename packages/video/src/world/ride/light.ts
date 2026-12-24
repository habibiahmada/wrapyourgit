/*
 * The ride's dusk light (ADR-0041). It comes from behind the scene and from the screen's left, so
 * every shadow falls toward the viewer and to the right, where it is seen; it turns as smoothly as
 * the camera turns, so it never jumps. While the train rests, the stop is spotlit.
 */
import type { Prim } from "./prims";
import type { Frame, RideCamera, V3 } from "./project";

/** How far a shadow runs along the ground for each unit of height. */
const SHADOW_LENGTH = 0.85;
/** How much of a shadow's run comes toward the viewer, and how much goes to the screen's right. */
const TOWARD_VIEWER = 0.45;
const TO_THE_RIGHT = 0.8;

export type Light = {
  /** Where a shadow's tip lies from its foot, per unit of height, on the ground. */
  run: [number, number];
  /** The direction the light comes from, on the ground, as a unit vector. */
  from: [number, number];
};

export function lightFor(cam: RideCamera): Light {
  const dx = cam.look[0] - cam.pos[0];
  const dy = cam.look[1] - cam.pos[1];
  const reach = Math.hypot(dx, dy) || 1;
  // The ground direction the camera looks along, and the screen's right on the ground.
  const ahead: [number, number] = [dx / reach, dy / reach];
  const right: [number, number] = [ahead[1], -ahead[0]];
  const run: [number, number] = [
    -ahead[0] * TOWARD_VIEWER + right[0] * TO_THE_RIGHT,
    -ahead[1] * TOWARD_VIEWER + right[1] * TO_THE_RIGHT,
  ];
  const length = Math.hypot(run[0], run[1]);
  return {
    run: [(run[0] / length) * SHADOW_LENGTH, (run[1] / length) * SHADOW_LENGTH],
    from: [-run[0] / length, -run[1] / length],
  };
}

/**
 * How lit an upright face is, 0 (full shade) to 1 (full light), from its outward normal. A face
 * square to the camera is still well lit: the light comes from behind and only a little across.
 */
export function litShare(normal: V3, light: Light): number {
  const along = normal[0] * light.from[0] + normal[1] * light.from[1];
  return Math.max(0, Math.min(1, (along + 0.9) / 1.3));
}

/** The vignette's darkness at the frame's corners on the move, and how much the rest adds. */
const EDGE_MOVING = 0.3;
const EDGE_RESTING = 0.5;
/** The warm light on the middle of the frame, at full rest. */
const POOL = 0.24;

const alpha = (v: number) => Number(v.toFixed(3));

/**
 * The stop's spotlight over the scene: the frame's edges sink into the dusk and a warm light falls
 * on the middle, where the camera has the station. `rest` is 0 on the move and 1 at rest, and
 * eases between, so the light glides in and out with Cell's turn.
 */
export function spotlight(frame: Frame, rest: number): Prim[] {
  const { width, height } = frame;
  const edge = EDGE_MOVING + EDGE_RESTING * rest;
  return [
    {
      kind: "glow",
      x: width / 2,
      y: height * 0.46,
      r: Math.hypot(width, height) * 0.62,
      squash: 1,
      stops: [
        [0, "rgba(4,6,20,0)"],
        [0.42, "rgba(4,6,20,0)"],
        [1, `rgba(4,6,20,${alpha(edge)})`],
      ],
      blend: "source-over",
      depth: 0,
    },
    {
      kind: "glow",
      x: width / 2,
      y: height * 0.5,
      r: Math.min(width, height) * 0.55,
      squash: 0.8,
      stops: [
        [0, `rgba(255,214,160,${alpha(POOL * rest)})`],
        [1, "rgba(255,214,160,0)"],
      ],
      blend: "lighter",
      depth: 0,
    },
  ];
}
