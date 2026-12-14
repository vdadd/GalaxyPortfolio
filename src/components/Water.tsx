import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  Ray,
  Vector3,
} from "three";
import {
  mergeGeometries,
} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Planet } from "../data/planets";
import { makeRandom } from "../utils/noise";
import { RIPPLE, WATER, tickWater } from "./WaterMaterial";
import {
  POND_OVERLAP,
  makeTerrainGeometry,
  pondsFor,
  seedFrom,
  shoreAt,
  terrainHeight,
  toward,
  type Pond,
} from "../utils/terrain";

// The water's surface: RINGS rings out from the middle, each of
// SPOKES points round. Fine enough that the foam can follow the
// shore closely.
const RINGS = 16;
const SPOKES = 72;
// The ground's triangles near a pond reach this far past its shore.
const NEAR_SHORE = 3;

// Reeds and lily pads.
const STALK = new Color("#6a9a3c");
const CATTAIL = new Color("#7a4a26");
const PAD = new Color("#3f9a3e");
const BLOSSOM = new Color("#ffb3d1");
const Y_AXIS = new Vector3(0, 1, 0);

/** The water in each of a planet's ponds, and what grows there. */
export function Water({ planet }: { planet: Planet }) {
  const ponds = pondsFor(planet.radius, seedFrom(planet.id));
  return (
    <>
      {ponds.map((pond, i) => (
        <PondWater key={i} pond={pond} planet={planet} />
      ))}
      <PondPlants planet={planet} />
    </>
  );
}

type PondWaterProps = { pond: Pond; planet: Planet };

/**
 * One pond's water: part of a sphere at the water's height, cut to
 * the shape of its shore and a little past it, under the bank. Its
 * look (colour by depth, foam, ripples, sky and sun on it) is all
 * worked out on the graphics card: see WaterMaterial.ts.
 */
function PondWater({ pond, planet }: PondWaterProps) {
  const geometry = useMemo(() => makeWater(pond, planet), [pond, planet]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  // Move the waves on.
  useFrame(({ clock }) => tickWater(clock.elapsedTime));

  return (
    <mesh
      geometry={geometry}
      material={WATER}
      // The sun's shadows skip the water: it neither casts them nor
      // needs them (its own shading does the work).
      userData={{ noShadow: true }}
    />
  );
}

/**
 * The water's points and triangles. Each point also gets how deep
 * the water is under it, measured down to the very triangles of
 * ground the planet is drawn with, so the foam lies right where you
 * see water meet land.
 */
function makeWater(pond: Pond, planet: Planet) {
  const { radius } = planet;
  const level = radius + pond.level;
  const floor = groundNear(pond, planet);
  const ray = new Ray(new Vector3(), new Vector3());
  const hit = new Vector3();
  const positions: number[] = [];
  const depths: number[] = [];
  /** Add the point in direction `dir`, and the water's depth there. */
  const add = (dir: Vector3) => {
    positions.push(dir.x * level, dir.y * level, dir.z * level);
    // Shoot a ray from the planet's middle out through the ground.
    ray.direction.copy(dir);
    let ground = radius + terrainHeight(dir, radius, seedFrom(planet.id));
    for (const [a, b, c] of floor) {
      if (ray.intersectTriangle(a, b, c, false, hit)) {
        ground = hit.length();
        break;
      }
    }
    depths.push(level - ground); // below 0: the water is under the bank
  };

  add(pond.middle);
  for (let ring = 1; ring <= RINGS; ring++) {
    const share = ring / RINGS; // 0 in the middle, 1 at the edge
    for (let s = 0; s < SPOKES; s++) {
      const angle = (s / SPOKES) * Math.PI * 2;
      const edge = shoreAt(pond, angle) + POND_OVERLAP;
      add(toward(pond, angle, share * edge, radius));
    }
  }
  // Point `s` of ring `ring` (the middle is point 0).
  const at = (ring: number, s: number) =>
    1 + (ring - 1) * SPOKES + (s % SPOKES);
  const triangles: number[] = [];
  for (let s = 0; s < SPOKES; s++) {
    triangles.push(0, at(1, s), at(1, s + 1));
    for (let ring = 1; ring < RINGS; ring++) {
      triangles.push(at(ring, s), at(ring + 1, s), at(ring + 1, s + 1));
      triangles.push(at(ring, s), at(ring + 1, s + 1), at(ring, s + 1));
    }
  }
  const geometry = new BufferGeometry();
  const xyz = new BufferAttribute(new Float32Array(positions), 3);
  geometry.setAttribute("position", xyz);
  const depth = new BufferAttribute(new Float32Array(depths), 1);
  geometry.setAttribute("depth", depth);
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  // The waves lift the water a little: keep it from being culled
  // at the edge of the screen.
  geometry.computeBoundingSphere();
  if (geometry.boundingSphere) geometry.boundingSphere.radius += RIPPLE * 2;
  return geometry;
}

// Each planet's ground triangles, worked out once (only the water
// needs them, and only while it's being built).
const grounds = new Map<string, BufferGeometry>();

/** The triangles of a planet's drawn ground round a pond. */
function groundNear(pond: Pond, planet: Planet) {
  let ground = grounds.get(planet.id);
  if (!ground) {
    ground = makeTerrainGeometry(planet.radius, seedFrom(planet.id));
    grounds.set(planet.id, ground);
  }
  const xyz = ground.getAttribute("position");
  // As an angle from the pond's middle, as seen from the planet's.
  const reach = (pond.size * 1.4 + POND_OVERLAP + NEAR_SHORE) / planet.radius;
  const near = Math.cos(reach);
  const found: [Vector3, Vector3, Vector3][] = [];
  const middle = new Vector3();
  // The ground's points come three to a triangle (see terrain.ts).
  for (let i = 0; i < xyz.count; i += 3) {
    const a = new Vector3().fromBufferAttribute(xyz, i);
    const b = new Vector3().fromBufferAttribute(xyz, i + 1);
    const c = new Vector3().fromBufferAttribute(xyz, i + 2);
    middle.copy(a).add(b).add(c).normalize();
    if (middle.dot(pond.middle) > near) found.push([a, b, c]);
  }
  return found;
}

/**
 * Reeds in clumps round each pond's shallows, and lily pads on its
 * water, a few with a flower. Tall reeds also help you spot a pond
 * from across the hills. All of it is one mesh: one draw call.
 */
function PondPlants({ planet }: { planet: Planet }) {
  const geometry = useMemo(() => makePlants(planet), [planet]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  if (!geometry) return null;
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial vertexColors flatShading roughness={0.9} />
    </mesh>
  );
}

function makePlants(planet: Planet) {
  const { radius } = planet;
  const seed = seedFrom(planet.id);
  const random = makeRandom(seed + 55);
  const parts: BufferGeometry[] = [];
  const at = new Vector3();
  const turn = new Quaternion();
  const lean = new Quaternion();
  const axis = new Vector3();
  const place = new Matrix4();
  const size = new Vector3(1, 1, 1);

  /** Add `shape`, all one color, standing at `at` turned by `turn`. */
  const add = (shape: BufferGeometry, color: Color) => {
    const piece = shape.index ? shape.toNonIndexed() : shape;
    const count = piece.getAttribute("position").count;
    const rgb = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(rgb, i * 3);
    piece.setAttribute("color", new BufferAttribute(rgb, 3));
    parts.push(piece.applyMatrix4(place.compose(at, turn, size)));
  };

  for (const pond of pondsFor(radius, seed)) {
    // Clumps of three reeds, in the shallows just inside the shore,
    // each leaning a little its own way.
    for (let c = 0; c < Math.round(pond.size * 1.6); c++) {
      const angle = random() * Math.PI * 2;
      for (let k = 0; k < 3; k++) {
        const a = angle + (random() - 0.5) * 0.25;
        const out = shoreAt(pond, a) - 0.15 - random() * 0.35;
        const dir = toward(pond, a, out, radius);
        const ground = radius + terrainHeight(dir, radius, seed);
        at.copy(dir).multiplyScalar(ground - 0.05);
        axis.set(Math.cos(a * 7), 0, Math.sin(a * 7));
        lean.setFromAxisAngle(axis, (random() - 0.5) * 0.3);
        turn.setFromUnitVectors(Y_AXIS, dir).multiply(lean);
        const tall = 0.9 + random() * 0.6;
        const stalk = new CylinderGeometry(0.02, 0.03, tall, 4);
        add(stalk.translate(0, tall / 2, 0), STALK);
        const head = new CapsuleGeometry(0.05, 0.18, 2, 6);
        add(head.translate(0, tall - 0.12, 0), CATTAIL);
      }
    }
    // Lily pads: flat disks with a notch cut out, floating just
    // above the ripples.
    for (let p = 0; p < Math.round(pond.size * 1.3); p++) {
      const angle = random() * Math.PI * 2;
      const out = (0.25 + random() * 0.5) * shoreAt(pond, angle);
      const dir = toward(pond, angle, out, radius);
      at.copy(dir).multiplyScalar(radius + pond.level + 0.04);
      lean.setFromAxisAngle(Y_AXIS, random() * Math.PI * 2);
      turn.setFromUnitVectors(Y_AXIS, dir).multiply(lean);
      const r = 0.25 + random() * 0.15;
      const notch = 0.6;
      const pad = new CylinderGeometry(
        r, r, 0.03, 10, 1, false, notch / 2, Math.PI * 2 - notch,
      );
      add(pad, PAD);
      if (random() < 0.35) {
        const bloom = new IcosahedronGeometry(0.08, 0);
        add(bloom.translate(0, 0.06, 0), BLOSSOM);
      }
    }
  }
  if (parts.length === 0) return null;
  return mergeGeometries(parts);
}
