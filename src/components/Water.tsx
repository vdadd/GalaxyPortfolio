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
  Vector3,
} from "three";
import {
  mergeGeometries,
} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Planet } from "../data/planets";
import { makeRandom } from "../utils/noise";
import {
  POND_OVERLAP,
  pondsFor,
  seedFrom,
  shoreAt,
  terrainHeight,
  toward,
  type Pond,
} from "../utils/terrain";

// The water's surface: RINGS rings out from the middle, each of
// SPOKES points round.
const RINGS = 7;
const SPOKES = 40;
// Little waves: each point bobs up and down by up to RIPPLE units.
const RIPPLE = 0.035;
// Deep blue in the middle, paler toward the shallows at the edge.
const DEEP = new Color("#2b8fd6");
const SHALLOW = new Color("#8fd3f2");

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
        <PondWater key={i} pond={pond} radius={planet.radius} />
      ))}
      <PondPlants planet={planet} />
    </>
  );
}

type PondWaterProps = { pond: Pond; radius: number };

/**
 * One pond's water: part of a sphere at the water's height, cut to
 * the shape of its shore and a little past it, under the bank.
 */
function PondWater({ pond, radius }: PondWaterProps) {
  const { geometry, still } = useMemo(
    () => makeWater(pond, radius),
    [pond, radius],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);

  // Ripple: every point bobs on its own little wave. Flat shading
  // catches the light differently as the triangles tip.
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const xyz = geometry.getAttribute("position");
    const level = radius + pond.level;
    for (let i = 0; i < xyz.count; i++) {
      const x = still[i * 3];
      const y = still[i * 3 + 1];
      const z = still[i * 3 + 2];
      const wave =
        Math.sin(t * 1.6 + x * 1.7 + z * 1.3) +
        Math.sin(t * 1.1 - y * 1.9 + x * 0.7);
      const scale = 1 + (RIPPLE * 0.5 * wave) / level;
      xyz.setXYZ(i, x * scale, y * scale, z * scale);
    }
    xyz.needsUpdate = true;
  });

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial
        vertexColors
        transparent
        opacity={0.85}
        roughness={0.15}
        metalness={0.1}
        flatShading
      />
    </mesh>
  );
}

/** The water's points and triangles, and a still copy to ripple. */
function makeWater(pond: Pond, radius: number) {
  const level = radius + pond.level;
  const middle = pond.middle.clone().multiplyScalar(level);
  const positions = [...middle.toArray()];
  const colors = [...DEEP.toArray()];
  const color = new Color();
  for (let ring = 1; ring <= RINGS; ring++) {
    const share = ring / RINGS; // 0 in the middle, 1 at the edge
    color.copy(DEEP).lerp(SHALLOW, share * share);
    for (let s = 0; s < SPOKES; s++) {
      const angle = (s / SPOKES) * Math.PI * 2;
      const edge = shoreAt(pond, angle) + POND_OVERLAP;
      const dir = toward(pond, angle, share * edge, radius);
      positions.push(...dir.multiplyScalar(level).toArray());
      colors.push(color.r, color.g, color.b);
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
  const still = new Float32Array(positions);
  const geometry = new BufferGeometry();
  const xyz = new BufferAttribute(still.slice(), 3);
  geometry.setAttribute("position", xyz);
  const rgb = new BufferAttribute(new Float32Array(colors), 3);
  geometry.setAttribute("color", rgb);
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return { geometry, still };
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
