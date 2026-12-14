import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Color,
  DoubleSide,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type Group,
} from "three";
import { BANK_REACH, BANKS } from "../utils/flight";
import { makeRandom } from "../utils/noise";
import { sky } from "../utils/dayNight";

// Cloud colours through the day.
const WHITE = new Color("#ffffff");
const BLUSH = new Color("#ffc2b0");
const DUSKY = new Color("#5d6cc4");
const NIGHT_CLOUD = new Color("#8a96d8");

// Every puff in every cloud shares one shape and one material.
const PUFF = new IcosahedronGeometry(1, 1);
const CLOUD_WHITE = new MeshStandardMaterial({
  color: "#ffffff",
  flatShading: true,
  roughness: 1,
  // A little self-glow, so the shady side stays soft white, not gray.
  emissive: "#ffffff",
  emissiveIntensity: 0.25,
  // Draw the inside too, so the cloud doesn't vanish the moment the
  // camera enters it.
  side: DoubleSide,
});

const CLOUD_COUNT = 30;
// Every planet sits within ~100 units of the galaxy's vertical
// center line, so a ring of clouds from 135 to 360 units out can
// drift all the way around without hitting one.
const INNER = 135;
const OUTER = 360;

// The white-out starts this far from a puff's center (1 = on its
// surface), and is solid white this deep inside it:
const VEIL_START = 2;
const VEIL_SOLID = 0.8;
// Leaving a cloud, the white clears over 1 / VEIL_CLEAR seconds.
const VEIL_CLEAR = 2.5;

type Vec3 = [number, number, number];
type Puff = { position: Vec3; scale: Vec3 };
type Cloud = { position: Vec3; yaw: number; puffs: Puff[] };

/**
 * Line puffs up side by side along x, biggest in the middle, for a
 * classic cloud outline.
 */
function linePuffs(random: () => number, size: number, count: number) {
  const puffs: Puff[] = [];
  for (let p = 0; p < count; p++) {
    // -0.5 at the left end, 0.5 at the right end.
    const along = p / (count - 1) - 0.5;
    const shrink = 1 - Math.abs(along) * 0.6; // smaller toward the ends
    const r = size * (0.55 + random() * 0.35) * shrink;
    const y = random() * size * 0.25;
    const z = (random() - 0.5) * size * 0.6;
    puffs.push({
      position: [along * size * 2.2, y, z],
      // Squashed: clouds are wider than they are tall.
      scale: [r, r * 0.65, r],
    });
  }
  return puffs;
}

/**
 * Lay out every cloud once, from a fixed seed, so the sky looks the
 * same on every visit.
 */
function makeClouds(seed: number) {
  const random = makeRandom(seed);
  const clouds: Cloud[] = [];
  for (let i = 0; i < CLOUD_COUNT; i++) {
    const angle = random() * Math.PI * 2;
    const distance = INNER + random() * (OUTER - INNER);
    // Above and below: the planets float in open sky.
    const height = -90 + random() * 180;
    const size = 6 + random() * 8;
    const puffCount = 3 + Math.floor(random() * 4); // 3 to 6 puffs
    const puffs = linePuffs(random, size, puffCount);
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    clouds.push({
      position: [x, height, z],
      yaw: random() * Math.PI * 2,
      puffs,
    });
  }
  return clouds;
}

const CLOUDS = makeClouds(7);

/**
 * The cloud banks that sit on flight routes (flight.ts picks the
 * spots). Each is turned so its long side lies square to the route,
 * so the camera flies through the middle puff.
 */
function makeBanks(seed: number) {
  const random = makeRandom(seed);
  return BANKS.map((bank): Cloud => {
    const { x, y, z } = bank.center;
    return {
      position: [x, y, z],
      // Turning by this angle lays the long (x) side square to the
      // route.
      yaw: Math.atan2(bank.heading.x, bank.heading.z),
      // Size BANK_REACH / 2 keeps every puff within BANK_REACH of the
      // center, and an odd count puts one puff right in the middle.
      puffs: linePuffs(random, BANK_REACH / 2, 5),
    };
  });
}

const BANK_CLOUDS = makeBanks(11);

// Reused every frame, instead of making a new vector each time.
const local = new Vector3();

/** 0 at `from`, 1 at `to`, an S-shaped ramp in between. */
function ramp(x: number, from: number, to: number) {
  const t = Math.min(Math.max((x - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
}

type CloudsProps = {
  // Called every frame with how white the screen should be: 0 when
  // the camera is clear of every cloud, 1 deep inside one.
  onWhiteout: (amount: number) => void;
};

export function Clouds({ onWhiteout }: CloudsProps) {
  const all = useRef<Group>(null);
  const field = useRef<Group>(null);
  const shown = useRef(0); // how white the screen is right now

  useFrame(({ camera }, delta) => {
    // At sunset the clouds blush pink; at night they turn a deep,
    // dusky blue against the stars instead of glowing white.
    CLOUD_WHITE.emissive.copy(WHITE).lerp(BLUSH, sky.dusk).lerp(DUSKY, sky.night);
    CLOUD_WHITE.emissiveIntensity = 0.25 + 0.1 * sky.dusk + 0.2 * sky.night;
    CLOUD_WHITE.color.copy(WHITE).lerp(BLUSH, sky.dusk * 0.6).lerp(NIGHT_CLOUD, sky.night);
    // The whole ring turns very slowly around the galaxy, so the
    // clouds drift past.
    if (field.current) field.current.rotation.y += delta * 0.01;
    if (!all.current) return;

    // How deep is the camera inside a cloud? Seen from inside a
    // puff's own space, the puff is a ball of radius 1, so the
    // camera's distance from the center there says how deep it is.
    let depth = 0;
    all.current.traverse((obj) => {
      if (!(obj instanceof Mesh)) return;
      const d = obj.worldToLocal(local.copy(camera.position)).length();
      depth = Math.max(depth, ramp(d, VEIL_START, VEIL_SOLID));
    });
    // White follows the depth right away, and clears a bit slower.
    const cleared = shown.current - delta * VEIL_CLEAR;
    shown.current = Math.max(depth, cleared, 0);
    onWhiteout(shown.current);
  });

  return (
    <group ref={all}>
      <group ref={field}>
        {CLOUDS.map((cloud, i) => (
          <CloudShape key={i} cloud={cloud} />
        ))}
      </group>
      {/* Banks hold still: flight routes run through them. */}
      {BANK_CLOUDS.map((cloud, i) => (
        <CloudShape key={i} cloud={cloud} />
      ))}
    </group>
  );
}

function CloudShape({ cloud }: { cloud: Cloud }) {
  return (
    <group position={cloud.position} rotation-y={cloud.yaw}>
      {cloud.puffs.map((puff, j) => (
        <mesh
          key={j}
          geometry={PUFF}
          material={CLOUD_WHITE}
          position={puff.position}
          scale={puff.scale}
        />
      ))}
    </group>
  );
}
