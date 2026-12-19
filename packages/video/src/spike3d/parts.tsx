/*
 * SPIKE (#311), throwaway: the train, Cell, the rail, the streak's station and the town, in
 * three.js. Coordinates: y up, the rail runs along x, the camera stands on the +z side and the
 * station's plaza on the -z side. Everything moves from the frame passed in, never from a clock.
 */
import type { RecapData } from "@wyg/schema";
import type { ReactNode } from "react";
import { random } from "remotion";
import { Block, Blocks, clamp01, Glow, Material, type Surface, type V3 } from "./kit";

export const C = {
  sky: "#0b1220",
  ground: "#16241d",
  plaza: "#2c343e",
  plazaTop: "#353f4b",
  kerb: "#26a641",
  rail: "#a7b1bc",
  sleeper: "#4a3a2c",
  ballast: "#232a2b",
  engine: "#1f8a3a",
  engineDark: "#176b2c",
  iron: "#2b3138",
  ironDark: "#1b2026",
  brass: "#c8a24a",
  red: "#d0453a",
  lamp: "#ffd866",
  lampOff: "#3b3a33",
  cell: "#3fd45a",
  cellDark: "#2ea043",
  ink: "#0d1117",
  white: "#ffffff",
  wood: "#8a6a4a",
  leaf: "#2f7d4a",
  leafDark: "#225c37",
  window: "#ffcf6b",
  building: "#252d38",
} as const;

const GREENS = ["#0e4429", "#006d32", "#26a641", "#39d353"] as const;

const S = (color: string, extra: Omit<Surface, "color"> = {}): Surface => ({ color, ...extra });

/** Rail: ballast, sleepers and two steel rails, from x0 to x1. */
export function Rail({ x0, x1 }: { x0: number; x1: number }) {
  const sleepers: { at: V3 }[] = [];
  for (let x = Math.ceil(x0 / 0.6) * 0.6; x <= x1; x += 0.6) sleepers.push({ at: [x, 0.12, 0] });
  return (
    <group>
      <Block
        at={[(x0 + x1) / 2, 0, 0]}
        size={[x1 - x0, 0.12, 2.2]}
        surface={S(C.ballast, { roughness: 1 })}
        bevel={0.05}
        shadow={false}
      />
      <Blocks
        size={[0.22, 0.08, 1.6]}
        items={sleepers}
        surface={S(C.sleeper, { roughness: 0.9 })}
      />
      {[-0.45, 0.45].map((z) => (
        <Block
          key={z}
          at={[(x0 + x1) / 2, 0.2, z]}
          size={[x1 - x0, 0.1, 0.08]}
          surface={S(C.rail, { metalness: 0.7, roughness: 0.35 })}
          bevel={0.02}
        />
      ))}
    </group>
  );
}

/**
 * The year's squares in front of the rail, a week to a column as on a profile, centred on the
 * streak. A busier day stands taller; the streak's days glow.
 */
export function YearSquares({ data, lit }: { data: RecapData; lit: number }) {
  const days = data.contributions.calendar;
  const first = days[0]?.date;
  const offset = first ? new Date(`${first}T00:00:00Z`).getUTCDay() : 0;
  const busiest = Math.max(1, ...days.map((d) => d.count));
  const { start, end } = data.contributions.longestStreak;
  const startIndex = start ? days.findIndex((d) => d.date === start) : 0;
  const centreCol = Math.floor((Math.max(0, startIndex) + offset) / 7) + 2;
  const step = 0.62;
  const items = days.flatMap((day, i) => {
    const col = Math.floor((i + offset) / 7) - centreCol;
    const row = (i + offset) % 7;
    const x = col * step;
    if (Math.abs(x) > 26) return [];
    const level = day.count > 0 ? Math.min(3, Math.floor((day.count / busiest) * 4)) : -1;
    const inStreak = start !== null && end !== null && day.date >= start && day.date <= end;
    return [
      {
        at: [x, 0, 2.3 + row * step] as V3,
        tall: level < 0 ? 1 : 1.6 + level * 1.1 + (inStreak ? 1.4 : 0),
        color: level < 0 ? "#1c2620" : (GREENS[level] ?? GREENS[0]),
        glow: inStreak ? 0.6 * lit : 0,
      },
    ];
  });
  return <Blocks size={[0.52, 0.06, 0.52]} bevel={0.02} items={items} surface={S("#ffffff")} />;
}

/** The plaza the station stands on, with its steps down toward the rail and a green kerb. */
export function Plaza({ long, deep, z }: { long: number; deep: number; z: number }) {
  return (
    <group>
      <Block at={[0, 0, z]} size={[long, 0.34, deep]} surface={S(C.plaza)} bevel={0.06} />
      <Block
        at={[0, 0.34, z]}
        size={[long - 0.3, 0.04, deep - 0.3]}
        surface={S(C.plazaTop, { roughness: 0.9 })}
        bevel={0.015}
      />
      <Block
        at={[0, 0.2, z + deep / 2 + 0.01]}
        size={[long, 0.06, 0.06]}
        surface={S(C.kerb, { glow: 0.5 })}
        bevel={0.02}
        shadow={false}
      />
      {[0.12, 0.24].map((h, k) => (
        <Block
          key={h}
          at={[0, 0, z + deep / 2 + 0.25 + (1 - k) * 0.25]}
          size={[3.4, h, 0.3]}
          surface={S(C.plaza)}
          bevel={0.03}
        />
      ))}
    </group>
  );
}

/** A boxy tree: a trunk and three stacked, shrinking crowns. */
export function Tree({ at, scale = 1 }: { at: V3; scale?: number }) {
  const k = scale;
  return (
    <group position={at}>
      <Block at={[0, 0, 0]} size={[0.16 * k, 0.6 * k, 0.16 * k]} surface={S(C.wood)} />
      {[0, 1, 2].map((i) => (
        <Block
          key={i}
          at={[0, (0.5 + i * 0.36) * k, 0]}
          size={[(0.9 - i * 0.22) * k, 0.42 * k, (0.9 - i * 0.22) * k]}
          surface={S(i % 2 === 0 ? C.leaf : C.leafDark, { roughness: 0.85 })}
          bevel={0.08 * k}
        />
      ))}
    </group>
  );
}

/** A bench: seat, back and two feet. */
export function Bench({ at }: { at: V3 }) {
  return (
    <group position={at}>
      {[-0.5, 0.5].map((x) => (
        <Block key={x} at={[x, 0, 0]} size={[0.08, 0.3, 0.36]} surface={S(C.iron)} />
      ))}
      <Block at={[0, 0.3, 0]} size={[1.3, 0.07, 0.4]} surface={S(C.wood)} bevel={0.02} />
      <Block at={[0, 0.37, -0.18]} size={[1.3, 0.34, 0.06]} surface={S(C.wood)} bevel={0.02} />
    </group>
  );
}

/**
 * One lamp post of the streak: a footing, a pole, an arm out over the plaza and a lantern whose
 * glass glows by `light` (0 to 1). `big` is the last day's lamp.
 */
export function LampPost({ at, light, big }: { at: V3; light: number; big: boolean }) {
  const k = big ? 1.45 : 1;
  const tall = 1.7 * k;
  const glass =
    light > 0 ? S(C.lamp, { glow: 0.6 + 2.4 * light }) : S(C.lampOff, { roughness: 0.4 });
  return (
    <group position={at}>
      <Block at={[0, 0, 0]} size={[0.26 * k, 0.14, 0.26 * k]} surface={S(C.iron)} bevel={0.03} />
      <Block
        at={[0, 0.14, 0]}
        size={[0.07 * k, tall, 0.07 * k]}
        surface={S(C.ironDark)}
        bevel={0.015}
      />
      <Block
        at={[0, 0.14 + tall - 0.06, 0.12 * k]}
        size={[0.05, 0.05, 0.3 * k]}
        surface={S(C.ironDark)}
        bevel={0.01}
      />
      {/* The lantern hangs at the arm's end: cap, glass, base. */}
      <group position={[0, 0.14 + tall - 0.3 * k, 0.26 * k]}>
        <Block at={[0, 0.25 * k, 0]} size={[0.24 * k, 0.05, 0.24 * k]} surface={S(C.iron)} />
        <Block
          at={[0, 0.05 * k, 0]}
          size={[0.16 * k, 0.2 * k, 0.16 * k]}
          surface={glass}
          bevel={0.02}
        />
        <Block at={[0, 0, 0]} size={[0.2 * k, 0.05 * k, 0.2 * k]} surface={S(C.iron)} />
        <Glow at={[0, 0.15 * k, 0]} size={1.4 * k} color={C.lamp} strength={0.75 * light} />
      </group>
    </group>
  );
}

/** A town block behind the station: a building with lit windows and a roof trim. */
export function Building({
  at,
  w,
  d,
  h,
  seed,
}: {
  at: V3;
  w: number;
  d: number;
  h: number;
  seed: string;
}) {
  const windows: { at: V3; color: string; glow: number }[] = [];
  const floors = Math.max(1, Math.floor(h / 0.9));
  const cols = Math.max(1, Math.floor(w / 0.7));
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const on = random(`${seed}-${f}-${c}`) > 0.55;
      windows.push({
        at: [at[0] - w / 2 + (c + 0.5) * (w / cols), at[1] + 0.35 + f * 0.9, at[2] + d / 2 + 0.01],
        color: on ? C.window : "#141a22",
        glow: on ? 1.2 : 0,
      });
    }
  }
  return (
    <group>
      <Block at={at} size={[w, h, d]} surface={S(C.building)} bevel={0.06} />
      <Block
        at={[at[0], at[1] + h, at[2]]}
        size={[w + 0.12, 0.12, d + 0.12]}
        surface={S("#323c48")}
        bevel={0.03}
      />
      <Blocks
        size={[0.34, 0.44, 0.04]}
        bevel={0.01}
        items={windows}
        surface={S("#ffffff")}
        shadow={false}
      />
    </group>
  );
}

/** Wheels: an iron disc with a brass hub, turned by distance travelled. */
function Wheel({ at, r, turn }: { at: V3; r: number; turn: number }) {
  return (
    <group position={at} rotation={[0, 0, -turn]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[r, r, 0.1, 18]} />
        <Material surface={S(C.ironDark, { metalness: 0.5, roughness: 0.4 })} />
      </mesh>
      <Block
        at={[0, -r * 0.8, 0.06]}
        size={[0.05, r * 1.6, 0.02]}
        surface={S(C.iron)}
        bevel={0.01}
      />
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.06]}>
        <cylinderGeometry args={[r * 0.28, r * 0.28, 0.04, 10]} />
        <Material surface={S(C.brass, { metalness: 0.6, roughness: 0.35 })} />
      </mesh>
    </group>
  );
}

/**
 * The engine, its front at +x: frame, wheels, boiler with bands, smokebox and chimney, a dome, a
 * cab with lit windows, the cowcatcher and the headlamp. `travelled` turns the wheels; `lamp` is
 * the headlamp's light (0 to 1).
 */
export function Engine({
  x,
  travelled,
  lamp,
  children,
}: {
  x: number;
  travelled: number;
  lamp: number;
  /** What rides in the cab (Cell), placed in the engine's own coordinates. */
  children?: ReactNode;
}) {
  const wheels = [-0.95, -0.25, 0.45];
  return (
    <group position={[x, 0.25, 0]}>
      <Block at={[0, 0.22, 0]} size={[3.0, 0.22, 1.1]} surface={S(C.ironDark)} bevel={0.04} />
      {wheels.flatMap((wx) =>
        [-0.5, 0.5].map((z) => (
          <Wheel key={`${wx}${z}`} at={[wx, 0.27, z * 1.12]} r={0.27} turn={travelled / 0.27} />
        )),
      )}
      {/* Boiler and its brass bands. */}
      <Block
        at={[0.35, 0.44, 0]}
        size={[1.9, 0.6, 0.86]}
        surface={S(C.engine, { roughness: 0.45 })}
        bevel={0.12}
      />
      {[-0.3, 0.35, 1.0].map((bx) => (
        <Block
          key={bx}
          at={[bx, 0.42, 0]}
          size={[0.06, 0.64, 0.9]}
          surface={S(C.brass, { metalness: 0.6, roughness: 0.35 })}
          bevel={0.02}
        />
      ))}
      <Block at={[1.38, 0.4, 0]} size={[0.2, 0.84, 0.92]} surface={S(C.iron)} bevel={0.05} />
      <Block at={[1.0, 1.04, 0]} size={[0.24, 0.5, 0.24]} surface={S(C.iron)} bevel={0.04} />
      <Block at={[1.0, 1.5, 0]} size={[0.34, 0.08, 0.34]} surface={S(C.iron)} bevel={0.02} />
      <Block
        at={[0.25, 1.04, 0]}
        size={[0.32, 0.2, 0.36]}
        surface={S(C.brass, { metalness: 0.6, roughness: 0.3 })}
        bevel={0.08}
      />
      {/* An open footplate behind the boiler: a low rail round its back and sides, nothing over
          it, so Cell stands in the open and shows whole (the maintainer, 2026-12-19). */}
      {[-0.56, 0.56].map((z) => (
        <Block
          key={z}
          at={[-0.95, 0.44, z]}
          size={[1.0, 0.26, 0.05]}
          surface={S(C.engineDark)}
          bevel={0.02}
        />
      ))}
      <Block
        at={[-1.45, 0.44, 0]}
        size={[0.05, 0.26, 1.17]}
        surface={S(C.engineDark)}
        bevel={0.02}
      />
      {[-1.45, -0.45].flatMap((dx) =>
        [-0.56, 0.56].map((z) => (
          <Block
            key={`${dx}${z}`}
            at={[dx, 0.44, z]}
            size={[0.07, 0.34, 0.07]}
            surface={S(C.brass, { metalness: 0.6, roughness: 0.35 })}
            bevel={0.02}
          />
        )),
      )}
      {/* A crate on the footplate lifts Cell over the boiler, so the camera sees all of it. */}
      <Block
        at={[-0.95, 0.44, 0]}
        size={[0.62, 0.3, 0.62]}
        surface={S(C.wood, { roughness: 0.8 })}
        bevel={0.04}
      />
      {children}
      {/* Cowcatcher and buffer beam. */}
      <Block
        at={[1.62, 0.12, 0]}
        size={[0.26, 0.24, 1.08]}
        surface={S(C.red, { roughness: 0.5 })}
        bevel={0.04}
      />
      {/* Headlamp, lit by degrees. */}
      <Block at={[1.52, 0.86, 0]} size={[0.1, 0.22, 0.24]} surface={S(C.iron)} bevel={0.03} />
      <Block
        at={[1.58, 0.89, 0]}
        size={[0.03, 0.16, 0.18]}
        surface={lamp > 0 ? S(C.lamp, { glow: 3 * lamp }) : S(C.lampOff)}
        bevel={0.01}
        shadow={false}
      />
      <Glow at={[1.7, 0.97, 0]} size={1.6} color={C.lamp} strength={0.9 * lamp} />
      {lamp > 0 && (
        <spotLight
          position={[1.7, 0.97, 0]}
          target-position={[8, 0, 0]}
          angle={0.5}
          penumbra={0.6}
          intensity={18 * lamp}
          distance={14}
          color={C.lamp}
        />
      )}
    </group>
  );
}

/** A flatcar carrying a stack of green blocks: the year's work going by. */
export function Wagon({ x, travelled, seed }: { x: number; travelled: number; seed: string }) {
  const stacks = [-0.6, 0, 0.6].map((dx, i) => ({
    dx,
    h: 1 + Math.floor(random(`${seed}-${i}`) * 3),
  }));
  return (
    <group position={[x, 0.25, 0]}>
      <Block at={[0, 0.3, 0]} size={[2.1, 0.16, 1.1]} surface={S(C.iron)} bevel={0.04} />
      {[-0.65, 0.65].flatMap((wx) =>
        [-0.5, 0.5].map((z) => (
          <Wheel key={`${wx}${z}`} at={[wx, 0.24, z * 1.12]} r={0.22} turn={travelled / 0.22} />
        )),
      )}
      {stacks.flatMap(({ dx, h }) =>
        Array.from({ length: h }, (_, k) => (
          <Block
            // A block's level in its stack is where it stands, not a place in a list that reorders.
            // biome-ignore lint/suspicious/noArrayIndexKey: see above
            key={`${dx}-${k}`}
            at={[dx, 0.46 + k * 0.36, 0]}
            size={[0.5, 0.32, 0.8]}
            surface={S(GREENS[Math.min(3, k + 1)] ?? C.cell, { roughness: 0.55 })}
            bevel={0.05}
          />
        )),
      )}
    </group>
  );
}

/**
 * Cell, from boxes like the ride's (world/ride/cell.ts): feet, body with a face, a pack, two arms
 * and the crest of three cells. It faces +z. `frame` drives the blink and the idle bounce;
 * `wave` (0 to 1) raises its right arm.
 */
export function Cell({
  at,
  frame,
  wave,
  turn = 0,
}: {
  at: V3;
  frame: number;
  wave: number;
  /** Radians round y from facing +z; the stop turns it to the camera. */
  turn?: number;
}) {
  const k = 1.15;
  const f = ((frame % 60) + 60) % 60;
  const blink = f >= 40 && f < 44;
  const hop = Math.abs(Math.sin((f / 30) * Math.PI)) * 0.03;
  const leg = 0.13 * k;
  const armLift = 0.12 + wave * (0.25 + Math.max(0, Math.sin((f / 30) * Math.PI * 2)) * 0.25);
  return (
    <group position={[at[0], at[1] + hop, at[2]]} rotation={[0, turn, 0]}>
      {[-0.16, 0.16].map((x) => (
        <Block
          key={x}
          at={[x * k, 0, 0]}
          size={[0.16 * k, leg, 0.16 * k]}
          surface={S(C.cellDark)}
          bevel={0.03}
        />
      ))}
      <Block
        at={[0, leg, 0]}
        size={[0.64 * k, 0.62 * k, 0.6 * k]}
        surface={S(C.cell, { roughness: 0.5 })}
        bevel={0.09}
      />
      {/* Face on the front (+z). */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.14 * k, leg + 0.37 * k, 0.301 * k]}>
          {blink ? (
            <Block
              at={[0, 0, 0]}
              size={[0.11 * k, 0.025 * k, 0.012]}
              surface={S(C.ink)}
              bevel={0.004}
              shadow={false}
            />
          ) : (
            <>
              <Block
                at={[0, -0.08 * k, 0]}
                size={[0.11 * k, 0.16 * k, 0.012]}
                surface={S(C.ink)}
                bevel={0.004}
                shadow={false}
              />
              <Block
                at={[0.025 * k, 0.0, 0.007]}
                size={[0.035 * k, 0.04 * k, 0.006]}
                surface={S(C.white, { glow: 0.4 })}
                bevel={0.002}
                shadow={false}
              />
            </>
          )}
        </group>
      ))}
      <Block
        at={[0, leg + 0.17 * k, 0.301 * k]}
        size={[0.13 * k, 0.03 * k, 0.012]}
        surface={S(C.ink)}
        bevel={0.004}
        shadow={false}
      />
      <Block
        at={[0, leg + 0.14 * k, -0.36 * k]}
        size={[0.42 * k, 0.36 * k, 0.14 * k]}
        surface={S(C.iron)}
        bevel={0.04}
      />
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[side * 0.38 * k, leg + (side > 0 ? armLift : 0.12) * k, 0]}
          size={[0.11 * k, 0.28 * k, 0.11 * k]}
          surface={S(C.cell)}
          bevel={0.03}
        />
      ))}
      {[GREENS[1], GREENS[2], "#7ee787"].map((color, i) => (
        <Block
          key={color}
          at={[(i - 1) * 0.17 * k, leg + 0.62 * k, 0]}
          size={[0.16 * k, 0.11 * k, 0.16 * k]}
          surface={S(color, { roughness: 0.5 })}
          bevel={0.025}
        />
      ))}
    </group>
  );
}

const PUFFS = [0, 1, 2, 3] as const;

/** Puffs of smoke from the chimney: boxes that rise, grow and fade, on a 60-frame loop. */
export function Smoke({ at, frame }: { at: V3; frame: number }) {
  return (
    <group>
      {PUFFS.map((i) => {
        const t = ((((frame + i * 15) % 60) + 60) % 60) / 60;
        const s = 0.18 + t * 0.4;
        return (
          <mesh
            key={i}
            position={[at[0] - t * 0.8, at[1] + t * 1.6, at[2]]}
            rotation={[t, t * 1.3, 0]}
          >
            <boxGeometry args={[s, s, s]} />
            <meshStandardMaterial
              color="#c9d1d9"
              transparent
              opacity={0.45 * (1 - t) ** 1.5}
              depthWrite={false}
              roughness={1}
            />
          </mesh>
        );
      })}
    </group>
  );
}

export { clamp01 };
