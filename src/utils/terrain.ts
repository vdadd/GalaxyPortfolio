import { BufferAttribute, Color, IcosahedronGeometry, Vector3 } from "three";
import { fbm, noiseField } from "./noise";

// Two shades of grass: sunny hilltops and slightly darker dips.
const GRASS_LIGHT = new Color("#86d65e");
const GRASS_DARK = new Color("#5aac46");

/** Turns a word like "projects" into a fixed number, so each planet gets its own hills. */
export function seedFrom(text: string) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 1000;
  return h;
}

const HILL_SIZE = 12; // roughly how many units across a big hill is
const HILL_HEIGHT = 2.8; // fractal noise is about -0.5..0.5, so hills rise/dip up to ~1.4 units

/**
 * How far the ground rises (+) or dips (-) from the planet's base radius in a
 * direction from its center. It reads 3 octaves of fractal noise at that point on
 * the sphere: broad hills, smaller bumps on them, and small lumps on those.
 * Dividing by HILL_SIZE keeps hills the same size on big and small planets.
 * Same inputs always give the same answer, so Phase 4's walking can reuse it.
 */
export function terrainHeight(direction: Vector3, radius: number, seed: number) {
  const s = radius / HILL_SIZE;
  return fbm(noiseField(seed), direction.x * s, direction.y * s, direction.z * s, 3) * HILL_HEIGHT;
}

/** A fixed "random" number from 0 to 1 for each (n, seed) pair: same input, same output. */
function jitter(n: number, seed: number) {
  const x = Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x); // keep just the part after the decimal point
}

/**
 * Distance from the planet's center to the ground in a direction (hills included).
 * Anything that stands on a planet (Launch Star, landmarks, NPCs) uses this.
 */
export function groundRadius(direction: [number, number, number], radius: number, seed: number) {
  return radius + terrainHeight(new Vector3(...direction).normalize(), radius, seed);
}

/** A bumpy, grassy low-poly sphere: light grass on the hills, darker grass in the dips. */
export function makeTerrainGeometry(radius: number, seed: number) {
  // Bigger planets get more detail, so every triangle stays about 1.4 units wide:
  // small enough to follow the smallest bumps in the hills. Every triangle has its
  // own 3 vertices (nothing shared), which lets us color each triangle separately.
  const detail = Math.max(4, Math.round(radius / 1.5));
  const geometry = new IcosahedronGeometry(radius, detail);
  const position = geometry.getAttribute("position");
  const heights: number[] = [];
  const v = new Vector3();

  // Push each vertex in or out along its own direction from the center.
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).normalize();
    const h = terrainHeight(v, radius, seed);
    heights.push(h);
    v.multiplyScalar(radius + h);
    position.setXYZ(i, v.x, v.y, v.z);
  }

  // Two tones: a triangle that sits above the average ground gets the light grass.
  // Each triangle is then nudged a few percent lighter or darker, so big lawns
  // look hand-painted instead of flat.
  const colors = new Float32Array(position.count * 3);
  const shade = new Color();
  for (let i = 0; i < position.count; i += 3) {
    const base = heights[i] + heights[i + 1] + heights[i + 2] > 0 ? GRASS_LIGHT : GRASS_DARK;
    shade.copy(base).multiplyScalar(0.93 + 0.14 * jitter(i, seed));
    for (let k = 0; k < 3; k++) shade.toArray(colors, (i + k) * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.computeVertexNormals(); // lighting needs normals that match the new shape
  return geometry;
}
