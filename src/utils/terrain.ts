import { BufferAttribute, Color, IcosahedronGeometry, Vector3 } from "three";
import { PLANETS } from "../data/planets";
import { PONDS } from "../data/ponds";
import { forestDepth } from "./forest";
import { fbm, noiseField } from "./noise";

// Two shades of grass: sunny hilltops and slightly darker dips.
const GRASS_LIGHT = new Color("#86d65e");
const GRASS_DARK = new Color("#5aac46");
// Ponds: sand at the edge of the water, darker mud deeper down.
const SAND = new Color("#e3cf94");
const MUD = new Color("#8a7d52");
// The forest floor, deep in the woods: shaded under the trees.
const FOREST_FLOOR = new Color("#2f6a2c");

/** Turns a word like "projects" into a fixed number, so each planet gets its own hills. */
export function seedFrom(text: string) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 1000;
  return h;
}

// Each planet's `hills`, by its seed.
const HILLS = new Map(PLANETS.map((p) => [seedFrom(p.id), p.hills]));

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
  let height = hills(direction, radius, seed);
  // Ponds dig the ground down to a bowl: wherever the bowl is lower
  // than the hills, the ground follows the bowl.
  for (const pond of pondsFor(radius, seed)) {
    height = Math.min(height, bowl(pond, direction, radius));
  }
  return height;
}

/**
 * The hills alone, before any pond is dug into them. A planet's
 * hills keep the shape they had at its first size (its `hills`),
 * stretched round it as it grows: wider and gentler, as high.
 */
function hills(direction: Vector3, radius: number, seed: number) {
  const s = (HILLS.get(seed) ?? radius) / HILL_SIZE;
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
  const middle = new Vector3();
  const nearPonds = pondsFor(radius, seed);
  for (let i = 0; i < position.count; i += 3) {
    const sum = heights[i] + heights[i + 1] + heights[i + 2];
    const base = sum > 0 ? GRASS_LIGHT : GRASS_DARK;
    shade.copy(base);
    middle.fromBufferAttribute(position, i);
    middle.add(v.fromBufferAttribute(position, i + 1));
    middle.add(v.fromBufferAttribute(position, i + 2)).normalize();
    // Darker the deeper into the woods.
    shade.lerp(FOREST_FLOOR, 0.75 * forestDepth(middle, radius, seed));
    // Round a pond, low ground turns to sand, then mud under water.
    for (const pond of nearPonds) {
      const { out, shore } = aroundPond(pond, middle, radius);
      const below = pond.level - sum / 3; // under the water by this
      if (out > shore + 1.5 || below < -0.35) continue;
      const deep = Math.min(Math.max(below / POND_DEPTH, 0), 1);
      shade.copy(SAND).lerp(MUD, deep);
    }
    shade.multiplyScalar(0.93 + 0.14 * jitter(i, seed));
    for (let k = 0; k < 3; k++) shade.toArray(colors, (i + k) * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.computeVertexNormals(); // lighting needs normals that match the new shape
  return geometry;
}

// A pond is POND_DEPTH units deep in its middle. Past its shore the
// ground climbs: steeply right at the water's edge (BANK times the
// square root of how far out), then gently (SLOPE units up for
// each unit out), until it meets the hills. So the hills round a
// pond wear down into a gentle slope, and you can see the water
// from farther away. The water sits FREEBOARD below the lowest
// ground just round the shore, so it can never spill over.
export const POND_DEPTH = 1.5;
const BANK = 0.5;
const SLOPE = 0.2;
const FREEBOARD = 0.3;
// How far past the shore the water reaches, under the bank, so its
// edge is always hidden.
export const POND_OVERLAP = 0.6;

/** A pond, ready to dig: see PondSpot in data/ponds.ts. */
export type Pond = {
  middle: Vector3; // from the planet's center
  east: Vector3; // two directions along the ground at the middle,
  north: Vector3; // square to each other
  size: number;
  wander: number[]; // where the shore's bays and points fall
  level: number; // the water, above the planet's base radius
};

const ponds = new Map<number, Pond[]>();

/** A planet's ponds, worked out once and kept. */
export function pondsFor(radius: number, seed: number): Pond[] {
  const known = ponds.get(seed);
  if (known) return known;
  const planet = PLANETS.find((p) => seedFrom(p.id) === seed);
  const made = (PONDS[planet?.id ?? ""] ?? []).map((spot, i) => {
    const middle = new Vector3(...spot.direction).normalize();
    const east = new Vector3(1, 0, 0);
    if (Math.abs(middle.x) > 0.9) east.set(0, 0, 1);
    east.addScaledVector(middle, -east.dot(middle)).normalize();
    const north = new Vector3().crossVectors(middle, east);
    const wander = [1, 2, 3].map((k) => jitter(i * 7 + k, seed) * 6.28);
    const { size } = spot;
    const pond = { middle, east, north, size, wander, level: 0 };
    // The lowest the hills get in a band round the shore.
    let lowest = Infinity;
    for (let k = 0; k < 48; k++) {
      const angle = (k / 48) * Math.PI * 2;
      const shore = shoreAt(pond, angle);
      for (const out of [0, 0.6, 1.2]) {
        const dir = toward(pond, angle, shore + out, radius);
        lowest = Math.min(lowest, hills(dir, radius, seed));
      }
    }
    pond.level = lowest - FREEBOARD;
    return pond;
  });
  ponds.set(seed, made);
  return made;
}

/**
 * How far a pond's shore is from its middle, `angle` radians round
 * from east: its size, pushed in and out by three gentle waves, so
 * the shore has bays and points instead of being a circle.
 */
export function shoreAt(pond: Pond, angle: number) {
  const [a, b, c] = pond.wander;
  const wave =
    0.18 * Math.sin(2 * angle + a) +
    0.1 * Math.sin(3 * angle + b) +
    0.06 * Math.sin(5 * angle + c);
  return pond.size * (1 + wave);
}

/** The direction `out` units from a pond's middle, `angle` round. */
export function toward(
  pond: Pond,
  angle: number,
  out: number,
  radius: number,
) {
  const along = pond.east
    .clone()
    .multiplyScalar(Math.cos(angle))
    .addScaledVector(pond.north, Math.sin(angle));
  // On a sphere, going out d units turns you by d / radius.
  const turn = out / radius;
  return pond.middle
    .clone()
    .multiplyScalar(Math.cos(turn))
    .addScaledVector(along, Math.sin(turn));
}

/** Where `direction` is from a pond's middle: how far, which way. */
export function aroundPond(
  pond: Pond,
  direction: Vector3,
  radius: number,
) {
  const out = pond.middle.angleTo(direction) * radius;
  const north = direction.dot(pond.north);
  const angle = Math.atan2(north, direction.dot(pond.east));
  return { out, angle, shore: shoreAt(pond, angle) };
}

/** The pond's dug-out ground in `direction`: a bowl, then a bank. */
function bowl(pond: Pond, direction: Vector3, radius: number) {
  const { out, shore } = aroundPond(pond, direction, radius);
  if (out < shore) {
    const share = out / shore;
    return pond.level - POND_DEPTH * (1 - share * share);
  }
  const past = out - shore;
  return pond.level + BANK * Math.sqrt(past) + SLOPE * past;
}

// Until you can swim, you can wade in until the water is WADE
// units deep, and no farther.
const WADE = 0.5;
const feet = new Vector3();

/**
 * Keep `position` (your feet, from the planet's center) out of
 * water deeper than WADE, by moving it straight back toward the
 * shore. Changed in place. Walk into deep water and you slide
 * along the edge, like along a wall.
 */
export function keepAshore(
  ponds: Pond[],
  position: Vector3,
  radius: number,
) {
  feet.copy(position).normalize();
  for (const pond of ponds) {
    const { out, angle, shore } = aroundPond(pond, feet, radius);
    // The bowl is WADE deep this far out from the middle.
    const limit = shore * Math.sqrt(1 - WADE / POND_DEPTH);
    if (out >= limit) continue;
    const back = toward(pond, angle, limit, radius);
    position.copy(back.multiplyScalar(position.length()));
    feet.copy(back).normalize();
  }
}
