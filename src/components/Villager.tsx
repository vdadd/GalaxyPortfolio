import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, MeshStandardMaterial } from "three";
import { isHobbyLook, isTownLook, type Look } from "../data/npcs";
import type { Activity } from "../data/venues";
import { pose } from "./activity";
import { Drumstick, ElectricGuitar } from "./BandGear";
import { Barbell, Dumbbell } from "./GymGear";
import { textTexture } from "../utils/textTexture";
import { HobbyHeadwear, HobbyHeld, HobbyLayer } from "./HobbyOutfits";
import { paint } from "./landmarks/materials";
import { RoleHeadwear, RoleHeld, RoleLayer } from "./RoleOutfits";
import { TownHeadwear, TownHeld, TownLayer } from "./TownOutfits";

/** How someone is feeling right now. Npcs.tsx sets it each frame. */
export type Mood = {
  hello: number; // 0 to 1: waving at you as you walk up
  talking: boolean;
  // 0 to 1: how much they're walking (out for a walk in a town),
  // and how far through their stride they are, in radians.
  walk?: number;
  stride?: number;
};

// Each look's colors. The parts that make a look its own (hats,
// vests, tools) are drawn below, and in HobbyOutfits.tsx and
// RoleOutfits.tsx.
type Outfit = {
  skin: MeshStandardMaterial;
  hair: MeshStandardMaterial;
  shirt: MeshStandardMaterial;
  sleeves: MeshStandardMaterial;
  cuffs: MeshStandardMaterial;
  pants: MeshStandardMaterial;
  shoes: MeshStandardMaterial;
};
const OUTFITS: Record<Look, Outfit> = {
  attendant: outfit({
    skin: "#f0c29b",
    hair: "#6b4226",
    shirt: "#9cc8ea",
    cuffs: "#7fb0d8",
    pants: "#2f3650",
    shoes: "#24242a",
  }),
  builder: outfit({
    skin: "#8d5a3b",
    hair: "#2a1c14",
    shirt: "#c8553d", // a red flannel shirt
    cuffs: "#a8432f",
    pants: "#3f6fb5", // denim overalls
    shoes: "#6b4a2b", // work boots
  }),
  musician: outfit({
    skin: "#c98b62",
    hair: "#3b2a1e",
    shirt: "#d9a441", // a mustard sweater
    cuffs: "#b8862f",
    pants: "#4a5a7a",
    shoes: "#3a2a20",
  }),
  lifter: outfit({
    skin: "#a86b45",
    hair: "#1f1a17",
    shirt: "#2f2f36", // a tank top: bare arms
    sleeves: "#a86b45",
    cuffs: "#e94f4f", // sweatbands
    pants: "#8b8f98", // joggers
    shoes: "#f2f2f2",
  }),
  fan: outfit({
    skin: "#f0c29b",
    hair: "#8a5a2b",
    shirt: "#1c1c22", // a black and gold jersey
    cuffs: "#f2b632",
    pants: "#d8d2c0",
    shoes: "#2a2a2a",
  }),
  gamer: outfit({
    skin: "#7a4a2e",
    hair: "#14110f",
    shirt: "#5b4bc4", // a comfy hoodie
    cuffs: "#4a3ba8",
    pants: "#2f3650",
    shoes: "#ff5d73",
  }),
  guide: outfit({
    skin: "#d9a07a",
    hair: "#3b2a1e",
    shirt: "#3fa7a0", // a cozy teal sweater
    cuffs: "#338a84",
    pants: "#4a4f6a",
    shoes: "#7a4a2e",
  }),
  hacker: outfit({
    skin: "#e0ac82",
    hair: "#2b1d14",
    shirt: "#3f6fd1", // a hackathon hoodie
    cuffs: "#2f57a8",
    pants: "#3a3f4b",
    shoes: "#f2f2f2",
  }),
  delegate: outfit({
    skin: "#c68e6a",
    hair: "#3a2618",
    shirt: "#24365e", // a navy suit
    cuffs: "#f2f2f2", // shirt cuffs
    pants: "#24365e",
    shoes: "#3a2414",
  }),
  athlete: outfit({
    skin: "#f0c29b",
    hair: "#c58b4a",
    shirt: "#4fae6b", // a polo shirt
    cuffs: "#3f8f58",
    pants: "#f2f2f2",
    shoes: "#5cc8ff",
  }),
  senator: outfit({
    skin: "#a0663f",
    hair: "#1a1410",
    shirt: "#7a2638", // a maroon blazer
    cuffs: "#f2f2f2",
    pants: "#2e2e35",
    shoes: "#1c1c1c",
  }),
  tutor: outfit({
    skin: "#e8b48c",
    hair: "#5a3a22",
    shirt: "#2e6f9e", // a Penn State blue sweater
    cuffs: "#f2f2f2",
    pants: "#4a4f5c",
    shoes: "#3a2414",
  }),
  gymgoer: outfit({
    skin: "#d9a074",
    hair: "#7a4a24",
    shirt: "#f08a3c", // an orange tank top
    sleeves: "#d9a074", // bare arms
    cuffs: "#d9a074",
    pants: "#2e3440", // gym shorts
    shoes: "#f4f4f4",
  }),
  rocker: outfit({
    skin: "#e8b48c",
    hair: "#1a1a1a",
    shirt: "#26262c", // a black jacket
    cuffs: "#9a9aa4", // zips
    pants: "#3a4a6a", // jeans
    shoes: "#1c1c1c",
  }),
  baker: outfit({
    skin: "#f0c29b",
    hair: "#b07a45",
    shirt: "#f2ece0", // a baker's whites
    cuffs: "#e2dccf",
    pants: "#5a5f70",
    shoes: "#3a2a20",
  }),
  scientist: outfit({
    skin: "#c98b62",
    hair: "#2a1c14",
    shirt: "#7fc4d6", // a shirt under the lab coat
    cuffs: "#f4f4f4",
    pants: "#3a3f4b",
    shoes: "#24242a",
  }),
  student: outfit({
    skin: "#e0ac82",
    hair: "#4a2e1a",
    shirt: "#2b3f6e", // a navy hoodie
    cuffs: "#22325a",
    pants: "#6b7585",
    shoes: "#f2f2f2",
  }),
  elder: outfit({
    skin: "#d9a07a",
    hair: "#d8d8d8",
    shirt: "#8a5a3a", // a cozy cardigan
    cuffs: "#74492e",
    pants: "#5a5446",
    shoes: "#3a2414",
  }),
  fisher: outfit({
    skin: "#a86b45",
    hair: "#3a2618",
    shirt: "#5a7a9a", // a chambray shirt
    cuffs: "#4a6a8a",
    pants: "#6f6250",
    shoes: "#4a3a2a", // boots
  }),
  frontman: outfit({
    skin: "#f0c29b",
    hair: "#e8dcb0", // bleached
    shirt: "#f4f4f4", // a white tee
    cuffs: "#26262c", // the jacket's sleeves
    sleeves: "#26262c",
    pants: "#1c1c22",
    shoes: "#1c1c1c",
  }),
  quarterback: outfit({
    skin: "#f0c29b",
    hair: "#5a3a22",
    shirt: "#1f3a6e", // a navy jersey
    cuffs: "#f4f4f4",
    pants: "#e8e4d8",
    shoes: "#24242a",
  }),
  tennis: outfit({
    skin: "#f0c29b",
    hair: "#4a2e1a",
    shirt: "#f4f4f4", // tennis whites
    cuffs: "#f4f4f4",
    pants: "#f4f4f4",
    shoes: "#f4f4f4",
  }),
  skater: outfit({
    skin: "#8d5a3b",
    hair: "#2a1c14",
    shirt: "#2fb5a0", // a teal tee
    sleeves: "#2fb5a0",
    cuffs: "#8d5a3b", // short sleeves
    pants: "#c9b48a",
    shoes: "#d64b3f",
  }),
};

type Colors = Record<Exclude<keyof Outfit, "sleeves">, string> & {
  sleeves?: string; // same as the shirt if not given
};

/** The paints for an outfit, from its colors. */
function outfit(colors: Colors): Outfit {
  return {
    skin: paint(colors.skin),
    hair: paint(colors.hair),
    shirt: paint(colors.shirt),
    sleeves: paint(colors.sleeves ?? colors.shirt),
    cuffs: paint(colors.cuffs),
    pants: paint(colors.pants),
    shoes: paint(colors.shoes),
  };
}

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
const WAVING: Record<Look, number> = {
  attendant: 1,
  builder: 0,
  musician: 1,
  lifter: 0,
  fan: 1,
  gamer: 0,
  guide: 1,
  hacker: 1,
  delegate: 0,
  athlete: 1,
  senator: 0,
  tutor: 1,
  gymgoer: 1,
  rocker: 1,
  skater: 1,
  baker: 1,
  scientist: 1,
  student: 1,
  elder: 1,
  fisher: 1,
  frontman: 1,
  quarterback: 1,
  tennis: 1,
};

type VillagerProps = {
  look: Look;
  mood: { current: Mood };
  // Busy in the background (see activity.ts), instead of waving
  // and talking. `offset` keeps two at the same thing out of step;
  // `end` is which end of a court a player is at.
  activity?: Activity;
  offset?: number;
  end?: -1 | 1;
};

/**
 * Someone who lives on the planets: standing on y = 0, facing +z,
 * dressed for their job. They breathe, wave as you walk up, and nod
 * and gesture while they talk. Or, given an activity, they get on
 * with it.
 */
export function Villager(props: VillagerProps) {
  const { look, mood, activity, offset = 0, end = -1 } = props;
  const outfit = OUTFITS[look];
  const root = useRef<Group>(null);
  const upper = useRef<Group>(null);
  const head = useRef<Group>(null);
  const free = WAVING[look];
  const arms = useRef<(Group | null)[]>([]);
  const legs = useRef<(Group | null)[]>([]);
  const bar = useRef<Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (activity) {
      const [r0, r1] = arms.current;
      const [l0, l1] = legs.current;
      if (root.current && head.current && r0 && r1 && l0 && l1) {
        pose(
          activity,
          t,
          {
            root: root.current,
            arms: [r0, r1],
            legs: [l0, l1],
            head: head.current,
            bar: bar.current,
          },
          offset,
          end,
        );
      }
      if (upper.current) {
        upper.current.scale.y = 1 + Math.sin(t * 2.2 + offset) * 0.012;
      }
      return;
    }
    const { hello, talking, walk = 0, stride = 0 } = mood.current;
    // Breathing: the chest rises and falls, just a little.
    if (upper.current) {
      upper.current.scale.y = 1 + Math.sin(t * 2.2) * 0.012;
    }
    // Walking: the legs swing, the other arm swings against them,
    // and the body bobs up at each step.
    legs.current.forEach((leg, i) => {
      if (leg) leg.rotation.x = Math.sin(stride + i * Math.PI) * 0.55 * walk;
    });
    const other = arms.current[1 - free];
    if (other) other.rotation.x = Math.sin(stride) * 0.4 * walk;
    if (root.current) {
      root.current.position.y = Math.abs(Math.sin(stride)) * 0.05 * walk;
    }
    // Nodding along while they talk.
    if (head.current) {
      head.current.rotation.x = talking ? Math.sin(t * 5) * 0.07 : 0;
    }
    // The free arm swings up and out to wave, side to side; while
    // talking it moves in front of them instead, as they explain.
    const arm = arms.current[free];
    if (arm) {
      const side = SIDES[free];
      const up = hello * (2.3 + Math.sin(t * 9) * 0.35);
      arm.rotation.z = side * (0.22 + up);
      const swing = Math.sin(stride + Math.PI) * 0.4 * walk;
      arm.rotation.x = talking ? -0.5 + Math.sin(t * 3) * 0.25 : swing;
    }
  });

  // What the hands hold: their usual things, or what the activity
  // needs (a dumbbell in each hand), or nothing.
  const holds = (i: number) => {
    if (!activity) return i !== free ? <Held look={look} /> : null;
    if (activity === "curl") return <Dumbbell size={0.8} />;
    if (activity === "drum") return <Drumstick />;
    if (activity === "rally" && i !== free) return <Held look={look} />;
    return null;
  };

  return (
    <group ref={root}>
      {SIDES.map((side, i) => (
        <group
          key={side}
          ref={(g) => {
            legs.current[i] = g;
          }}
          position={[side * 0.11, HIP, 0]}
        >
          <Leg outfit={outfit} />
        </group>
      ))}
      {activity === "bench" && (
        <group ref={bar}>
          <Barbell />
        </group>
      )}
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
          <Layer look={look} />
          {activity === "strum" && (
            // Slung across the front, the neck up to the left.
            <group position={[-0.04, 0.6, 0.24]} rotation-z={0.35}>
              <ElectricGuitar />
            </group>
          )}
          {SIDES.map((side, i) => (
            <group
              key={side}
              ref={(g) => {
                arms.current[i] = g;
              }}
              position={[side * 0.26, SHOULDER, 0]}
              rotation-z={side * 0.22}
            >
              <Arm outfit={outfit} />
              {/* Whatever this hand holds, kept upright. */}
              <group position-y={-0.37} rotation-z={-side * 0.22}>
                {holds(i)}
              </group>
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
      <mesh material={outfit.sleeves} position-y={-0.16}>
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

/** A flat cap and a mustache, a hard hat, or a hobby or role's. */
function Headwear({ look, outfit }: HeadwearProps) {
  if (look === "builder") return <HardHat />;
  if (look !== "attendant") {
    if (isHobbyLook(look)) return <HobbyHeadwear look={look} />;
    if (isTownLook(look)) return <TownHeadwear look={look} />;
    return <RoleHeadwear look={look} />;
  }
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

/** Anything worn over the shirt: a vest, overalls, and so on. */
function Layer({ look }: { look: Look }) {
  if (look === "attendant") return <Vest />;
  if (look === "builder") return <Overalls />;
  if (isHobbyLook(look)) return <HobbyLayer look={look} />;
  if (isTownLook(look)) return <TownLayer look={look} />;
  return <RoleLayer look={look} />;
}

/** What the busy hand holds: a parking sign, a telescope... */
function Held({ look }: { look: Look }) {
  if (look === "attendant") return <ParkingSign />;
  if (look === "builder") return <Telescope />;
  if (isHobbyLook(look)) return <HobbyHeld look={look} />;
  if (isTownLook(look)) return <TownHeld look={look} />;
  return <RoleHeld look={look} />;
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
