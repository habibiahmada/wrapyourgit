/*
 * SPIKE (#311), throwaway: the streak's stop of the ride drawn in three.js with lit, bevelled
 * parts, its numbers in the ride's 2D headline (Headline.tsx) and none on the 3D. It reuses the
 * ride's model for the data, the timing and the words, and only replaces the picture. Not wired
 * into the story: it plays on /recap/ride-3d and in the `spike3d-*` compositions.
 */

import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { layoutForSize, type RecapData } from "@wyg/schema";
import { useLayoutEffect, useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { PerspectiveCamera } from "three";
import { fontFamily } from "../theme";
import { Headline } from "../world/ride/Headline";
import { headlineBeat } from "../world/ride/headline.model";
import { buildRide } from "../world/ride/model";
import { clamp01, ease, type V3 } from "./kit";
import {
  Bench,
  Building,
  C,
  Cell,
  Engine,
  LampPost,
  Plaza,
  Rail,
  Smoke,
  Tree,
  Wagon,
  YearSquares,
} from "./parts";

export type RideSpike3DProps = { data: RecapData };

/** Frames the train takes to pull in, then frames it rests (two 60-frame loops). */
export const ARRIVE = 90;
export const REST = 120;
export const SPIKE_FRAMES = ARRIVE + REST;

const PLAZA = { long: 10.6, deep: 4.8, z: -5.0 };
const LANE = 8.8;
const RUN_IN = 30;

type Pose = { pos: V3; look: V3; fov: number };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

/** Where the camera rests at the stop, per layout: the headline takes the left or the top. */
function restPose(family: "portrait" | "compact" | "landscape"): Pose {
  if (family === "portrait") return { pos: [4.2, 5.4, 12.0], look: [-0.2, 1.9, -2.4], fov: 46 };
  if (family === "compact") return { pos: [5.6, 4.0, 10.0], look: [-1.6, 1.3, -2.6], fov: 36 };
  return { pos: [6.0, 3.2, 8.6], look: [-2.0, 1.0, -3.0], fov: 34 };
}

function CameraRig({ pose }: { pose: Pose }) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  useLayoutEffect(() => {
    camera.position.set(...pose.pos);
    camera.fov = pose.fov;
    camera.near = 0.1;
    camera.far = 120;
    camera.lookAt(...pose.look);
    camera.updateProjectionMatrix();
  }, [camera, pose]);
  return null;
}

export function RideSpike3D({ data }: RideSpike3DProps) {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const size = useMemo(() => ({ width, height }), [width, height]);
  const model = useMemo(() => buildRide(data, size, "video", fps), [data, size, fps]);
  const index = Math.max(
    0,
    model.stops.findIndex((stop) => stop.kind === "streak"),
  );
  const stopFrame = model.timeline.stopFrames[index] ?? 0;
  // The ride's own frame for this moment, so the headline comes and goes on the ride's timing.
  const rideFrame = stopFrame - ARRIVE + frame;
  const family = layoutForSize(width, height);

  // The train decelerates into the stop.
  const t = clamp01(frame / ARRIVE);
  const left = (1 - t) ** 3;
  const trainX = -RUN_IN * left;
  const travelled = RUN_IN * (1 - left);

  // The camera rides beside the train, then glides once round to the stop's own angle.
  const glide = ease(clamp01((frame - 10) / (ARRIVE - 10)));
  const ride: Pose = {
    pos: [trainX - 5.5, 2.6, 7.8],
    look: [trainX + 3.5, 1.0, -0.5],
    fov: family === "portrait" ? 52 : 40,
  };
  const rest = restPose(family);
  const pose: Pose = {
    pos: lerp3(ride.pos, rest.pos, glide),
    look: lerp3(ride.look, rest.look, glide),
    fov: lerp(ride.fov, rest.fov, glide),
  };

  // The streak's lamps light in order as the train pulls in, the last day's the largest. At rest
  // a light runs along the lane once every 60 frames.
  const n = Math.max(1, Math.min(60, data.contributions.longestStreak.days));
  const gap = n > 1 ? Math.min(0.62, LANE / (n - 1)) : 0;
  const long = gap * (n - 1);
  const build = clamp01((frame - ARRIVE * 0.3) / (ARRIVE * 0.7));
  const loop = (((frame % 60) + 60) % 60) / 60;
  const lights = Array.from({ length: n }, (_, i) => {
    const on = clamp01((build * 1.2 - i / n) / 0.2);
    const run = Math.max(0, Math.cos((loop - i / n) * Math.PI * 2)) ** 4;
    return on * (i === n - 1 ? 1 : 0.5 + 0.5 * run);
  });
  const lastLight = lights[n - 1] ?? 0;
  const wave = clamp01((frame - ARRIVE + 15) / 20);
  // Cell faces the way the train goes while it rides, and turns once to the camera as it stops.
  const cellX = trainX + 0.6 - 0.95;
  const toCamera = Math.atan2(rest.pos[0] - cellX, rest.pos[2]);
  const cellTurn = lerp(Math.PI / 2, toCamera, ease(clamp01((frame - ARRIVE + 30) / 30)));
  // Only the streak's words: earlier frames of the ride still belong to the stop before.
  const beat = headlineBeat(model, rideFrame);
  const streakBeat = beat && beat.stop === index ? beat : null;

  return (
    <AbsoluteFill style={{ backgroundColor: C.sky, fontFamily, overflow: "hidden" }}>
      <ThreeCanvas
        width={width}
        height={height}
        shadows
        gl={{ antialias: true, preserveDrawingBuffer: true }}
        camera={{ fov: rest.fov, position: rest.pos }}
      >
        <CameraRig pose={pose} />
        <color attach="background" args={[C.sky]} />
        <fog attach="fog" args={[C.sky, 24, 62]} />
        <ambientLight intensity={0.5} color="#8fa3c7" />
        <hemisphereLight args={["#7d97c4", "#1d2e25", 1.0]} />
        <directionalLight
          position={[-9, 15, 11]}
          intensity={2.1}
          color="#c3d0ff"
          castShadow
          shadow-mapSize-width={4096}
          shadow-mapSize-height={4096}
          shadow-bias={-0.0002}
          shadow-normalBias={0.035}
          shadow-camera-left={-12}
          shadow-camera-right={12}
          shadow-camera-top={12}
          shadow-camera-bottom={-12}
          shadow-camera-near={1}
          shadow-camera-far={60}
        />
        {/* Ground. */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[160, 160]} />
          <meshStandardMaterial color={C.ground} roughness={1} />
        </mesh>
        <Rail x0={-60} x1={40} />
        <YearSquares data={data} lit={build} />
        <Plaza long={PLAZA.long} deep={PLAZA.deep} z={PLAZA.z} />
        {lights.map((light, i) => (
          <LampPost
            // Index keys: the lane is fixed for a given streak.
            // biome-ignore lint/suspicious/noArrayIndexKey: see above
            key={i}
            at={[-long / 2 + i * gap, 0.38, PLAZA.z + 0.9]}
            light={light}
            big={i === n - 1}
          />
        ))}
        {lastLight > 0 && (
          <pointLight
            position={[long / 2, 2.6, PLAZA.z + 1.6]}
            intensity={9 * lastLight}
            distance={9}
            decay={1.6}
            color={C.lamp}
          />
        )}
        <pointLight
          position={[0, 2.2, PLAZA.z + 1.2]}
          intensity={4 * build}
          distance={10}
          decay={1.6}
          color={C.lamp}
        />
        <Bench at={[-2.4, 0.38, PLAZA.z - 1.3]} />
        <Bench at={[2.4, 0.38, PLAZA.z - 1.3]} />
        <Tree at={[-PLAZA.long / 2 + 0.6, 0.38, PLAZA.z - 1.6]} scale={1.3} />
        <Tree at={[PLAZA.long / 2 - 0.6, 0.38, PLAZA.z - 1.6]} scale={1.2} />
        {/* The town behind the station. */}
        {Array.from({ length: 14 }, (_, k) => {
          const x = -32 + k * 4.8;
          const h = 2.2 + Math.abs(Math.sin(k * 1.7)) * 4.5;
          return (
            <Building
              key={x}
              at={[x, 0, -13 - (k % 3) * 2.2]}
              w={3.4}
              d={2.6}
              h={h}
              seed={`b${k}`}
            />
          );
        })}
        {[-14, -10, 10, 14, 18].map((x) => (
          <Tree key={x} at={[x, 0, -8.5 - (x % 3)]} scale={1.5} />
        ))}
        {/* The train: engine with Cell in the cab, and two wagons. */}
        <Engine x={trainX + 0.6} travelled={travelled} lamp={1}>
          <Cell at={[-0.95, 0.74, 0]} frame={frame} wave={wave} turn={cellTurn} />
        </Engine>
        <Smoke at={[trainX + 1.6, 2.05, 0]} frame={frame} />
        <Wagon x={trainX - 1.75} travelled={travelled} seed="w1" />
        <Wagon x={trainX - 4.0} travelled={travelled} seed="w2" />
      </ThreeCanvas>
      <Headline model={model} data={data} beat={streakBeat} size={size} />
    </AbsoluteFill>
  );
}
