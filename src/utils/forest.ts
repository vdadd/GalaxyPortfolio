import type { Vector3 } from "three";
import { fbm, noiseField } from "./noise";

/** 0 below `from`, 1 above `to`, a smooth S-shaped ramp between. */
function smoothstep(from: number, to: number, x: number) {
  const t = Math.min(Math.max((x - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
}

/**
 * How deep into a forest a spot is, 0 in the open to 1 deep inside:
 * a fractal noise map over the planet, in patches about 8 units
 * across. Well over half of each planet's open ground is woods.
 * The trees grow by it, and the ground darkens under them by it.
 */
export function forestDepth(dir: Vector3, radius: number, seed: number) {
  const s = radius / 8;
  const field = noiseField(seed + 1000);
  return smoothstep(-0.12, 0.02, fbm(field, dir.x * s, dir.y * s, dir.z * s, 3));
}
