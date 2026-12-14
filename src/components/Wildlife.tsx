import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Points,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";
import { decorFor } from "../data/decor";
import { pathsFor } from "../data/paths";
import type { Planet } from "../data/planets";
import { sky } from "../utils/dayNight";
import { forestDepth } from "../utils/forest";
import { makeRandom } from "../utils/noise";
import { placeOnSurface } from "../utils/surface";
import { aroundPond, pondsFor, seedFrom, terrainHeight } from "../utils/terrain";
import { windTime } from "../utils/wind";

/*
 * Little living things on each planet: leaves drifting down from the
 * big trees, butterflies over the flower meadows, and soft glowing
 * motes in the deepest woods.
 *
 * Each is one draw call per planet. Nothing moves on the main
 * processor: every copy is placed once, and the graphics card works
 * out where it is each moment from the clock (windTime) and a few
 * random numbers of its own.
 *
 * At night (see dayNight.ts) the butterflies go to sleep, and the
 * motes become fireflies: brighter, more of them, yellow-green and
 * blinking, with more of them out over the meadows too.
 */

const Y_AXIS = new Vector3(0, 1, 0);

// Bits of shader code the leaves and butterflies share.
const SHARED_GLSL = /* glsl */ `
uniform float windTime;
// A "random" number from 0 to 1 for each n: same n, same number.
float wildHash(float n) { return fract(sin(n) * 43758.5453); }
// Turn p by angle a round the (unit length) axis.
vec3 wildTurn(vec3 p, vec3 axis, float a) {
  return p * cos(a) + cross(axis, p) * sin(a) + axis * dot(axis, p) * (1.0 - cos(a));
}
`;

/* ---------- Falling leaves ---------- */

// A leaf: a diamond, folded a little along its middle so its two
// halves catch the light differently. Its point faces +z.
function makeLeafShape() {
  const tip = [0, 0, 0.13];
  const stalk = [0, 0, -0.11];
  const left = [-0.07, 0.025, 0];
  const right = [0.07, 0.025, 0];
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array([...tip, ...right, ...stalk, ...tip, ...stalk, ...left]), 3),
  );
  return geometry;
}
const LEAF_SHAPE = makeLeafShape();

// Each leaf lets go of a crown, then falls to the ground, swinging
// from side to side like a pendulum and turning as it goes. Then it
// shrinks away, and lets go again from a new spot in the crown.
const LEAF_VERTEX = /* glsl */ `
#include <begin_vertex>
{
  float fallTime = aLeaf.z / 0.4 + 1.0; // seconds to reach the ground
  float clock = windTime / fallTime + aLeaf.x;
  float life = fract(clock); // 0 letting go, 1 on the ground
  float fallNo = floor(clock); // which fall this is
  float r1 = wildHash(aLeaf.y * 91.7 + fallNo * 13.13);
  float r2 = wildHash(aLeaf.y * 47.3 + fallNo * 7.77 + 1.0);
  float r3 = wildHash(aLeaf.y * 23.9 + fallNo * 3.31 + 2.0);
  float sec = life * fallTime;
  float swing = sin(sec * 2.0 + r3 * 6.2832);

  // Turn slowly as it falls, and rock with each swing.
  vec3 leaf = wildTurn(position, vec3(0.0, 1.0, 0.0), sec * 1.2 + r1 * 6.2832);
  leaf = wildTurn(leaf, vec3(1.0, 0.0, 0.0), swing * 0.7);
  // Grow in as it lets go; shrink away as it reaches the ground.
  leaf *= smoothstep(0.0, 0.05, life) * (1.0 - smoothstep(0.85, 1.0, life));

  // Where in the crown it let go: anywhere under it.
  float angle = r1 * 6.2832;
  float reach = aLeaf.w * sqrt(r2);
  vec3 start = vec3(cos(angle) * reach, aLeaf.z, sin(angle) * reach);
  // Down, side to side, and drifting a little with the breeze.
  vec3 drift = vec3(swing * 0.4, -aLeaf.z * life, sin(sec * 1.1 + r2 * 6.2832) * 0.2 + sec * 0.06);
  transformed = start + drift + leaf;
}
`;

const leafMaterial = new MeshStandardMaterial({
  flatShading: true,
  roughness: 0.8,
  side: DoubleSide,
});
leafMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.windTime = windTime;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\nattribute vec4 aLeaf;\n${SHARED_GLSL}`)
    .replace("#include <begin_vertex>", LEAF_VERTEX);
};
leafMaterial.customProgramCacheKey = () => "wildlife-leaf";

// Mostly fresh greens, with some gold and orange ones among them.
const LEAF_COLORS = ["#7fb845", "#9cc94f", "#5fa040", "#e0b83c", "#d9822b", "#b8c94a"].map(
  (h) => new Color(h),
);

// The trees leaves fall from: where under the crown they let go
// (in the tree's own size), and how far out from the trunk.
const LEAF_TREES = {
  canopyTree: { from: 4.3, spread: 2.6, leaves: 4 },
  oakTree: { from: 1.8, spread: 1.5, leaves: 2 },
} as const;
const MOST_LEAVES = 220;

/* ---------- Butterflies ---------- */

// A butterfly: a thin dark body along z, and two wings each side, a
// big one in front and a smaller one behind. Its head faces +z.
function makeButterflyShape() {
  const right = [
    // Forewing.
    [0, 0, 0.03], [0.17, 0, 0.1], [0.15, 0, -0.02],
    // Hindwing.
    [0, 0, -0.01], [0.12, 0, -0.04], [0.06, 0, -0.13],
  ];
  const left = right.map(([x, y, z]) => [-x, y, z]);
  const body = [
    [0, 0.012, 0.07], [0.012, 0, -0.1], [-0.012, 0, -0.1],
  ];
  const corners = [...right, ...left, ...body];
  const position = new Float32Array(corners.flat());
  // The body is dark; the wings shade a little darker to their tips.
  const color = new Float32Array(
    corners.flatMap(([x], i) => {
      if (i >= 12) return [0.15, 0.12, 0.1];
      const shade = 1 - 1.6 * Math.abs(x);
      return [shade, shade, shade];
    }),
  );
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute("color", new BufferAttribute(color, 3));
  return geometry;
}
const BUTTERFLY_SHAPE = makeButterflyShape();

// Each butterfly loops lazily round its patch of flowers, bobbing
// up and down, flapping, and always facing the way it's going.
const BUTTERFLY_VERTEX = /* glsl */ `
#include <begin_vertex>
{
  float t = windTime * 0.45 + aFly.x * 60.0;
  vec3 here = flyPath(t);
  vec3 ahead = flyPath(t + 0.05);
  vec2 heading = normalize((ahead - here).xz + vec2(1e-5));

  // Wings up and down, from nearly flat to nearly touching.
  float flap = 0.5 + 0.5 * sin(windTime * 18.0 + aFly.x * 40.0);
  float lift = 0.15 + 1.15 * flap;
  vec3 p = position;
  p.y += abs(p.x) * sin(lift);
  p.x *= cos(lift);

  // Face the way it's flying.
  float yaw = atan(heading.x, heading.y);
  p = vec3(p.x * cos(yaw) + p.z * sin(yaw), p.y, -p.x * sin(yaw) + p.z * cos(yaw));
  // Each beat lifts it a hair. At night it shrinks away to sleep.
  transformed = here + p * flyAwake + vec3(0.0, (flap - 0.5) * 0.05, 0.0);
}
`;
const FLY_PATH = /* glsl */ `
uniform float flyAwake; // 1 by day, 0 asleep at night
attribute vec4 aFly; // when, its own random number, how far it roams, how high
vec3 flyPath(float t) {
  float r = aFly.y * 6.2832;
  return vec3(
    aFly.z * sin(0.7 * t + r) + 0.3 * sin(2.3 * t),
    aFly.w + 0.25 * sin(1.3 * t + r) + 0.1 * sin(3.7 * t),
    aFly.z * sin(0.53 * t + r * 2.0) + 0.3 * cos(1.9 * t)
  );
}
`;

const butterflyMaterial = new MeshStandardMaterial({
  flatShading: true,
  roughness: 0.7,
  side: DoubleSide,
  vertexColors: true,
});
// 1 while the butterflies are out, shrinking to 0 as night falls.
const flyAwake = { value: 1 };
butterflyMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.windTime = windTime;
  shader.uniforms.flyAwake = flyAwake;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${SHARED_GLSL}\n${FLY_PATH}`)
    .replace("#include <begin_vertex>", BUTTERFLY_VERTEX);
};
butterflyMaterial.customProgramCacheKey = () => "wildlife-butterfly";

const BUTTERFLY_COLORS = ["#ffd34d", "#ffffff", "#ff9f43", "#8fd3ff", "#ff8fc8", "#c79bff"].map(
  (h) => new Color(h),
);
// Butterflies keep at least this far apart, so they spread over the
// meadows instead of crowding one.
const BUTTERFLY_ROOM = 4;
const MOST_BUTTERFLIES = 14;
// Bigger than life, so you can spot them from a little way off.
const BUTTERFLY_SIZE = 1.4;

/* ---------- Glowing motes and fireflies ---------- */

// Soft, warm specks of light, each drifting slowly round its spot
// and gently brightening and fading. Drawn brighter than white, so
// the bloom gives each a soft halo. At night they turn into
// fireflies: yellow-green, brighter, blinking on and off.
const DAY_GLOW = new Color(1.5, 1.35, 0.6);
const NIGHT_GLOW = new Color(2.0, 2.6, 0.55);
const moteMaterial = new ShaderMaterial({
  uniforms: {
    windTime,
    halfHeight: { value: 400 }, // half the screen's height, in pixels
    glowColor: { value: DAY_GLOW.clone() },
    // 0 by day, 1 at night.
    night: { value: 0 },
    // Motes whose own `wake` number is below this are out. By day
    // only some are; at night all of them, the meadow ones too.
    awake: { value: 0.45 },
  },
  vertexShader: /* glsl */ `
    attribute vec4 aMote; // when, how quick, how big, how fast it blinks
    attribute float aWake; // which comes out first: 0 soonest
    uniform float windTime;
    uniform float halfHeight;
    uniform float night;
    uniform float awake;
    varying float vGlow;
    void main() {
      float t = windTime * aMote.y + aMote.x * 50.0;
      vec3 p = position + vec3(
        0.4 * sin(0.7 * t) + 0.1 * sin(1.9 * t),
        0.3 * sin(0.5 * t + 1.0),
        0.4 * cos(0.6 * t)
      );
      vec4 view = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * view;
      float blink = 0.5 + 0.5 * sin(windTime * aMote.w + aMote.x * 6.2832);
      // By day a gentle breathing; at night a firefly's flash: dark
      // most of the time, then a quick bright glow.
      float breathe = 0.2 + 0.8 * blink * blink;
      float flash = 0.15 + 0.85 * smoothstep(0.45, 0.95, blink);
      vGlow = mix(breathe, flash, night);
      // Out or not: fades in and out as \`awake\` passes its number.
      float shown = 1.0 - smoothstep(awake - 0.1, awake, aWake);
      vGlow *= shown;
      // Its size in the world, turned into pixels at this distance
      // (fireflies a little bigger, so they read from farther off).
      float size = aMote.z * (1.0 + 0.3 * night);
      gl_PointSize = size * projectionMatrix[1][1] * halfHeight / -view.z * (0.7 + 0.3 * vGlow) * shown;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 glowColor;
    varying float vGlow;
    void main() {
      // A bright middle with a soft halo, fading to nothing at the edge.
      vec2 c = gl_PointCoord * 2.0 - 1.0;
      float d = dot(c, c);
      if (d > 1.0) discard;
      float halo = (1.0 - d) * (1.0 - d);
      float glow = (exp(-d * 10.0) + 0.3 * halo) * vGlow;
      gl_FragColor = vec4(glowColor * glow, glow);
      #include <colorspace_fragment>
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  toneMapped: false,
});
const MOST_MOTES = 50;
// Fireflies over the open meadows, out only at night: at most this
// many on a planet.
const MOST_MEADOW_FLIES = 40;

/* ---------- Laying them out ---------- */

/**
 * Where each kind goes on one planet, worked out once. Leaves fall
 * from the big trees, butterflies fly over flowers, and motes float
 * where the woods are deepest, kept off paths and out of ponds.
 */
function layOut(planet: Planet) {
  const { radius } = planet;
  const seed = seedFrom(planet.id);
  const random = makeRandom(seed + 4242);
  const items = decorFor(planet);
  const ponds = pondsFor(radius, seed);
  const paths = pathsFor(planet);

  // Is this spot on dry ground, off the paths?
  const open = (dir: Vector3) => {
    const wet = ponds.some((pond) => {
      const { out, shore } = aroundPond(pond, dir, radius);
      return out < shore + 0.5;
    });
    if (wet) return false;
    return !paths.some((path) => {
      const near = Math.cos((path.width / 2 + 0.5) / radius);
      return path.points.some((p) => p.dot(dir) > near);
    });
  };
  // Stand a frame at a spot: its origin on the ground, +y out from
  // the planet's middle, turned a random way round.
  const frame = (dir: Vector3, ground: number, size = 1) => {
    const { position, quaternion } = placeOnSurface([dir.x, dir.y, dir.z], ground);
    quaternion.multiply(new Quaternion().setFromAxisAngle(Y_AXIS, random() * Math.PI * 2));
    return new Matrix4().compose(position, quaternion, new Vector3(size, size, size));
  };

  // Falling leaves: a few under each big tree. If that's more than
  // MOST_LEAVES in all, each tree gets its share, by chance.
  const big = items.filter((item) => item.kind === "canopyTree" || item.kind === "oakTree");
  const asked = big.reduce((sum, item) => sum + LEAF_TREES[item.kind as keyof typeof LEAF_TREES].leaves, 0);
  const share = Math.min(1, MOST_LEAVES / Math.max(asked, 1));
  const leaves: { matrix: Matrix4; data: number[]; color: Color }[] = [];
  for (const item of big) {
    const tree = LEAF_TREES[item.kind as keyof typeof LEAF_TREES];
    const dir = new Vector3(...item.direction);
    for (let i = 0; i < tree.leaves; i++) {
      if (random() >= share || leaves.length >= MOST_LEAVES) continue;
      leaves.push({
        matrix: frame(dir, item.ground, item.scale),
        data: [random(), random() * 100, tree.from, tree.spread],
        color: LEAF_COLORS[Math.floor(random() * LEAF_COLORS.length)],
      });
    }
  }

  // Butterflies: over flowers picked at random, spread apart.
  const flowers = items.filter((item) => item.kind === "flower");
  const flyers: { matrix: Matrix4; data: number[]; color: Color }[] = [];
  const taken: Vector3[] = [];
  const wanted = Math.min(MOST_BUTTERFLIES, Math.floor(flowers.length / 25));
  for (let tries = 0; tries < 300 && flyers.length < wanted; tries++) {
    const flower = flowers[Math.floor(random() * flowers.length)];
    const dir = new Vector3(...flower.direction);
    if (taken.some((t) => t.angleTo(dir) * radius < BUTTERFLY_ROOM)) continue;
    taken.push(dir);
    flyers.push({
      matrix: frame(dir, flower.ground, BUTTERFLY_SIZE),
      // How far it roams and how high it flies, in units.
      data: [
        random(),
        random(),
        (0.8 + random() * 1.2) / BUTTERFLY_SIZE,
        (0.6 + random() * 0.6) / BUTTERFLY_SIZE,
      ],
      color: BUTTERFLY_COLORS[Math.floor(random() * BUTTERFLY_COLORS.length)],
    });
  }

  // Motes: try spots all over, keep ones deep in the woods, most of
  // all near the big canopy trees of the old-growth woods.
  const canopies = items
    .filter((item) => item.kind === "canopyTree")
    .map((item) => new Vector3(...item.direction));
  // Each gets a `wake` number: forest motes 0 to 1 (by day only the
  // lowest show), meadow fireflies just over 1 (night only).
  const motes: { at: Vector3; data: number[]; wake: number }[] = [];
  const tries = Math.round(radius * radius * 3);
  for (let i = 0; i < tries && motes.length < MOST_MOTES; i++) {
    const y = random() * 2 - 1;
    const turn = random() * Math.PI * 2;
    const ring = Math.sqrt(1 - y * y);
    const dir = new Vector3(ring * Math.cos(turn), y, ring * Math.sin(turn));
    const depth = forestDepth(dir, radius, seed);
    const roll = random();
    if (depth < 0.8) continue;
    const old = canopies.some((c) => c.angleTo(dir) * radius < 4);
    const chance = Math.min((depth - 0.8) / 0.2, 1) * (old ? 1 : 0.25);
    if (roll >= chance || !open(dir)) continue;
    const ground = radius + terrainHeight(dir, radius, seed);
    motes.push({
      at: dir.multiplyScalar(ground + 0.5 + random() * 2),
      data: [random(), 0.4 + random() * 0.5, 0.18 + random() * 0.12, 0.8 + random() * 1.4],
      wake: random(),
    });
  }

  // Meadow fireflies: low over open grass, out of the woods.
  let meadow = 0;
  for (let i = 0; i < tries && meadow < MOST_MEADOW_FLIES; i++) {
    const y = random() * 2 - 1;
    const turn = random() * Math.PI * 2;
    const ring = Math.sqrt(1 - y * y);
    const dir = new Vector3(ring * Math.cos(turn), y, ring * Math.sin(turn));
    // Spread thin: about one try in seven.
    if (random() > 0.15 || forestDepth(dir, radius, seed) > 0.3 || !open(dir)) continue;
    const ground = radius + terrainHeight(dir, radius, seed);
    motes.push({
      at: dir.multiplyScalar(ground + 0.4 + random() * 1.1),
      data: [random(), 0.3 + random() * 0.4, 0.13 + random() * 0.08, 0.9 + random() * 1.6],
      wake: 1.02 + random() * 0.12,
    });
    meadow++;
  }

  return { leaves, flyers, motes };
}

/**
 * The time of day: butterflies shrink away to sleep as night falls
 * (and aren't drawn at all once gone), and the motes turn into
 * fireflies.
 */
function followTimeOfDay(butterflies: InstancedMesh) {
  const night = sky.night;
  const u = moteMaterial.uniforms;
  u.night.value = night;
  u.awake.value = 0.45 + 0.85 * night;
  u.glowColor.value.copy(DAY_GLOW).lerp(NIGHT_GLOW, night);
  flyAwake.value = 1 - smoothstep(0.15, 0.6, night);
  butterflies.visible = flyAwake.value > 0;
}

/** Smooth 0 to 1 as x goes from a to b. */
function smoothstep(a: number, b: number, x: number) {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}

/** One InstancedMesh, its copies placed, each with its own numbers. */
function makeFlock(
  shape: BufferGeometry,
  material: MeshStandardMaterial,
  name: string,
  copies: { matrix: Matrix4; data: number[]; color: Color }[],
) {
  const geometry = shape.clone();
  geometry.setAttribute(
    name,
    new InstancedBufferAttribute(new Float32Array(copies.flatMap((c) => c.data)), 4),
  );
  const mesh = new InstancedMesh(geometry, material, copies.length);
  copies.forEach((c, i) => {
    mesh.setMatrixAt(i, c.matrix);
    mesh.setColorAt(i, c.color);
  });
  // They fly far from where they're placed, so never skip drawing
  // them for being "off screen"; and they cast no shadows.
  mesh.frustumCulled = false;
  mesh.userData.noShadow = true;
  return mesh;
}

/** Little living things in a planet's woods and meadows. */
export function Wildlife({ planet }: { planet: Planet }) {
  const { leaves, butterflies, motes } = useMemo(() => {
    const layout = layOut(planet);
    const moteShape = new BufferGeometry();
    moteShape.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(layout.motes.flatMap((m) => m.at.toArray())), 3),
    );
    moteShape.setAttribute(
      "aMote",
      new BufferAttribute(new Float32Array(layout.motes.flatMap((m) => m.data)), 4),
    );
    moteShape.setAttribute(
      "aWake",
      new BufferAttribute(new Float32Array(layout.motes.map((m) => m.wake)), 1),
    );
    const points = new Points(moteShape, moteMaterial);
    points.userData.noShadow = true;
    points.frustumCulled = false;
    return {
      leaves: makeFlock(LEAF_SHAPE, leafMaterial, "aLeaf", layout.leaves),
      butterflies: makeFlock(BUTTERFLY_SHAPE, butterflyMaterial, "aFly", layout.flyers),
      motes: points,
    };
  }, [planet]);

  // Free their GPU memory if this planet is ever removed.
  useEffect(
    () => () => {
      leaves.geometry.dispose();
      butterflies.geometry.dispose();
      motes.geometry.dispose();
    },
    [leaves, butterflies, motes],
  );

  useFrame(({ clock, size, gl }) => {
    windTime.value = clock.elapsedTime;
    moteMaterial.uniforms.halfHeight.value = (size.height * gl.getPixelRatio()) / 2;
    followTimeOfDay(butterflies);
  });

  return (
    <>
      {leaves.count > 0 && <primitive object={leaves} />}
      {butterflies.count > 0 && <primitive object={butterflies} />}
      {motes.geometry.getAttribute("position").count > 0 && <primitive object={motes} />}
    </>
  );
}
