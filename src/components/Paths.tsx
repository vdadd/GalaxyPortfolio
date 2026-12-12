import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, Color, Vector3 } from "three";
import { pathsFor } from "../data/paths";
import type { Planet } from "../data/planets";
import { TOWNS } from "../data/town";
import { groundProbe } from "../utils/ground";
import { makeRandom } from "../utils/noise";
import { seedFrom } from "../utils/terrain";

// Packed dirt down the middle, darker and looser at the edges.
const MIDDLE = new Color("#c9a36b");
const EDGE = new Color("#9e7548");
// A town's roads and square: pale paving stones, with a darker
// curb.
const PAVING = new Color("#d8cfbd");
const CURB = new Color("#9c917d");
// The square is laid in rings this far apart, out to its edge.
const RING = 0.5;
// Points across a path, from edge to edge, as shares of half its
// width. The middle two are the packed part.
const ACROSS = [-1, -0.45, 0.45, 1];
// A path lies this far above the ground. Each one lies a hair
// above the one before, so where two cross they don't flicker.
const LIFT = 0.03;
const LIFT_EACH = 0.004;

/** A planet's dirt paths and paved roads, all in one mesh. */
export function Paths({ planet }: { planet: Planet }) {
  const geometry = useMemo(() => makePaths(planet), [planet]);
  // Free its GPU memory if the planet is ever removed.
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry}>
      {/* polygonOffset: drawn as if a little nearer the camera, so
          the ground under it never pokes through. */}
      <meshStandardMaterial
        vertexColors
        flatShading
        roughness={1}
        polygonOffset
        polygonOffsetFactor={-1}
        polygonOffsetUnits={-1}
      />
    </mesh>
  );
}

/**
 * A strip of dirt along each path: a row of points across it at
 * every point down its middle, each dropped onto the ground right
 * where it's drawn, then joined up into triangles.
 */
function makePaths(planet: Planet) {
  const groundAt = groundProbe(planet);
  const random = makeRandom(seedFrom(planet.id) + 99);
  const positions: number[] = [];
  const colors: number[] = [];
  const triangles: number[] = [];
  const forward = new Vector3();
  const side = new Vector3();
  const dir = new Vector3();
  const color = new Color();

  pathsFor(planet).forEach((path, k) => {
    const { points, width, loop, paved } = path;
    const n = points.length;
    const lift = LIFT + LIFT_EACH * k;
    const start = positions.length / 3;
    // It grows a little wider and narrower along the way.
    const p1 = random() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const p = points[i];
      // Its neighbors. A loop wraps round; a trail stops at its ends.
      const last = n - 1;
      const before = points[loop ? (i + last) % n : Math.max(i - 1, 0)];
      const after = points[loop ? (i + 1) % n : Math.min(i + 1, last)];
      // Square to the way it runs, along the ground.
      forward.subVectors(after, before);
      side.crossVectors(p, forward).normalize();
      const half = (width / 2) * (1 + 0.12 * Math.sin(i * 0.35 + p1));
      for (const share of ACROSS) {
        const edge = Math.abs(share) === 1;
        // Ragged edges, like dirt worn into grass. Paving is laid
        // straight.
        const rag = paved ? 0 : 0.16;
        const out = edge ? share + rag * (random() - 0.5) : share;
        dir.copy(p).multiplyScalar(planet.radius);
        dir.addScaledVector(side, out * half).normalize();
        const ground = groundAt(dir) + lift;
        positions.push(dir.x * ground, dir.y * ground, dir.z * ground);
        if (paved) color.copy(edge ? CURB : PAVING);
        else color.copy(edge ? EDGE : MIDDLE);
        color.multiplyScalar(0.94 + 0.12 * random());
        colors.push(color.r, color.g, color.b);
      }
    }
    // Two triangles between each pair of neighbors, facing up. A
    // loop joins its last row back to its first.
    const rows = loop ? n : n - 1;
    for (let i = 0; i < rows; i++) {
      const a = start + i * ACROSS.length;
      const b = start + ((i + 1) % n) * ACROSS.length;
      for (let j = 0; j < ACROSS.length - 1; j++) {
        triangles.push(a + j, b + j, a + j + 1);
        triangles.push(a + j + 1, b + j, b + j + 1);
      }
    }
  });

  // A town's square: rings of paving out from its middle, joined
  // up into triangles, lying a hair above every road.
  const town = TOWNS[planet.id];
  if (town) {
    const lift = LIFT + LIFT_EACH * (pathsFor(planet).length + 1);
    const middle = new Vector3(...town.plaza).normalize();
    const east = new Vector3(1, 0, 0);
    if (Math.abs(middle.x) > 0.9) east.set(0, 0, 1);
    east.addScaledVector(middle, -east.dot(middle)).normalize();
    const north = new Vector3().crossVectors(middle, east);
    const rings = Math.ceil(town.size / RING);
    const around = 32;
    const start = positions.length / 3;
    for (let r = 0; r <= rings; r++) {
      const out = (town.size * r) / rings;
      for (let a = 0; a < around; a++) {
        const angle = (a / around) * Math.PI * 2;
        dir.copy(middle).multiplyScalar(planet.radius);
        dir.addScaledVector(east, Math.cos(angle) * out);
        dir.addScaledVector(north, Math.sin(angle) * out).normalize();
        const ground = groundAt(dir) + lift;
        positions.push(dir.x * ground, dir.y * ground, dir.z * ground);
        // A darker curb round the edge, and a ring of darker
        // stones every other ring, like laid paving.
        const curb = r === rings || r % 3 === 1;
        color.copy(curb ? CURB : PAVING);
        color.lerp(PAVING, r === rings ? 0 : 0.5);
        color.multiplyScalar(0.94 + 0.12 * random());
        colors.push(color.r, color.g, color.b);
      }
    }
    for (let r = 0; r < rings; r++) {
      for (let a = 0; a < around; a++) {
        const i = start + r * around + a;
        const next = start + r * around + ((a + 1) % around);
        triangles.push(i, i + around, next);
        triangles.push(next, i + around, next + around);
      }
    }
  }

  const geometry = new BufferGeometry();
  const xyz = new BufferAttribute(new Float32Array(positions), 3);
  const rgb = new BufferAttribute(new Float32Array(colors), 3);
  geometry.setAttribute("position", xyz);
  geometry.setAttribute("color", rgb);
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}
