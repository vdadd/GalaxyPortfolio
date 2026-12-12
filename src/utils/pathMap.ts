import {
  DataTexture,
  LinearFilter,
  RGBAFormat,
  RepeatWrapping,
  ClampToEdgeWrapping,
  Vector3,
} from "three";
import { pathsFor } from "../data/paths";
import type { Planet } from "../data/planets";
import { TOWNS } from "../data/town";

/**
 * Where a planet's paths are, as a picture wrapped round it (like a
 * world map: across is longitude, down is latitude). Each texel
 * holds how far that spot is from the edge of the nearest path:
 *  - red: from a dirt path's edge
 *  - green: from paving (roads, walks to doors, the town square)
 *  - blue: how far out across the town square, from its middle
 * The ground's shading reads it to draw the paths right onto the
 * terrain (see groundMaterial.ts).
 *
 * Where two paths meet, their distances are blended, not just the
 * nearer one kept, so a junction fills in with a smooth curve
 * instead of one path's end poking into the other.
 */

export const MAP_WIDTH = 1536;
export const MAP_HEIGHT = 768;
// Distances are kept from -REACH to +REACH units (0 is the edge).
export const REACH = 0.8;
// How wide the blend is where two paths meet, in units: bigger
// rounds a junction off more.
const BLEND_DIRT = 1.0;
const BLEND_PAVED = 0.45;
// Paths grow a little wider and narrower along the way, by this
// share of their width.
const SWELL = 0.1;

type Field = Float32Array;

/**
 * A smooth minimum: like Math.min, but rounding off the corner
 * where `a` and `b` are close, by up to k / 4.
 */
function smin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

// Each row's latitude and each column's longitude, worked out once.
const rowSin = new Float32Array(MAP_HEIGHT);
const rowCos = new Float32Array(MAP_HEIGHT);
for (let y = 0; y < MAP_HEIGHT; y++) {
  const theta = ((y + 0.5) / MAP_HEIGHT) * Math.PI; // 0 at the top
  rowSin[y] = Math.sin(theta);
  rowCos[y] = Math.cos(theta);
}
const colSin = new Float32Array(MAP_WIDTH);
const colCos = new Float32Array(MAP_WIDTH);
for (let x = 0; x < MAP_WIDTH; x++) {
  const phi = ((x + 0.5) / MAP_WIDTH) * Math.PI * 2 - Math.PI;
  colSin[x] = Math.sin(phi);
  colCos[x] = Math.cos(phi);
}

/** Where a direction from the middle lands on the map. */
function toMap(d: Vector3) {
  const phi = Math.atan2(d.z, d.x); // -pi to pi
  const theta = Math.acos(Math.min(Math.max(d.y, -1), 1));
  return {
    x: ((phi + Math.PI) / (Math.PI * 2)) * MAP_WIDTH - 0.5,
    y: (theta / Math.PI) * MAP_HEIGHT - 0.5,
  };
}

/**
 * Call `visit(index, dx, dy, dz)` for every texel within `angle`
 * radians of direction `d`, with the texel's own direction.
 */
function around(
  d: Vector3,
  angle: number,
  visit: (i: number, x: number, y: number, z: number) => void,
) {
  const { x: cx, y: cy } = toMap(d);
  const rows = (angle / Math.PI) * MAP_HEIGHT + 1;
  const y0 = Math.max(0, Math.floor(cy - rows));
  const y1 = Math.min(MAP_HEIGHT - 1, Math.ceil(cy + rows));
  for (let y = y0; y <= y1; y++) {
    // Near the poles a texel covers less ground, so more of them.
    const sin = Math.max(rowSin[y], 0.02);
    const cols = Math.min(
      (angle / (Math.PI * 2 * sin)) * MAP_WIDTH + 1,
      MAP_WIDTH / 2,
    );
    const x0 = Math.floor(cx - cols);
    const x1 = Math.ceil(cx + cols);
    for (let xx = x0; xx <= x1; xx++) {
      const x = ((xx % MAP_WIDTH) + MAP_WIDTH) % MAP_WIDTH;
      const s = rowSin[y];
      visit(y * MAP_WIDTH + x, s * colCos[x], rowCos[y], s * colSin[x]);
    }
  }
}

/**
 * One path's distance field, only where it reaches: a map from
 * texel to how far it is from the path's edge.
 */
function stroke(
  points: Vector3[],
  loop: boolean,
  halfWidth: (i: number) => number,
  radius: number,
) {
  const near = new Map<number, number>();
  const count = loop ? points.length : points.length - 1;
  const ab = new Vector3();
  for (let i = 0; i < count; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const ha = halfWidth(i);
    const hb = halfWidth((i + 1) % points.length);
    ab.subVectors(b, a);
    const len2 = Math.max(ab.lengthSq(), 1e-12);
    const mid = a.clone().add(b).normalize();
    const span = a.angleTo(b) / 2 + (Math.max(ha, hb) + REACH) / radius;
    around(mid, span, (k, x, y, z) => {
      // Closest point on the chord from a to b, then how far off
      // it is along the ground.
      const t = Math.min(
        Math.max(
          ((x - a.x) * ab.x + (y - a.y) * ab.y + (z - a.z) * ab.z) / len2,
          0,
        ),
        1,
      );
      const ex = x - (a.x + ab.x * t);
      const ey = y - (a.y + ab.y * t);
      const ez = z - (a.z + ab.z * t);
      const d = Math.sqrt(ex * ex + ey * ey + ez * ez) * radius;
      const edge = d - (ha + (hb - ha) * t);
      const was = near.get(k);
      if (was === undefined || edge < was) near.set(k, edge);
    });
  }
  return near;
}

/** Fold one path into the field, blending it with what's there. */
function blendInto(field: Field, near: Map<number, number>, k: number) {
  for (const [i, d] of near) field[i] = smin(field[i], d, k);
}

const cache = new Map<string, DataTexture>();

/** The planet's path map, made once and kept. */
export function pathMapFor(planet: Planet) {
  const known = cache.get(planet.id);
  if (known) return known;

  const size = MAP_WIDTH * MAP_HEIGHT;
  const dirt: Field = new Float32Array(size).fill(REACH);
  const paved: Field = new Float32Array(size).fill(REACH);
  const square: Field = new Float32Array(size).fill(1);
  const { radius } = planet;

  pathsFor(planet).forEach((path, n) => {
    const half = path.width / 2;
    // Dirt swells and narrows a little; paving is laid even.
    const halfWidth = path.paved
      ? () => half
      : (i: number) => half * (1 + SWELL * Math.sin(i * 0.35 + n * 2.1));
    const near = stroke(path.points, path.loop, halfWidth, radius);
    if (path.paved) blendInto(paved, near, BLEND_PAVED);
    else blendInto(dirt, near, BLEND_DIRT);
  });

  // The town square: a round of paving, and how far across it.
  const town = TOWNS[planet.id];
  if (town) {
    const middle = new Vector3(...town.plaza).normalize();
    const p = new Vector3();
    around(middle, (town.size + REACH) / radius, (k, x, y, z) => {
      p.set(x, y, z);
      const out = p.angleTo(middle) * radius;
      paved[k] = smin(paved[k], out - town.size, BLEND_PAVED);
      square[k] = Math.min(square[k], out / town.size);
    });
  }

  // Pack it into bytes: 0 is -REACH, 255 is +REACH.
  const data = new Uint8Array(size * 4);
  const pack = (d: number) =>
    Math.round(Math.min(Math.max(0.5 + d / (2 * REACH), 0), 1) * 255);
  for (let i = 0; i < size; i++) {
    data[i * 4] = pack(dirt[i]);
    data[i * 4 + 1] = pack(paved[i]);
    data[i * 4 + 2] = Math.round(Math.min(square[i], 1) * 255);
    data[i * 4 + 3] = 255;
  }
  const texture = new DataTexture(data, MAP_WIDTH, MAP_HEIGHT, RGBAFormat);
  // Wraps round east to west; smooth between texels, and no
  // shrunken copies (they'd show a seam where the map wraps).
  texture.wrapS = RepeatWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  cache.set(planet.id, texture);
  return texture;
}
