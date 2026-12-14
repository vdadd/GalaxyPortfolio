import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Color,
  BoxGeometry,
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
import type { DecorKind } from "../utils/scatter";
import { decorFor } from "../data/decor";
import { placeOnSurface } from "../utils/surface";
import { addWind, windShadow, windTime, type Sway } from "../utils/wind";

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
// A tall spruce: a slim trunk and five tiers, twice a pine's height.
const spruceTrunkShape = new CylinderGeometry(0.09, 0.15, 1.3, 6).translate(0, 0.65, 0);
const spruceCanopyShape = combine(
  new ConeGeometry(1.0, 1.3, 7).translate(0, 1.25, 0),
  new ConeGeometry(0.85, 1.2, 7).translate(0, 1.95, 0),
  new ConeGeometry(0.68, 1.1, 7).translate(0, 2.6, 0),
  new ConeGeometry(0.5, 1.0, 7).translate(0, 3.2, 0),
  new ConeGeometry(0.3, 0.9, 7).translate(0, 3.8, 0),
);
// A birch: a tall, thin white trunk with dark marks, and a small
// crown up top.
const birchTrunkShape = new CylinderGeometry(0.06, 0.1, 2.7, 6).translate(0, 1.35, 0);
const birchMarksShape = combine(
  ...[0.35, 0.8, 1.2, 1.65, 2.05, 2.4].map((y, i) =>
    new BoxGeometry(0.1, 0.035, 0.05)
      .translate(0.065, y, 0)
      .rotateY(i * 2.3),
  ),
);
const birchCanopyShape = combine(
  new IcosahedronGeometry(0.55, 1).scale(1, 1.3, 1).translate(0, 2.6, 0),
  blob(0.42, 0.35, 2.3, 0.15),
  blob(0.4, -0.3, 2.4, -0.2),
  blob(0.36, 0.05, 3.1, 0.05),
);
// A poplar: a tall, narrow column of leaves on a short trunk.
const poplarCanopyShape = combine(
  new IcosahedronGeometry(0.6, 1).scale(1, 2.6, 1).translate(0, 2.2, 0),
  new IcosahedronGeometry(0.4, 1).scale(1, 1.6, 1).translate(0.15, 3.3, 0.05),
);
// A big oak: a thick trunk with two boughs, under a broad, tall crown.
const oakTrunkShape = combine(
  new CylinderGeometry(0.22, 0.36, 1.9, 7).translate(0, 0.95, 0),
  new CylinderGeometry(0.08, 0.14, 1.0, 5).translate(0, 0.5, 0).rotateZ(0.8).translate(0.1, 1.4, 0),
  new CylinderGeometry(0.08, 0.14, 1.0, 5).translate(0, 0.5, 0).rotateZ(-0.7).translate(-0.1, 1.5, 0.1),
);
const oakCanopyShape = combine(
  blob(1.1, 0, 2.6, 0),
  blob(0.85, 0.95, 2.3, 0.3),
  blob(0.85, -0.9, 2.35, -0.3),
  blob(0.8, 0.2, 2.4, -0.95),
  blob(0.75, -0.2, 2.4, 0.95),
  blob(0.75, 0.1, 3.3, 0.1),
);
// A canopy tree: a tall trunk with boughs spreading out near the
// top, under a wide, flat crown well over your head. Neighbours'
// crowns meet, roofing over the forest.
const leafPad = (r: number, x: number, y: number, z: number) =>
  new IcosahedronGeometry(r, 1).scale(1, 0.6, 1).translate(x, y, z);
const canopyTrunkShape = combine(
  new CylinderGeometry(0.26, 0.42, 4.9, 8).translate(0, 2.45, 0),
  ...[0, 1.6, 3.2, 4.7].map((turn, i) =>
    new CylinderGeometry(0.06, 0.13, 2.1, 5)
      .translate(0, 1.05, 0)
      .rotateZ(1.0 + 0.12 * i)
      .translate(0, 3.7 + 0.15 * i, 0)
      .rotateY(turn),
  ),
);
const canopyCrownShape = combine(
  leafPad(1.7, 0, 5.4, 0),
  ...[0, 1.05, 2.1, 3.15, 4.2, 5.25].map((turn, i) =>
    leafPad(1.25, 2.0 * Math.cos(turn), 5.0 + 0.2 * (i % 2), 2.0 * Math.sin(turn)),
  ),
  leafPad(1.1, 0.3, 6.2, -0.2),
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
const birchBark = paint("#ece6d8");
const birchMark = paint("#3b3632");

// How each kind of plant sways in the breeze (see utils/wind.ts).
// `height` is the top of its shape; `reach` how far that top leans.
// Tall trees sway slowly and far, grass quickly and a little.
// `glow` is how much sunlight shines through its leaves.
const SWAY = {
  roundTree: { height: 2.4, reach: 0.15, flutter: 0.03, glow: 0.8 },
  pineTree: { height: 2.5, reach: 0.13, flutter: 0.015, glow: 0.5 },
  spruceTree: { height: 4.3, reach: 0.2, flutter: 0.015, speed: 0.8, glow: 0.5 },
  birchTree: { height: 3.5, reach: 0.26, flutter: 0.04, speed: 1.1, glow: 1 },
  poplarTree: { height: 3.9, reach: 0.25, flutter: 0.035, glow: 0.8 },
  oakTree: { height: 4.0, reach: 0.17, flutter: 0.035, speed: 0.8, glow: 0.8 },
  canopyTree: { height: 7.0, reach: 0.3, flutter: 0.04, speed: 0.7, glow: 0.8 },
  bush: { height: 0.75, reach: 0.04, flutter: 0.02, speed: 1.3, glow: 0.5 },
  tuft: { height: 0.38, reach: 0.08, speed: 1.8, glow: 0.4 },
  flower: { height: 0.6, reach: 0.07, speed: 1.6 },
} satisfies Partial<Record<DecorKind, Sway>>;
type Swaying = keyof typeof SWAY;

// Each swaying kind gets its own white material (bent by its own
// wind), plus a matching shape for the sun's shadows.
const leafy = (kind: Swaying) => ({
  material: addWind(paint("#ffffff"), SWAY[kind]),
  shadow: windShadow(SWAY[kind]),
});
const LEAVES = Object.fromEntries(
  (Object.keys(SWAY) as Swaying[]).map((kind) => [kind, leafy(kind)]),
) as Record<Swaying, ReturnType<typeof leafy>>;
// A flower's stem sways with its bloom.
const stem = {
  material: addWind(paint("#3f9a4a"), SWAY.flower),
  shadow: windShadow(SWAY.flower),
};

const palette = (...hexes: string[]) => hexes.map((h) => new Color(h));
const COLORS: Record<DecorKind, Color[]> = {
  roundTree: palette("#2f8f46", "#3a9a4a", "#2c7d40", "#48a84e"),
  pineTree: palette("#1f6f43", "#256f3a", "#2a7a4a"),
  spruceTree: palette("#1b5a3c", "#215e44", "#185034", "#286848"),
  // Now and then one's turned gold.
  birchTree: palette("#9cc94f", "#b0d25a", "#8fbf4a", "#a6cc55", "#e0b83c"),
  poplarTree: palette("#3f8f3f", "#4c9a40", "#367f3a"),
  // And the odd oak's turned orange or red.
  canopyTree: palette("#2d6e34", "#357a3a", "#29652f", "#3d8240"),
  oakTree: palette("#2f7d3a", "#3a8a40", "#2a6e35", "#347a3c", "#d9822b", "#c4572e"),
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
  shadow?: Material; // optional: the shape it casts in the sun's shadows
};

/**
 * Draws every copy of one shape in a single GPU draw call (an InstancedMesh),
 * instead of one draw call per copy. Each copy gets its own matrix (and color).
 */
function Instanced({ geometry, material, matrices, colors, shadow }: InstancedProps) {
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

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, material, matrices.length]}
      customDepthMaterial={shadow}
    />
  );
}

type Batch = { matrices: Matrix4[]; colors: Color[] };
const emptyBatch = (): Batch => ({ matrices: [], colors: [] });

export function Decor({ planet }: { planet: PlanetData }) {
  // Keep the wind's clock running. (Every planet sets it to the same
  // time, so it doesn't matter which one does.)
  useFrame(({ clock }) => {
    windTime.value = clock.elapsedTime;
  });

  // Work out every item's matrix and color once per planet, one batch per kind.
  const batches = useMemo(() => {
    const byKind: Record<DecorKind, Batch> = {
      roundTree: emptyBatch(),
      pineTree: emptyBatch(),
      spruceTree: emptyBatch(),
      birchTree: emptyBatch(),
      poplarTree: emptyBatch(),
      oakTree: emptyBatch(),
      canopyTree: emptyBatch(),
      bush: emptyBatch(),
      rock: emptyBatch(),
      flower: emptyBatch(),
      tuft: emptyBatch(),
    };
    for (const item of decorFor(planet)) {
      const { position, quaternion } = placeOnSurface(item.direction, item.ground);
      // Stand it upright on the surface, then give it its own random turn.
      quaternion.multiply(new Quaternion().setFromAxisAngle(Y_AXIS, item.yaw));
      const size = new Vector3(item.scale, item.scale, item.scale);
      byKind[item.kind].matrices.push(new Matrix4().compose(position, quaternion, size));
      byKind[item.kind].colors.push(pick(COLORS[item.kind], item.variant));
    }
    // Round trees, pines and poplars share one trunk shape, so their
    // trunks go in one batch.
    const trunks = [
      ...byKind.roundTree.matrices,
      ...byKind.pineTree.matrices,
      ...byKind.poplarTree.matrices,
    ];
    return { ...byKind, trunks };
  }, [planet]);

  const {
    roundTree,
    pineTree,
    spruceTree,
    birchTree,
    poplarTree,
    oakTree,
    canopyTree,
    bush,
    rock,
    flower,
    tuft,
    trunks,
  } = batches;
  // 19 draw calls per planet, no matter how many plants and rocks it has.
  return (
    <>
      <Instanced geometry={trunkShape} material={bark} matrices={trunks} />
      <Instanced geometry={roundCanopyShape} {...LEAVES.roundTree} {...roundTree} />
      <Instanced geometry={pineCanopyShape} {...LEAVES.pineTree} {...pineTree} />
      <Instanced geometry={spruceTrunkShape} material={bark} matrices={spruceTree.matrices} />
      <Instanced geometry={spruceCanopyShape} {...LEAVES.spruceTree} {...spruceTree} />
      <Instanced geometry={birchTrunkShape} material={birchBark} matrices={birchTree.matrices} />
      <Instanced geometry={birchMarksShape} material={birchMark} matrices={birchTree.matrices} />
      <Instanced geometry={birchCanopyShape} {...LEAVES.birchTree} {...birchTree} />
      <Instanced geometry={poplarCanopyShape} {...LEAVES.poplarTree} {...poplarTree} />
      <Instanced geometry={oakTrunkShape} material={bark} matrices={oakTree.matrices} />
      <Instanced geometry={oakCanopyShape} {...LEAVES.oakTree} {...oakTree} />
      <Instanced geometry={canopyTrunkShape} material={bark} matrices={canopyTree.matrices} />
      <Instanced geometry={canopyCrownShape} {...LEAVES.canopyTree} {...canopyTree} />
      <Instanced geometry={bushShape} {...LEAVES.bush} {...bush} />
      <Instanced geometry={rockShape} material={tinted} {...rock} />
      <Instanced geometry={tuftShape} {...LEAVES.tuft} {...tuft} />
      <Instanced geometry={stemShape} {...stem} matrices={flower.matrices} />
      <Instanced geometry={bloomShape} {...LEAVES.flower} {...flower} />
    </>
  );
}
