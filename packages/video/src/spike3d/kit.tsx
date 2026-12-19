/*
 * SPIKE (#311), throwaway: the parts the three.js stop is built from. Every solid is a box with
 * bevelled edges and lit materials, so detail comes from bevels, trims and light, never from round
 * shapes (the maintainer rejected a smooth model; ADR-0039's bevelled blocks were approved).
 */
import { useMemo } from "react";
import {
  AdditiveBlending,
  CanvasTexture,
  type Color,
  type InstancedMesh,
  Matrix4,
  Quaternion,
  Color as ThreeColor,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type V3 = [number, number, number];

const geometries = new Map<string, RoundedBoxGeometry>();

/** One shared bevelled box geometry per size and bevel. */
export function bevelGeometry(size: V3, radius: number): RoundedBoxGeometry {
  const r = Math.min(radius, ...size.map((s) => s / 2 - 0.001));
  const key = `${size.join(",")}|${r}`;
  let geometry = geometries.get(key);
  if (!geometry) {
    geometry = new RoundedBoxGeometry(size[0], size[1], size[2], 2, Math.max(0.001, r));
    geometries.set(key, geometry);
  }
  return geometry;
}

export type Surface = {
  color: string;
  roughness?: number;
  metalness?: number;
  emissive?: string;
  /** How bright the emissive colour is; 0 leaves the surface unlit. */
  glow?: number;
  opacity?: number;
};

/** A bevelled box whose bottom centre stands at `at` (y up), turned `turn` radians round y. */
export function Block({
  at,
  size,
  surface,
  bevel = 0.04,
  turn = 0,
  shadow = true,
}: {
  at: V3;
  size: V3;
  surface: Surface;
  bevel?: number;
  turn?: number;
  shadow?: boolean;
}) {
  const geometry = useMemo(() => bevelGeometry(size, bevel), [size, bevel]);
  return (
    <mesh
      geometry={geometry}
      position={[at[0], at[1] + size[1] / 2, at[2]]}
      rotation={[0, turn, 0]}
      castShadow={shadow}
      receiveShadow
    >
      <Material surface={surface} />
    </mesh>
  );
}

export function Material({ surface }: { surface: Surface }) {
  const glow = surface.glow ?? 0;
  return (
    <meshStandardMaterial
      color={surface.color}
      roughness={surface.roughness ?? 0.72}
      metalness={surface.metalness ?? 0.05}
      emissive={glow > 0 ? (surface.emissive ?? surface.color) : "#000000"}
      emissiveIntensity={glow}
      transparent={surface.opacity !== undefined}
      opacity={surface.opacity ?? 1}
    />
  );
}

/** Many bevelled boxes of one size in one draw call: sleepers, the year's squares, windows. */
export function Blocks({
  size,
  bevel = 0.03,
  items,
  surface,
  shadow = true,
}: {
  size: V3;
  bevel?: number;
  /** Bottom centre, a height scale, and a colour (and glow) for each. */
  items: { at: V3; tall?: number; color?: string; glow?: number }[];
  surface: Surface;
  shadow?: boolean;
}) {
  const geometry = useMemo(() => bevelGeometry(size, bevel), [size, bevel]);
  const ref = (mesh: InstancedMesh | null) => {
    if (!mesh) return;
    const m = new Matrix4();
    const q = new Quaternion();
    const color = new ThreeColor();
    items.forEach((item, i) => {
      const tall = item.tall ?? 1;
      m.compose(
        new Vector3(item.at[0], item.at[1] + (size[1] * tall) / 2, item.at[2]),
        q,
        new Vector3(1, tall, 1),
      );
      mesh.setMatrixAt(i, m);
      color.set(item.color ?? surface.color);
      // Emissive per instance is not available on a standard material: a glowing instance is drawn
      // brighter instead, which reads the same under tone mapping.
      if (item.glow) color.multiplyScalar(1 + item.glow);
      mesh.setColorAt(i, color as Color);
    });
    mesh.count = items.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, undefined, Math.max(1, items.length)]}
      castShadow={shadow}
      receiveShadow
    >
      <meshStandardMaterial
        color="#ffffff"
        roughness={surface.roughness ?? 0.72}
        metalness={surface.metalness ?? 0.05}
      />
    </instancedMesh>
  );
}

let haloTexture: CanvasTexture | null = null;

/** A soft round halo, drawn once. Only light is round: every solid stays a box. */
function halo(): CanvasTexture {
  if (haloTexture) return haloTexture;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const g = canvas.getContext("2d");
  if (g) {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.25, "rgba(255,255,255,0.45)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  }
  haloTexture = new CanvasTexture(canvas);
  return haloTexture;
}

/** A lamp's glow in the air round it, facing the camera. */
export function Glow({
  at,
  size,
  color,
  strength,
}: {
  at: V3;
  size: number;
  color: string;
  strength: number;
}) {
  if (strength <= 0.001) return null;
  return (
    <sprite position={at} scale={[size, size, 1]}>
      <spriteMaterial
        map={halo()}
        color={color}
        transparent
        opacity={Math.min(1, strength)}
        blending={AdditiveBlending}
        depthWrite={false}
      />
    </sprite>
  );
}

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
