import { useLayoutEffect, useMemo, useRef } from "react";
import {
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  IcosahedronGeometry,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type InstancedMesh,
  type Material,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type Planet as PlanetData } from "../data/planets";
import { scatterDecor, type DecorKind } from "../utils/scatter";
import { clearingsFor } from "../data/landmarks";
import { placeOnSurface } from "../utils/surface";
import { seedFrom } from "../utils/terrain";

/**
 * Glue several simple shapes into one, so a whole tree canopy is a single shape.
 * mergeGeometries needs every piece in the same format, so indexed shapes
 * (cones, cylinders) are first unrolled into plain triangle lists.
 */
function combine(...parts: BufferGeometry[]) {
  return mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
}
const blob = (r: number, x: number, y: number, z: number) =>
  new IcosahedronGeometry(r, 1).translate(x, y, z);

// Every shape's base sits at y = 0, which is ground level once it's placed on a planet.
// Short trunks keep the canopy close to the ground, so trees look bushy rather than
// like lollipops sticking out of the planet.
const trunkShape = new CylinderGeometry(0.12, 0.18, 0.8, 6).translate(0, 0.4, 0);
const roundCanopyShape = combine(
  blob(0.8, 0, 1.3, 0),
  blob(0.6, 0.45, 1.05, 0.2),
  blob(0.55, -0.4, 1.1, -0.25),
  blob(0.5, 0.05, 1.75, 0.1),
);
const pineCanopyShape = combine(
  new ConeGeometry(0.9, 1.2, 7).translate(0, 0.95, 0),
  new ConeGeometry(0.7, 1.0, 7).translate(0, 1.55, 0),
  new ConeGeometry(0.45, 0.8, 7).translate(0, 2.1, 0),
);
const bushShape = combine(blob(0.45, 0, 0.3, 0), blob(0.35, 0.35, 0.22, 0.1), blob(0.3, -0.3, 0.2, -0.12));
const rockShape = new DodecahedronGeometry(0.4, 0).translate(0, 0.15, 0);
// Three thin blades, each leaning out a little in a different direction.
const tuftShape = combine(
  ...[0, 2.1, 4.2].map((turn) =>
    new ConeGeometry(0.035, 0.38, 3).translate(0, 0.19, 0).rotateZ(0.25).rotateY(turn),
  ),
);
const stemShape = new CylinderGeometry(0.025, 0.025, 0.4, 4).translate(0, 0.2, 0);
const bloomShape = new IcosahedronGeometry(0.15, 0).translate(0, 0.45, 0);

// Most materials are white; each copy gets its own color from a palette below,
// so one draw call can show many shades.
const paint = (color: string) =>
  new MeshStandardMaterial({ color, flatShading: true, roughness: 0.9 });
const tinted = paint("#ffffff");
const bark = paint("#7a5232");
const stem = paint("#3f9a4a");

const palette = (...hexes: string[]) => hexes.map((h) => new Color(h));
const COLORS: Record<DecorKind, Color[]> = {
  roundTree: palette("#2f8f46", "#3a9a4a", "#2c7d40", "#48a84e"),
  pineTree: palette("#1f6f43", "#256f3a", "#2a7a4a"),
  bush: palette("#3d9a46", "#4aa64a", "#58b04c"),
  rock: palette("#8a8f99", "#9aa0a8", "#7d838c"),
  tuft: palette("#4f9f3e", "#6fbf4f", "#3f8f3a"),
  flower: palette("#ff8fb1", "#fff4c2", "#ffd34d", "#9fd8ff", "#ffffff", "#c79bff"),
};
const pick = (colors: Color[], variant: number) => colors[Math.floor(variant * colors.length)];

const Y_AXIS = new Vector3(0, 1, 0);

type InstancedProps = {
  geometry: BufferGeometry;
  material: Material;
  matrices: Matrix4[]; // one per copy: its position, rotation and size packed together
  colors?: Color[]; // optional: one per copy
};

/**
 * Draws every copy of one shape in a single GPU draw call (an InstancedMesh),
 * instead of one draw call per copy. Each copy gets its own matrix (and color).
 */
function Instanced({ geometry, material, matrices, colors }: InstancedProps) {
  const mesh = useRef<InstancedMesh>(null);

  // Runs after React creates the mesh but before the first frame is drawn.
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    matrices.forEach((matrix, i) => m.setMatrixAt(i, matrix));
    colors?.forEach((color, i) => m.setColorAt(i, color));
    m.instanceMatrix.needsUpdate = true; // tell three.js to re-upload to the GPU
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere(); // so off-screen checks account for every copy
  }, [matrices, colors]);

  return <instancedMesh ref={mesh} args={[geometry, material, matrices.length]} />;
}

type Batch = { matrices: Matrix4[]; colors: Color[] };
const emptyBatch = (): Batch => ({ matrices: [], colors: [] });

export function Decor({ planet }: { planet: PlanetData }) {
  // Work out every item's matrix and color once per planet, one batch per kind.
  const batches = useMemo(() => {
    const byKind: Record<DecorKind, Batch> = {
      roundTree: emptyBatch(),
      pineTree: emptyBatch(),
      bush: emptyBatch(),
      rock: emptyBatch(),
      flower: emptyBatch(),
      tuft: emptyBatch(),
    };
    for (const item of scatterDecor(planet.radius, seedFrom(planet.id), clearingsFor(planet.id))) {
      const { position, quaternion } = placeOnSurface(item.direction, item.ground);
      // Stand it upright on the surface, then give it its own random turn.
      quaternion.multiply(new Quaternion().setFromAxisAngle(Y_AXIS, item.yaw));
      const size = new Vector3(item.scale, item.scale, item.scale);
      byKind[item.kind].matrices.push(new Matrix4().compose(position, quaternion, size));
      byKind[item.kind].colors.push(pick(COLORS[item.kind], item.variant));
    }
    // Both tree kinds share one trunk shape, so their trunks go in one batch.
    const trunks = [...byKind.roundTree.matrices, ...byKind.pineTree.matrices];
    return { ...byKind, trunks };
  }, [planet.radius, planet.id]);

  const { roundTree, pineTree, bush, rock, flower, tuft, trunks } = batches;
  // 8 draw calls per planet, no matter how many plants and rocks it has.
  return (
    <>
      <Instanced geometry={trunkShape} material={bark} matrices={trunks} />
      <Instanced geometry={roundCanopyShape} material={tinted} {...roundTree} />
      <Instanced geometry={pineCanopyShape} material={tinted} {...pineTree} />
      <Instanced geometry={bushShape} material={tinted} {...bush} />
      <Instanced geometry={rockShape} material={tinted} {...rock} />
      <Instanced geometry={tuftShape} material={tinted} {...tuft} />
      <Instanced geometry={stemShape} material={stem} matrices={flower.matrices} />
      <Instanced geometry={bloomShape} material={tinted} {...flower} />
    </>
  );
}
