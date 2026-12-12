import { useEffect, useMemo } from "react";
import { MeshStandardMaterial } from "three";
import type { TownLook } from "../data/npcs";
import { textTexture } from "../utils/textTexture";
import { IRON, METAL, TIMBER, paint } from "./landmarks/materials";

// The people who live in the towns, and the special guests: what
// they wear on their heads and over their clothes, and what they
// hold. Villager.tsx draws the rest. Each draws in the same space
// as the part it goes on.

const WHITE = paint("#f4f4f4");
const DARK = paint("#26262c");
const SCREEN = new MeshStandardMaterial({
  color: "#6fe3ff",
  emissive: "#6fe3ff",
  emissiveIntensity: 0.7,
  flatShading: true,
});

// The body's front and back, and its middle's height, as in
// Villager.tsx.
const FRONT = 0.21 * 0.85;
const CHEST = 0.7;

/** A hat, goggles or a headband, on the head; or nothing. */
export function TownHeadwear({ look }: { look: TownLook }) {
  switch (look) {
    case "baker":
      // A tall, puffy chef's hat.
      return (
        <group position-y={0.22}>
          <mesh material={WHITE}>
            <cylinderGeometry args={[0.3, 0.3, 0.2, 14]} />
          </mesh>
          <mesh material={WHITE} position-y={0.2} scale={[1, 0.7, 1]}>
            <sphereGeometry args={[0.36, 14, 8]} />
          </mesh>
        </group>
      );
    case "scientist":
      // Goggles pushed up on the forehead.
      return (
        <group position={[0, 0.14, 0.3]} rotation-x={-0.4}>
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              material={SCREEN}
              position-x={side * 0.11}
              rotation-x={Math.PI / 2}
            >
              <cylinderGeometry args={[0.075, 0.075, 0.05, 10]} />
            </mesh>
          ))}
          <mesh material={DARK} position-z={-0.02}>
            <boxGeometry args={[0.42, 0.05, 0.03]} />
          </mesh>
        </group>
      );
    case "elder":
      // A flat cap.
      return (
        <group position={[0, 0.2, 0.02]} rotation-x={-0.1}>
          <mesh material={paint("#7a6a55")} scale={[1.08, 0.42, 1.12]}>
            <sphereGeometry args={[0.37, 14, 8]} />
          </mesh>
          <mesh material={paint("#7a6a55")} position={[0, -0.02, 0.28]}>
            <boxGeometry args={[0.36, 0.03, 0.16]} />
          </mesh>
        </group>
      );
    case "fisher":
      // A floppy bucket hat.
      return (
        <group position-y={0.16}>
          <mesh material={paint("#6f8a4a")}>
            <cylinderGeometry args={[0.3, 0.34, 0.2, 14]} />
          </mesh>
          <mesh material={paint("#6f8a4a")} position-y={-0.08}>
            <cylinderGeometry args={[0.5, 0.5, 0.03, 16]} />
          </mesh>
        </group>
      );
    case "tennis":
      // A white headband with a stripe.
      return (
        <group position-y={0.12}>
          <mesh material={WHITE} scale={[0.335, 1, 0.318]}>
            <cylinderGeometry args={[1, 1, 0.08, 14, 1, true]} />
          </mesh>
          <mesh material={paint("#d6343c")} scale={[0.338, 1, 0.321]}>
            <cylinderGeometry args={[1, 1, 0.02, 14, 1, true]} />
          </mesh>
        </group>
      );
    default:
      return null;
  }
}

/** Anything worn over the shirt: an apron, a coat, a number... */
export function TownLayer({ look }: { look: TownLook }) {
  switch (look) {
    case "baker":
      // A white apron down the front.
      return (
        <mesh material={WHITE} position={[0, 0.55, FRONT + 0.01]}>
          <boxGeometry args={[0.3, 0.5, 0.02]} />
        </mesh>
      );
    case "scientist":
      // A long white lab coat, open down the front.
      return (
        <>
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              material={WHITE}
              position={[side * 0.12, 0.55, FRONT + 0.01]}
            >
              <boxGeometry args={[0.14, 0.62, 0.02]} />
            </mesh>
          ))}
          <mesh material={WHITE} position={[0, 0.55, -FRONT - 0.01]}>
            <boxGeometry args={[0.4, 0.62, 0.02]} />
          </mesh>
        </>
      );
    case "student":
      // A backpack.
      return (
        <group position={[0, CHEST, -FRONT - 0.07]}>
          <mesh material={paint("#d6573b")}>
            <boxGeometry args={[0.3, 0.34, 0.14]} />
          </mesh>
          <mesh material={paint("#b8462f")} position={[0, -0.08, -0.08]}>
            <boxGeometry args={[0.24, 0.14, 0.04]} />
          </mesh>
        </group>
      );
    case "elder":
      // Buttons down a cardigan.
      return (
        <>
          {[0.08, -0.02, -0.12].map((y) => (
            <mesh
              key={y}
              material={paint("#e8d8b0")}
              position={[0, CHEST + y, FRONT + 0.01]}
            >
              <icosahedronGeometry args={[0.02, 0]} />
            </mesh>
          ))}
        </>
      );
    case "fisher":
      // A vest full of pockets.
      return (
        <>
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              material={paint("#c9b27a")}
              position={[side * 0.1, CHEST - 0.05, FRONT + 0.01]}
            >
              <boxGeometry args={[0.14, 0.3, 0.02]} />
            </mesh>
          ))}
        </>
      );
    case "frontman":
      // An open black jacket over a white tee.
      return (
        <>
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              material={DARK}
              position={[side * 0.13, 0.62, FRONT + 0.01]}
            >
              <boxGeometry args={[0.12, 0.44, 0.02]} />
            </mesh>
          ))}
        </>
      );
    case "quarterback":
      return <JerseyNumber text="12" />;
    default:
      return null;
  }
}

/** A big jersey number on the chest. */
function JerseyNumber({ text }: { text: string }) {
  const texture = useMemo(
    () =>
      textTexture([text], {
        width: 128,
        height: 128,
        background: "#1f3a6e",
        ink: "#f4f4f4",
      }),
    [text],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[0, CHEST, FRONT + 0.012]}>
      <planeGeometry args={[0.2, 0.2]} />
      <meshStandardMaterial map={texture} />
    </mesh>
  );
}

/** What the busy hand holds, kept upright, its front toward +z. */
export function TownHeld({ look }: { look: TownLook }) {
  switch (look) {
    case "baker":
      // A long loaf of bread.
      return (
        <mesh
          material={paint("#d9a05b")}
          position={[0, 0.08, 0.06]}
          rotation-x={0.4}
          scale={[0.06, 0.2, 0.06]}
        >
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
      );
    case "scientist":
      // A glowing tablet.
      return (
        <group position={[0, 0.08, 0.06]} rotation-x={-0.5}>
          <mesh material={DARK}>
            <boxGeometry args={[0.18, 0.24, 0.02]} />
          </mesh>
          <mesh material={SCREEN} position-z={0.011}>
            <boxGeometry args={[0.15, 0.2, 0.004]} />
          </mesh>
        </group>
      );
    case "student":
      // A stack of books under the arm.
      return (
        <group position={[0, 0.06, 0.05]}>
          {["#4a7fc0", "#e0574a", "#5a9e5a"].map((color, i) => (
            <mesh
              key={color}
              material={paint(color)}
              position-y={i * 0.045}
            >
              <boxGeometry args={[0.18, 0.04, 0.13]} />
            </mesh>
          ))}
        </group>
      );
    case "elder":
      // A walking cane, down to the ground.
      return (
        <group position-z={0.04}>
          <mesh material={TIMBER} position-y={-0.3}>
            <cylinderGeometry args={[0.015, 0.015, 0.7, 5]} />
          </mesh>
          <mesh material={TIMBER} position={[0, 0.05, 0.04]}>
            <boxGeometry args={[0.03, 0.03, 0.1]} />
          </mesh>
        </group>
      );
    case "fisher":
      // A fishing rod, its line dangling from the tip.
      return (
        <group position-z={0.04} rotation-x={0.9}>
          <mesh material={TIMBER} position-y={0.7}>
            <cylinderGeometry args={[0.008, 0.015, 1.5, 5]} />
          </mesh>
          <mesh material={METAL} position-y={0.12}>
            <cylinderGeometry args={[0.03, 0.03, 0.04, 8]} />
          </mesh>
        </group>
      );
    case "frontman":
      // A microphone.
      return (
        <group position={[0, 0.06, 0.04]} rotation-x={-0.3}>
          <mesh material={IRON} position-y={0.05}>
            <cylinderGeometry args={[0.018, 0.012, 0.16, 6]} />
          </mesh>
          <mesh material={METAL} position-y={0.15}>
            <icosahedronGeometry args={[0.04, 1]} />
          </mesh>
        </group>
      );
    case "quarterback":
      // A football, laces up.
      return (
        <group position={[0, 0.08, 0.06]}>
          <mesh
            material={paint("#8a4b25")}
            scale={[0.08, 0.08, 0.12]}
          >
            <icosahedronGeometry args={[1, 1]} />
          </mesh>
          <mesh material={WHITE} position-y={0.078}>
            <boxGeometry args={[0.012, 0.008, 0.08]} />
          </mesh>
        </group>
      );
    case "tennis":
      // A tennis racket.
      return (
        <group position-z={0.03}>
          <mesh material={DARK} position-y={0.04}>
            <cylinderGeometry args={[0.02, 0.02, 0.16, 6]} />
          </mesh>
          <mesh material={WHITE} position-y={0.28} scale={[1, 1.3, 1]}>
            <torusGeometry args={[0.1, 0.014, 5, 16]} />
          </mesh>
          <mesh
            material={paint("#d8e86a")}
            position-y={0.28}
            scale={[1, 1.3, 1]}
          >
            <circleGeometry args={[0.095, 16]} />
          </mesh>
        </group>
      );
    default:
      return null;
  }
}
