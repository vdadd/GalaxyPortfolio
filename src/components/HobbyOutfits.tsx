import type { HobbyLook } from "../data/npcs";
import { IRON, paint } from "./landmarks/materials";

// The Hobbies planet's people: what they wear on their heads and
// over their clothes, and what they hold. Villager.tsx draws the
// rest. Each draws in the same space as the part it goes on.

const WHITE = paint("#f4f4f4");
const NAVY = paint("#1e3a6b");
const GOLD = paint("#f2b632");
const LEATHER = paint("#8a4b25");
const HEADSET = paint("#2a2a30");
const GLOW = paint("#3fd0c9");

// The body's front and its middle's height, as in Villager.tsx.
const FRONT = 0.21 * 0.85;
const CHEST = 0.7;

/** A hat, a headband or a headset, on the head. */
export function HobbyHeadwear({ look }: { look: HobbyLook }) {
  switch (look) {
    case "musician":
      return <Beanie color="#b5523b" band="#9a4532" />;
    case "fan":
      return <Beanie color="#1e3a6b" band="#f4f4f4" pom />;
    case "lifter":
      // A sweatband round the forehead.
      return (
        <mesh
          material={paint("#e94f4f")}
          position-y={0.13}
          scale={[0.335, 1, 0.318]}
        >
          <cylinderGeometry args={[1, 1, 0.07, 14, 1, true]} />
        </mesh>
      );
    case "gamer":
      return <Headset />;
  }
}

type BeanieProps = { color: string; band: string; pom?: boolean };

/** A knit beanie with a folded band, and maybe a pom-pom. */
function Beanie({ color, band, pom }: BeanieProps) {
  return (
    <group position-y={0.06}>
      <mesh material={paint(color)} scale={[1, 0.9, 1]}>
        <sphereGeometry
          args={[0.37, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]}
        />
      </mesh>
      <mesh material={paint(band)} position-y={0.03}>
        <cylinderGeometry args={[0.38, 0.38, 0.1, 14]} />
      </mesh>
      {pom && (
        <mesh material={WHITE} position-y={0.36}>
          <icosahedronGeometry args={[0.08, 1]} />
        </mesh>
      )}
    </group>
  );
}

/** Headphones with a mic, over the head. */
function Headset() {
  return (
    <group>
      <mesh material={HEADSET} position-y={0.03}>
        <torusGeometry args={[0.37, 0.03, 6, 16, Math.PI]} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * 0.36}>
          <mesh material={HEADSET} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.11, 0.11, 0.08, 12]} />
          </mesh>
          <mesh
            material={GLOW}
            position-x={side * 0.04}
            rotation-z={Math.PI / 2}
          >
            <cylinderGeometry args={[0.07, 0.07, 0.02, 12]} />
          </mesh>
        </group>
      ))}
      {/* The mic, reaching round to the mouth. */}
      <mesh
        material={HEADSET}
        position={[0.33, -0.1, 0.15]}
        rotation-y={-0.6}
      >
        <boxGeometry args={[0.02, 0.02, 0.26]} />
      </mesh>
      <mesh material={HEADSET} position={[0.24, -0.13, 0.26]}>
        <icosahedronGeometry args={[0.03, 0]} />
      </mesh>
    </group>
  );
}

/** Anything worn over the shirt: a jersey stripe, a hoodie's bits. */
export function HobbyLayer({ look }: { look: HobbyLook }) {
  switch (look) {
    case "fan":
      // A gold stripe round the jersey.
      return (
        <mesh
          material={GOLD}
          position-y={CHEST + 0.12}
          scale={[1.15, 1, 0.85]}
        >
          <cylinderGeometry args={[0.222, 0.222, 0.05, 12, 1, true]} />
        </mesh>
      );
    case "gamer":
      // The hoodie's front pocket, drawstrings, and hood.
      return (
        <>
          <mesh
            material={paint("#4a3ba8")}
            position={[0, CHEST - 0.1, FRONT + 0.01]}
          >
            <boxGeometry args={[0.24, 0.12, 0.03]} />
          </mesh>
          {[-0.05, 0.05].map((x) => (
            <mesh
              key={x}
              material={WHITE}
              position={[x, CHEST + 0.15, FRONT + 0.01]}
            >
              <cylinderGeometry args={[0.008, 0.008, 0.12, 4]} />
            </mesh>
          ))}
          <mesh
            material={paint("#5b4bc4")}
            position={[0, CHEST + 0.28, -0.13]}
            scale={[0.2, 0.1, 0.1]}
          >
            <icosahedronGeometry args={[1, 1]} />
          </mesh>
        </>
      );
    default:
      return null;
  }
}

/** What the busy hand holds, kept upright, its front toward +z. */
export function HobbyHeld({ look }: { look: HobbyLook }) {
  switch (look) {
    case "musician":
      return <SmallGuitar />;
    case "lifter":
      // A dumbbell, carried with its ends front and back.
      return (
        <group rotation-x={Math.PI / 2}>
          <mesh material={IRON}>
            <cylinderGeometry args={[0.02, 0.02, 0.2, 5]} />
          </mesh>
          {[-0.11, 0.11].map((y) => (
            <mesh key={y} material={IRON} position-y={y}>
              <cylinderGeometry args={[0.06, 0.06, 0.07, 6]} />
            </mesh>
          ))}
        </group>
      );
    case "fan":
      return (
        <group position={[0, 0.02, 0.05]}>
          <mesh material={LEATHER} scale={[0.085, 0.085, 0.14]}>
            <icosahedronGeometry args={[1, 1]} />
          </mesh>
          <mesh material={WHITE} position-y={0.083}>
            <boxGeometry args={[0.012, 0.01, 0.08]} />
          </mesh>
        </group>
      );
    case "gamer":
      return <Controller />;
  }
}

/** An acoustic guitar held by its neck, resting on the ground. */
function SmallGuitar() {
  const wood = paint("#9a5a2e");
  return (
    <group position-z={0.06}>
      <mesh
        material={wood}
        position-y={-0.3}
        scale={[0.17, 0.17, 0.06]}
      >
        <icosahedronGeometry args={[1, 1]} />
      </mesh>
      <mesh
        material={wood}
        position-y={-0.11}
        scale={[0.13, 0.13, 0.05]}
      >
        <icosahedronGeometry args={[1, 1]} />
      </mesh>
      <mesh
        material={paint("#e3a95c")}
        position={[0, -0.24, 0.03]}
        scale={[0.145, 0.2, 0.035]}
      >
        <icosahedronGeometry args={[1, 1]} />
      </mesh>
      <mesh
        material={HEADSET}
        position={[0, -0.18, 0.065]}
        rotation-x={Math.PI / 2}
      >
        <cylinderGeometry args={[0.04, 0.04, 0.01, 10]} />
      </mesh>
      <mesh material={wood} position-y={0.1}>
        <boxGeometry args={[0.045, 0.3, 0.03]} />
      </mesh>
      <mesh material={wood} position-y={0.29}>
        <boxGeometry args={[0.07, 0.1, 0.02]} />
      </mesh>
    </group>
  );
}

/** A game controller of our own: two grips, sticks and buttons. */
function Controller() {
  const buttons = ["#ffd34d", "#ff5d73", "#5cc8ff", "#5fcf8a"];
  return (
    <group position={[0, 0.03, 0.05]}>
      <mesh material={HEADSET} scale={[0.11, 0.03, 0.06]}>
        <icosahedronGeometry args={[1, 1]} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          material={HEADSET}
          position={[side * 0.08, -0.01, 0.04]}
        >
          <icosahedronGeometry args={[0.04, 1]} />
        </mesh>
      ))}
      {[-0.04, 0.04].map((x) => (
        <mesh key={x} material={IRON} position={[x, 0.03, 0.01]}>
          <cylinderGeometry args={[0.012, 0.012, 0.02, 6]} />
        </mesh>
      ))}
      {buttons.map((color, i) => (
        <mesh
          key={color}
          material={paint(color)}
          position={[0.075 + (i % 2) * 0.02, 0.025, -0.01 + i * 0.008]}
        >
          <icosahedronGeometry args={[0.008, 0]} />
        </mesh>
      ))}
      <mesh material={NAVY} position={[-0.075, 0.025, -0.005]}>
        <boxGeometry args={[0.03, 0.008, 0.01]} />
      </mesh>
    </group>
  );
}
