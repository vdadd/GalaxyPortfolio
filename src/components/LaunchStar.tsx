import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  MathUtils,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
} from "three";
import {
  LAUNCH_STAR_DIRECTION,
  STAR_FLOAT as FLOAT,
  type Planet,
} from "../data/planets";
import { LAUNCH_PAD } from "../data/solids";
import { isCloseUp, player, useTravel } from "../store";
import { inReach } from "../utils/interact";
import { standFacingView } from "../utils/placement";
import { STONE } from "./landmarks/materials";
import { Prompt } from "./Prompt";

// The star floats FLOAT units above the pad (planets.ts sets it),
// bobbing up and down by BOB.
const BOB = 0.12;
// It spins like a pinwheel, around its axis: the line through its
// middle that its faces point along. At first the axis is level,
// pointing at you. TILT tips it up (PI / 2 lays the star flat),
// then TURN swings it around the up direction. In spherical terms,
// TILT is the elevation of the axis and TURN its azimuth. SPIN is
// how fast it turns, in radians a second.
const TILT = 0.5;
const TURN = 0.35;
const SPIN = 1.2;
// Walk up and it starts to wobble like a top: its axis leans out
// up to WOBBLE radians, and the lean circles round WOBBLE_SPEED
// radians a second. It stirs from WAKE units away, and wobbles
// fully once you are in RANGE.
const WOBBLE = 0.3;
const WOBBLE_SPEED = 3;
const WAKE = 9;
// Within this many units of the pad's middle, you can use the star.
// You arrive 2.6 away, so the prompt greets you.
const RANGE = 3.2;
// The pad's stone reaches this far down into the ground, past the
// lowest point of any slope it stands on.
const SINK = 1;
const BEAM_HEIGHT = 7;
// What the prompt offers. Made once, so it's the same every render.
const TRAVEL = [{ key: "E", label: "Travel" }];

// The sparkles that circle the star: how far out, how far above or
// below its middle, how fast (radians a second; below 0 goes the
// other way round) and where each one starts.
const SPARKLES = [
  { out: 1.5, height: 0.6, speed: 1.1, start: 0 },
  { out: 1.8, height: -0.4, speed: -0.8, start: 1.3 },
  { out: 1.35, height: 0.1, speed: 1.6, start: 2.6 },
  { out: 1.9, height: 0.9, speed: -1.2, start: 3.9 },
  { out: 1.6, height: -0.8, speed: 0.9, start: 5.2 },
  { out: 2.1, height: 0.3, speed: -1.4, start: 0.7 },
];

/**
 * A five-point star cut like a gem. Ten corners run around its
 * edge, the long points and the notches between them, on two rims
 * a little apart: the band between the rims is the gem's edge.
 * Each rim slopes in to a peak in the middle of its face. Flat
 * shading makes every triangle a facet that catches the light.
 */
function makeCrystal(outer = 1, inner = 0.48, peak = 0.42) {
  const rim = (z: number) =>
    Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 === 0 ? outer : inner;
      const angle = Math.PI / 2 + (i * Math.PI) / 5; // first: up
      return [Math.cos(angle) * r, Math.sin(angle) * r, z];
    });
  const front = rim(0.05);
  const back = rim(-0.05);
  const corners: number[] = [];
  for (let i = 0; i < 10; i++) {
    const j = (i + 1) % 10;
    // A facet on each face, from the rim in to the peak. Corners go
    // counterclockwise as seen from outside, so it faces out.
    corners.push(0, 0, peak, ...front[i], ...front[j]);
    corners.push(0, 0, -peak, ...back[j], ...back[i]);
    // The edge band between the rims, as two triangles.
    corners.push(...front[j], ...front[i], ...back[i]);
    corners.push(...front[j], ...back[i], ...back[j]);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(corners, 3),
  );
  // No corner is shared between triangles, so each facet gets one
  // flat normal.
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A column of light, open at both ends, that fades out as it rises.
 * Each corner gets a color with an opacity (red, green, blue,
 * alpha): solid at the bottom, see-through at the top.
 */
function makeBeam() {
  const geometry = new CylinderGeometry(
    0.85, // top radius: it spreads a little as it rises
    0.6, // bottom radius
    BEAM_HEIGHT,
    20,
    8,
    true, // open ended: no caps
  );
  geometry.translate(0, BEAM_HEIGHT / 2, 0); // bottom at y = 0
  const points = geometry.getAttribute("position");
  const colors: number[] = [];
  for (let i = 0; i < points.count; i++) {
    const up = points.getY(i) / BEAM_HEIGHT; // 0 bottom, 1 top
    colors.push(1, 0.93, 0.7, (1 - up) ** 2);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 4));
  return geometry;
}

/** A soft round glow: warm white in the middle, clear at the edge. */
function makeGlow() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, "rgba(255, 240, 190, 0.9)");
    fade.addColorStop(1, "rgba(255, 240, 190, 0)");
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 64, 64);
  }
  return new CanvasTexture(canvas);
}

// Built once and shared by every Launch Star.
const CRYSTAL = makeCrystal();
const BEAM = makeBeam();
const GLOW = makeGlow();

/**
 * The Launch Star: a glowing crystal star over a stone pad, in a
 * beam of light. Walk up to the one on your planet and press E to
 * choose where to go next.
 */
export function LaunchStar({ planet }: { planet: Planet }) {
  const isHere = useTravel((s) => s.currentPlanetId === planet.id);
  const openMenu = useTravel((s) => s.openMenu);
  // Is the "E Travel" prompt up? Changes only when you come and go.
  const [prompting, setPrompting] = useState(false);
  const star = useRef<Group>(null);
  const tilt = useRef<Group>(null);
  const crystal = useRef<Mesh>(null);
  const gem = useRef<MeshStandardMaterial>(null);
  const beam = useRef<MeshBasicMaterial>(null);
  const sparkles = useRef<Mesh[]>([]);
  // 0 to 1: eases up while you're in range, down when you leave.
  const near = useRef(0);
  // 0 to 1: how stirred up the star is. Grows as you walk up.
  const stir = useRef(0);

  // On the highest ground under the pad, like a landmark.
  const spot = useMemo(
    () =>
      standFacingView(planet, LAUNCH_STAR_DIRECTION, LAUNCH_PAD.radius),
    [planet],
  );
  // The pad's middle in world space, where you are measured.
  const middle = useMemo(
    () => new Vector3(...planet.position).add(spot.position),
    [planet, spot],
  );
  const { radius, top } = LAUNCH_PAD;

  useFrame(({ clock }, delta) => {
    // Can you use it? Only on your planet, close by, while the
    // camera is behind you and nothing else is going on: no menu
    // open, and nobody being talked to.
    const distance = player.position.distanceTo(middle);
    const close = distance < RANGE;
    const { menuOpen, talkingTo } = useTravel.getState();
    const free =
      isHere && close && isCloseUp() && !menuOpen && !talkingTo;
    // If someone is standing nearer, they get the prompt and the E.
    const reach = free ? inReach("star", distance) : null;
    const ready = reach?.chosen ?? false;
    if (ready !== prompting) setPrompting(ready);
    if (reach?.used) openMenu();

    const t = clock.elapsedTime;
    const ease = 1 - Math.exp(-6 * delta);
    near.current += (Number(ready) - near.current) * ease;
    // 1 in RANGE, 0 from WAKE on, rising smoothly in between.
    const stirTo = 1 - MathUtils.smoothstep(distance, RANGE, WAKE);
    stir.current += (stirTo - stir.current) * ease;
    // In range, the star beats like a heart: bigger and brighter.
    const pulse = near.current * (0.5 + 0.5 * Math.sin(t * 5));
    if (star.current) {
      star.current.position.y = top + FLOAT + Math.sin(t * 1.5) * BOB;
      star.current.scale.setScalar(1 + 0.12 * pulse);
    }
    if (tilt.current) {
      // The wobble: the axis leans out, and the lean circles round,
      // like a top about to tip over.
      const lean = WOBBLE * stir.current;
      const round = t * WOBBLE_SPEED;
      tilt.current.rotation.x = -TILT + Math.sin(round) * lean;
      tilt.current.rotation.y = TURN + Math.cos(round) * lean;
    }
    // The z axis of the crystal is its axis, so turning around z
    // spins it by its points, whichever way the axis is tipped.
    if (crystal.current) crystal.current.rotation.z += SPIN * delta;
    if (gem.current) gem.current.emissiveIntensity = 0.45 + 0.8 * pulse;
    if (beam.current) beam.current.opacity = 0.3 + 0.25 * near.current;
    sparkles.current.forEach((sparkle, i) => {
      const { out, height, speed, start } = SPARKLES[i];
      const angle = start + t * speed;
      sparkle.position.set(
        Math.cos(angle) * out,
        top + FLOAT + height + Math.sin(angle * 2) * 0.25,
        Math.sin(angle) * out,
      );
      // Twinkle: each grows and shrinks on its own beat.
      const twinkle = Math.abs(Math.sin(t * 3 + start));
      sparkle.scale.setScalar(0.6 + 0.6 * twinkle);
    });
  });

  return (
    <group position={spot.position} quaternion={spot.quaternion}>
      {/* The pad: a round stone block from deep in the ground up to
          its top, so no slope leaves a gap under it. */}
      <mesh material={STONE} position-y={(top - SINK) / 2}>
        <cylinderGeometry args={[radius, radius, top + SINK, 14]} />
      </mesh>
      {/* A glowing ring set into the pad's top, lying flat. */}
      <mesh position-y={top + 0.01} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[radius * 0.62, radius * 0.8, 28]} />
        <meshBasicMaterial color="#ffe39a" />
      </mesh>
      {/* depthWrite off: see-through things shouldn't hide what's
          behind them. */}
      <mesh geometry={BEAM} position-y={top}>
        <meshBasicMaterial
          ref={beam}
          vertexColors
          transparent
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>

      <group ref={star}>
        {/* The tip (plus the wobble), and the crystal spins inside
            it. The order "YXZ" tips the axis up first (x), then
            swings it around (y). */}
        <group ref={tilt} rotation={[-TILT, TURN, 0, "YXZ"]}>
          <mesh ref={crystal} geometry={CRYSTAL}>
            <meshStandardMaterial
              ref={gem}
              color="#fff3cc"
              emissive="#ffc04a"
              flatShading
              roughness={0.25}
            />
          </mesh>
        </group>
        <sprite scale={3.6}>
          <spriteMaterial map={GLOW} depthWrite={false} />
        </sprite>
      </group>
      {SPARKLES.map((_, i) => (
        <mesh
          key={i}
          ref={(mesh) => {
            if (mesh) sparkles.current[i] = mesh;
          }}
        >
          <octahedronGeometry args={[0.09, 0]} />
          <meshBasicMaterial color="#fffbe8" />
        </mesh>
      ))}

      <Prompt
        actions={TRAVEL}
        shown={prompting}
        position={[0, top + FLOAT, 0]}
      />
    </group>
  );
}
