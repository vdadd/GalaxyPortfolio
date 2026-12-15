import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  MathUtils,
  Quaternion,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
  type Sprite,
} from "three";
import {
  PLANETS,
  STAR_FLOAT as FLOAT,
  starsOn,
  type Planet,
} from "../data/planets";
import { LAUNCH_PAD } from "../data/solids";
import { isCloseUp, player, useTravel, type Launch } from "../store";
import { inReach } from "../utils/interact";
import { DRAW, RISE, WIND_UP, windUp } from "../utils/launch";
import { standFacingView } from "../utils/placement";
import { STONE } from "./landmarks/materials";
import { Prompt } from "./Prompt";
import { blip } from "../utils/sfx";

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
// The star is SIZE times as big as its crystal is made: big enough
// to hold you in its middle when it launches you.
const SIZE = 1.4;
// What the prompt offers. Made once, so it's the same every render.
const TRAVEL = [{ key: "E", label: "Travel" }];

// The sparkles that circle the star: how far out, how far above or
// below its middle, how fast (radians a second; below 0 goes the
// other way round) and where each one starts.
// Launching you, it turns to face the way it sends you, then winds
// up: it spins faster and faster, up to FAST radians a second, so
// fast it blurs into a disk, and draws back (see launch.ts). Then
// it lets go and springs forward, swinging past where it rests and
// back, SPRING radians a second, slowing by DAMP. It keeps facing
// that way for HOLD seconds, then turns back over SETTLE seconds.
const FAST = 30;
const SPRING = 14;
const DAMP = 4.5;
const HOLD = 0.9;
const SETTLE = 1.2;
// As it lets go, BURSTS rings of light rush out across its face,
// BURST_GAP seconds apart. Each takes BURST seconds to grow to
// BURST_SIZE times the star, fading as it goes. A streak of light
// STREAK units long shoots out the way you go.
const BURSTS = 3;
const BURST_GAP = 0.1;
const BURST = 0.7;
const BURST_SIZE = 6;
const STREAK = 24;
const Z_AXIS = new Vector3(0, 0, 1);
const Y_AXIS = new Vector3(0, 1, 0);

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

// Reused every frame.
const euler = new Euler();
const resting = new Quaternion();

type LaunchStarProps = {
  planet: Planet;
  index: number; // which of the planet's stars (see starsOn)
};

/**
 * A Launch Star: a glowing crystal star over a stone pad, in a
 * beam of light. Walk up to one on your planet and press E to
 * choose where to go next, or to fly where it goes.
 */
export function LaunchStar({ planet, index }: LaunchStarProps) {
  const isHere = useTravel((s) => s.currentPlanetId === planet.id);
  const { direction, to } = starsOn(planet.id)[index];
  // What its prompt offers: a flight to its planet, or the menu.
  const actions = useMemo(() => {
    const where = PLANETS.find((p) => p.id === to);
    if (!where) return TRAVEL;
    return [{ key: "E", label: `Fly to ${where.name}` }];
  }, [to]);
  // Is the "E Travel" prompt up? Changes only when you come and go.
  const [prompting, setPrompting] = useState(false);
  const star = useRef<Group>(null);
  const tilt = useRef<Group>(null);
  const crystal = useRef<Mesh>(null);
  const gem = useRef<MeshStandardMaterial>(null);
  const beam = useRef<MeshBasicMaterial>(null);
  const sparkles = useRef<Mesh[]>([]);
  const glow = useRef<Sprite>(null);
  const blur = useRef<MeshBasicMaterial>(null);
  const bursts = useRef<Mesh[]>([]);
  const streak = useRef<Group>(null);
  const streakLight = useRef<MeshBasicMaterial>(null);
  // How far round each sparkle has gone.
  const around = useRef(SPARKLES.map((s) => s.start));
  // 0 to 1: eases up while you're in range, down when you leave.
  const near = useRef(0);
  // 0 to 1: how stirred up the star is. Grows as you walk up.
  const stir = useRef(0);
  // The launch this star is showing, seconds since it began, and
  // the way it sends you, in the pad's own space.
  const shown = useRef<Launch | null>(null);
  const since = useRef(Infinity);
  const aim = useRef(new Vector3(0, 1, 0));
  const aimed = useRef(new Quaternion());

  // On the highest ground under the pad, like a landmark.
  const spot = useMemo(
    () =>
      standFacingView(planet, direction, LAUNCH_PAD.radius),
    [planet, direction],
  );
  // The pad's middle in world space, where you are measured.
  const middle = useMemo(
    () => new Vector3(...planet.position).add(spot.position),
    [planet, spot],
  );
  // Turns world directions into the pad's own space.
  const unturn = useMemo(
    () => spot.quaternion.clone().invert(),
    [spot],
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
    const reach = free ? inReach(`star${index}`, distance) : null;
    const ready = reach?.chosen ?? false;
    if (ready !== prompting) setPrompting(ready);
    if (reach?.used) {
      // Remember which star you used: you leave from it.
      const travel = useTravel.getState();
      travel.pickStar(index);
      if (to) travel.travelTo(to);
      else {
        blip(true);
        travel.openMenu();
      }
    }

    const t = clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    const ease = 1 - Math.exp(-6 * delta);
    near.current += (Number(ready) - near.current) * ease;
    // 1 in RANGE, 0 from WAKE on, rising smoothly in between.
    const stirTo = 1 - MathUtils.smoothstep(distance, RANGE, WAKE);
    stir.current += (stirTo - stir.current) * ease;
    // In range, the star beats like a heart: bigger and brighter.
    const pulse = near.current * (0.5 + 0.5 * Math.sin(t * 5));

    // Just launched from here? Start the show, facing your way.
    const launch = player.launch;
    if (launch !== shown.current) {
      shown.current = launch;
      if (launch?.from === planet.id && launch.star === index) {
        since.current = 0;
        aim.current.copy(launch.aim).applyQuaternion(unturn);
        aimed.current.setFromUnitVectors(Z_AXIS, aim.current);
      }
    }
    since.current += dt;
    // A minute on, it's long over (and the math below stays finite).
    const s = Math.min(since.current, 60);
    const wound = windUp(s); // 0 to 1, until it lets go
    const after = s - RISE - WIND_UP; // since it let go: < 0 before
    const gone = after >= 0;
    // How far it's turned to face your way: in as you rise into it,
    // and back once it has sent you off.
    const facing = gone
      ? 1 - MathUtils.smoothstep(after, HOLD, HOLD + SETTLE)
      : MathUtils.smoothstep(s, 0, RISE);
    // -1 drawn all the way back, 0 at rest. Let go, it springs past
    // 0 and back, less each time.
    const spring = gone
      ? -Math.exp(-DAMP * after) * Math.cos(SPRING * after)
      : -MathUtils.smoothstep(wound, 0, 1);
    // 0 to 1: how much faster than usual it's spinning.
    const whirl = gone ? Math.exp(-2.5 * after) : wound * wound;
    // A flash as it lets go, fading fast.
    const flash = gone ? Math.exp(-5 * after) : 0;

    if (star.current) {
      // It stops bobbing while it launches you, to hold you still.
      const bob = Math.sin(t * 1.5) * BOB * (1 - facing);
      star.current.position.set(0, top + FLOAT + bob, 0);
      star.current.position.addScaledVector(aim.current, DRAW * spring);
      // Wound up, it squeezes in a little; let go, it springs back.
      const squeeze = 1 + 0.15 * spring;
      star.current.scale.setScalar(SIZE * (1 + 0.12 * pulse) * squeeze);
    }
    if (tilt.current) {
      // The wobble: the axis leans out, and the lean circles round,
      // like a top about to tip over.
      const lean = WOBBLE * stir.current;
      const round = t * WOBBLE_SPEED;
      euler.set(
        -TILT + Math.sin(round) * lean,
        TURN + Math.cos(round) * lean,
        0,
        "YXZ",
      );
      resting.setFromEuler(euler);
      // Launching, it turns its face to the way it sends you.
      tilt.current.quaternion.slerpQuaternions(
        resting,
        aimed.current,
        facing,
      );
    }
    // The z axis of the crystal is its axis, so turning around z
    // spins it by its points, whichever way the axis is tipped.
    const spin = SPIN + (FAST - SPIN) * whirl;
    if (crystal.current) crystal.current.rotation.z += spin * dt;
    if (blur.current) blur.current.opacity = 0.55 * whirl;
    if (gem.current) {
      gem.current.emissiveIntensity =
        0.45 + 0.8 * pulse + 1.2 * wound + 1.5 * flash;
    }
    if (glow.current) {
      glow.current.scale.setScalar(3.6 * (1 + 0.5 * wound + flash));
    }
    if (beam.current) {
      beam.current.opacity = 0.3 + 0.25 * near.current + 0.4 * flash;
    }
    // The rings of light, each a moment after the last.
    bursts.current.forEach((ring, i) => {
      const grown = (after - i * BURST_GAP) / BURST; // 0 to 1
      ring.visible = grown >= 0 && grown < 1;
      if (!ring.visible) return;
      const spread = 1 - (1 - grown) ** 3;
      ring.scale.setScalar(1 + (BURST_SIZE - 1) * spread);
      const light = ring.material as MeshBasicMaterial;
      light.opacity = 0.8 * (1 - grown) ** 2;
    });
    // The streak shoots out your way, then fades.
    if (streak.current && streakLight.current) {
      streak.current.visible = flash > 0.01;
      streak.current.quaternion.setFromUnitVectors(Y_AXIS, aim.current);
      const out = 1 - Math.exp(-12 * Math.max(after, 0));
      streak.current.scale.set(0.6, (out * STREAK) / BEAM_HEIGHT, 0.6);
      streakLight.current.opacity = 0.7 * flash;
    }
    // The sparkles: winding up, they swirl in close and fast. Let
    // go, they burst out wide, then drift back.
    const gather = gone
      ? 1 -
        0.6 * Math.exp(-6 * after) +
        2.5 * (Math.exp(-1.5 * after) - Math.exp(-6 * after))
      : 1 - 0.6 * MathUtils.smoothstep(wound, 0, 1);
    const center = star.current?.position;
    sparkles.current.forEach((sparkle, i) => {
      const { out, height, speed, start } = SPARKLES[i];
      around.current[i] += speed * (1 + 4 * whirl) * dt;
      const angle = around.current[i];
      const reach = out * SIZE * gather;
      sparkle.position.set(
        Math.cos(angle) * reach,
        top + FLOAT + height * gather + Math.sin(angle * 2) * 0.25,
        Math.sin(angle) * reach,
      );
      if (center) {
        sparkle.position.x += center.x;
        sparkle.position.z += center.z;
      }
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

      {/* The streak: a long beam the way it sends you, for a
          moment as it lets go. */}
      <group ref={streak} position-y={top + FLOAT} visible={false}>
        <mesh geometry={BEAM}>
          <meshBasicMaterial
            ref={streakLight}
            vertexColors
            transparent
            opacity={0}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
      </group>

      <group ref={star} scale={SIZE}>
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
          {/* Spinning fast, its points blur into a disk. */}
          <mesh>
            <circleGeometry args={[0.95, 40]} />
            <meshBasicMaterial
              ref={blur}
              color="#ffe9b0"
              transparent
              opacity={0}
              depthWrite={false}
              side={DoubleSide}
            />
          </mesh>
          {/* Rings of light that rush out as it lets go. */}
          {Array.from({ length: BURSTS }, (_, i) => (
            <mesh
              key={i}
              visible={false}
              ref={(mesh) => {
                if (mesh) bursts.current[i] = mesh;
              }}
            >
              <ringGeometry args={[0.8, 1, 48]} />
              <meshBasicMaterial
                color="#fff4cf"
                transparent
                depthWrite={false}
                side={DoubleSide}
              />
            </mesh>
          ))}
        </group>
        <sprite ref={glow} scale={3.6}>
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
        actions={actions}
        shown={prompting}
        position={[0, top + FLOAT, 0]}
      />
    </group>
  );
}
