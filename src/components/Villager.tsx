import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { Look } from "../data/npcs";
import { textTexture } from "../utils/textTexture";
import { paint } from "./landmarks/materials";

/** How someone is feeling right now. Npcs.tsx sets it each frame. */
export type Mood = {
  hello: number; // 0 to 1: waving at you as you walk up
  talking: boolean;
};

// Each look's colors. The parts that make a look its own (hats,
// vests, tools) are drawn below.
const OUTFITS = {
  attendant: {
    skin: paint("#f0c29b"),
    hair: paint("#6b4226"),
    shirt: paint("#9cc8ea"),
    cuffs: paint("#7fb0d8"),
    pants: paint("#2f3650"),
    shoes: paint("#24242a"),
  },
  builder: {
    skin: paint("#8d5a3b"),
    hair: paint("#2a1c14"),
    shirt: paint("#c8553d"), // a red flannel shirt
    cuffs: paint("#a8432f"),
    pants: paint("#3f6fb5"), // denim overalls
    shoes: paint("#6b4a2b"), // work boots
  },
};
type Outfit = (typeof OUTFITS)[Look];

const DARK = paint("#1f1f24");
const WHITE = paint("#ffffff");
const MOUTH = paint("#5a3020");

// Built like the player: a big head on a small body, its parts in
// groups at their joints so they can move. A bit shorter and
// rounder, so they don't look like copies of you.
const HIP = 0.42;
const BODY_RADIUS = 0.21;
const BODY_SCALE: [number, number, number] = [1.15, 1, 0.85];
// A layer worn over the body (a vest, a belt) sits just outside it.
const LAYER = BODY_RADIUS + 0.012;
const SHOULDER = 0.86;
const HEAD = 1.36;
// Right, then left. They face +z, so +x is their left.
const SIDES = [-1, 1];
// The hand that's free to wave. The other one holds something.
const WAVING = { attendant: 1, builder: 0 };

type VillagerProps = { look: Look; mood: { current: Mood } };

/**
 * Someone who lives on the planets: standing on y = 0, facing +z,
 * dressed for their job. They breathe, wave as you walk up, and nod
 * and gesture while they talk.
 */
export function Villager({ look, mood }: VillagerProps) {
  const outfit = OUTFITS[look];
  const upper = useRef<Group>(null);
  const head = useRef<Group>(null);
  const free = WAVING[look];
  const waving = useRef<Group>(null); // the free arm

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const { hello, talking } = mood.current;
    // Breathing: the chest rises and falls, just a little.
    if (upper.current) {
      upper.current.scale.y = 1 + Math.sin(t * 2.2) * 0.012;
    }
    // Nodding along while they talk.
    if (head.current) {
      head.current.rotation.x = talking ? Math.sin(t * 5) * 0.07 : 0;
    }
    // The free arm swings up and out to wave, side to side; while
    // talking it moves in front of them instead, as they explain.
    const arm = waving.current;
    if (arm) {
      const side = SIDES[free];
      const up = hello * (2.3 + Math.sin(t * 9) * 0.35);
      arm.rotation.z = side * (0.22 + up);
      arm.rotation.x = talking ? -0.5 + Math.sin(t * 3) * 0.25 : 0;
    }
  });

  return (
    <group>
      {SIDES.map((side) => (
        <group key={side} position={[side * 0.11, HIP, 0]}>
          <Leg outfit={outfit} />
        </group>
      ))}
      {/* Everything above the hips, which breathes. */}
      <group ref={upper} position-y={HIP}>
        <group position-y={-HIP}>
          <mesh
            material={outfit.shirt}
            position-y={0.7}
            scale={BODY_SCALE}
          >
            <capsuleGeometry args={[BODY_RADIUS, 0.24, 4, 10]} />
          </mesh>
          {look === "attendant" ? <Vest /> : <Overalls />}
          {SIDES.map((side, i) => (
            <group
              key={side}
              ref={i === free ? waving : undefined}
              position={[side * 0.26, SHOULDER, 0]}
              rotation-z={side * 0.22}
            >
              <Arm outfit={outfit} />
              {/* Whatever this hand holds, kept upright. */}
              {i !== free && (
                <group position-y={-0.37} rotation-z={-side * 0.22}>
                  <Held look={look} />
                </group>
              )}
            </group>
          ))}
          <group ref={head} position-y={HEAD}>
            <Face outfit={outfit} />
            <Headwear look={look} outfit={outfit} />
          </group>
        </group>
      </group>
    </group>
  );
}

/** A shoe and a trouser leg, hanging from the hip. */
function Leg({ outfit }: { outfit: Outfit }) {
  return (
    <group position-y={-HIP}>
      <mesh
        material={outfit.shoes}
        position={[0, 0.07, 0.03]}
        rotation-x={Math.PI / 2}
        scale={[1, 1, 0.8]}
      >
        <capsuleGeometry args={[0.075, 0.13, 3, 8]} />
      </mesh>
      <mesh material={outfit.pants} position-y={0.28}>
        <capsuleGeometry args={[0.085, 0.16, 3, 8]} />
      </mesh>
    </group>
  );
}

/** A sleeve, its cuff and a hand, hanging from the shoulder. */
function Arm({ outfit }: { outfit: Outfit }) {
  return (
    <>
      <mesh material={outfit.shirt} position-y={-0.16}>
        <capsuleGeometry args={[0.07, 0.2, 3, 8]} />
      </mesh>
      <mesh material={outfit.cuffs} position-y={-0.3}>
        <cylinderGeometry args={[0.068, 0.068, 0.05, 8]} />
      </mesh>
      <mesh material={outfit.skin} position-y={-0.37}>
        <icosahedronGeometry args={[0.065, 1]} />
      </mesh>
    </>
  );
}

/** The head, with hair at the back and sides, ears and a face. */
function Face({ outfit }: { outfit: Outfit }) {
  return (
    <>
      <mesh material={outfit.skin} scale={[0.35, 0.33, 0.33]}>
        <icosahedronGeometry args={[1, 2]} />
      </mesh>
      {SIDES.map((side) => (
        <mesh
          key={side}
          material={outfit.skin}
          position={[side * 0.34, -0.01, 0]}
          scale={[0.04, 0.07, 0.05]}
        >
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
      ))}
      {/* Hair: a cap tipped back, mostly hidden under a hat. */}
      <mesh
        material={outfit.hair}
        rotation-x={-0.7}
        scale={[0.36, 0.345, 0.345]}
      >
        <sphereGeometry args={[1, 14, 8, 0, Math.PI * 2, 0, 1.6]} />
      </mesh>
      {/* Eyes with a shine, eyebrows, a nose and a smile. */}
      {SIDES.map((side) => (
        <group key={side} position-x={side * 0.125}>
          <mesh
            material={DARK}
            position={[0, -0.01, 0.3]}
            scale={[0.04, 0.055, 0.02]}
          >
            <icosahedronGeometry args={[1, 1]} />
          </mesh>
          <mesh material={WHITE} position={[0.015, 0.01, 0.32]}>
            <icosahedronGeometry args={[0.012, 0]} />
          </mesh>
          <mesh material={outfit.hair} position={[0, 0.1, 0.3]}>
            <boxGeometry args={[0.09, 0.022, 0.02]} />
          </mesh>
        </group>
      ))}
      <mesh material={outfit.skin} position={[0, -0.06, 0.325]}>
        <icosahedronGeometry args={[0.032, 1]} />
      </mesh>
      <mesh
        material={MOUTH}
        position={[0, -0.14, 0.3]}
        rotation-z={Math.PI}
      >
        <torusGeometry args={[0.05, 0.012, 4, 8, Math.PI]} />
      </mesh>
    </>
  );
}

type HeadwearProps = { look: Look; outfit: Outfit };

/** A flat cap and a mustache, or a hard hat. */
function Headwear({ look, outfit }: HeadwearProps) {
  if (look === "builder") return <HardHat />;
  const navy = paint("#2b3a67");
  return (
    <>
      <mesh material={navy} position-y={0.23} rotation-x={-0.12}>
        <cylinderGeometry args={[0.3, 0.355, 0.17, 14]} />
      </mesh>
      {/* The peak: the front half of a thin disk. */}
      <mesh
        material={navy}
        position={[0, 0.16, 0.2]}
        rotation-x={0.15}
      >
        <cylinderGeometry
          args={[0.3, 0.3, 0.025, 14, 1, false, -Math.PI / 2, Math.PI]}
        />
      </mesh>
      <mesh
        material={paint("#f4c44e")}
        position={[0, 0.24, 0.34]}
        rotation-x={Math.PI / 2 - 0.12}
      >
        <cylinderGeometry args={[0.05, 0.05, 0.02, 10]} />
      </mesh>
      {SIDES.map((side) => (
        <mesh
          key={side}
          material={outfit.hair}
          position={[side * 0.05, -0.095, 0.32]}
          rotation-z={side * 0.3}
          scale={[0.06, 0.024, 0.025]}
        >
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
      ))}
    </>
  );
}

/** A yellow hard hat: a dome, a brim all round, and a ridge. */
function HardHat() {
  const yellow = paint("#f5c518");
  return (
    <group position-y={0.06}>
      <mesh material={yellow} scale={[1, 0.85, 1.05]}>
        <sphereGeometry
          args={[0.37, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]}
        />
      </mesh>
      <mesh material={yellow} position-z={0.03} scale={[1, 1, 1.08]}>
        <cylinderGeometry args={[0.43, 0.43, 0.025, 16]} />
      </mesh>
      <mesh
        material={yellow}
        rotation-y={Math.PI / 2}
        scale={[1, 0.85, 1]}
      >
        <torusGeometry args={[0.37, 0.025, 4, 12, Math.PI]} />
      </mesh>
    </group>
  );
}

/** A bright safety vest with shiny stripes, open at the front. */
function Vest() {
  const open: [number, number] = [0.35, Math.PI * 2 - 0.7];
  const stripe = LAYER + 0.006;
  return (
    <group scale={BODY_SCALE}>
      <mesh material={paint("#d4f03c")} position-y={0.71}>
        <cylinderGeometry
          args={[LAYER, LAYER, 0.34, 12, 1, true, ...open]}
        />
      </mesh>
      {[0.62, 0.78].map((y) => (
        <mesh key={y} material={paint("#e6e6e6")} position-y={y}>
          <cylinderGeometry
            args={[stripe, stripe, 0.04, 12, 1, true, ...open]}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Denim overalls (a bib and straps), and a tool belt. */
function Overalls() {
  const denim = paint("#3f6fb5");
  const leather = paint("#7a5230");
  const brass = paint("#f4c44e");
  const front = BODY_RADIUS * BODY_SCALE[2];
  return (
    <>
      <mesh material={denim} position-y={0.56} scale={BODY_SCALE}>
        <cylinderGeometry args={[LAYER, LAYER, 0.2, 12, 1, true]} />
      </mesh>
      <mesh material={denim} position={[0, 0.74, front]}>
        <boxGeometry args={[0.24, 0.2, 0.04]} />
      </mesh>
      {SIDES.map((side) => (
        <group key={side}>
          {/* Straps over the shoulders, front and back. */}
          <mesh
            material={denim}
            position={[side * 0.085, 0.9, front - 0.02]}
            rotation-x={-0.3}
          >
            <boxGeometry args={[0.045, 0.16, 0.03]} />
          </mesh>
          <mesh
            material={denim}
            position={[side * 0.085, 0.82, -front]}
          >
            <boxGeometry args={[0.045, 0.3, 0.03]} />
          </mesh>
          <mesh
            material={brass}
            position={[side * 0.085, 0.82, front + 0.025]}
          >
            <icosahedronGeometry args={[0.018, 0]} />
          </mesh>
        </group>
      ))}
      {/* The belt, a pouch on one hip and a hammer on the other. */}
      <mesh material={leather} position-y={0.49} scale={BODY_SCALE}>
        <cylinderGeometry
          args={[LAYER + 0.01, LAYER + 0.01, 0.05, 12, 1, true]}
        />
      </mesh>
      <mesh material={leather} position={[0.25, 0.45, 0.05]}>
        <boxGeometry args={[0.08, 0.12, 0.1]} />
      </mesh>
      <mesh material={paint("#c08a52")} position={[-0.26, 0.43, 0.05]}>
        <cylinderGeometry args={[0.016, 0.016, 0.22, 6]} />
      </mesh>
      <mesh material={paint("#3b3940")} position={[-0.26, 0.55, 0.05]}>
        <boxGeometry args={[0.035, 0.035, 0.12]} />
      </mesh>
    </>
  );
}

/** What the busy hand holds: a parking sign, or a telescope. */
function Held({ look }: { look: Look }) {
  return look === "attendant" ? <ParkingSign /> : <Telescope />;
}

/** A square blue "P" sign on a pole, held at the bottom. */
function ParkingSign() {
  const face = useMemo(
    () =>
      textTexture(["P"], {
        width: 128,
        height: 128,
        background: "#2f6fd6",
        ink: "#ffffff",
      }),
    [],
  );
  useEffect(() => () => face.dispose(), [face]);
  return (
    <group position-z={0.04}>
      <mesh material={paint("#a2a9b4")} position-y={0.2}>
        <cylinderGeometry args={[0.018, 0.018, 0.75, 6]} />
      </mesh>
      <mesh material={paint("#e9edf3")} position-y={0.7}>
        <boxGeometry args={[0.3, 0.3, 0.025]} />
      </mesh>
      <mesh position={[0, 0.7, 0.014]}>
        <planeGeometry args={[0.28, 0.28]} />
        <meshStandardMaterial map={face} roughness={0.8} />
      </mesh>
    </group>
  );
}

/** A small brass telescope, held pointing ahead and a little up. */
function Telescope() {
  const brass = paint("#c9a227");
  const dark = paint("#3b3940");
  return (
    <group rotation-x={1.2}>
      <mesh material={brass} position-y={0.1}>
        <cylinderGeometry args={[0.045, 0.038, 0.32, 10]} />
      </mesh>
      <mesh material={brass} position-y={-0.1}>
        <cylinderGeometry args={[0.03, 0.03, 0.12, 8]} />
      </mesh>
      <mesh material={dark} position-y={0.27}>
        <cylinderGeometry args={[0.052, 0.052, 0.03, 10]} />
      </mesh>
    </group>
  );
}
