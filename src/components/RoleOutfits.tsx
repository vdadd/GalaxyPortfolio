import { ExtrudeGeometry, MeshStandardMaterial, Shape } from "three";
import type { RoleLook } from "../data/npcs";
import { GOLD, IRON, METAL, TIMBER, paint } from "./landmarks/materials";

// The Experience planet's people, and the guide on Welcome: what
// they wear on their heads and over their clothes, and what they
// hold. Villager.tsx draws the rest. Each draws in the same space
// as the part it goes on.

const WHITE = paint("#f4f4f4");
const DARK = paint("#26262c");
const HACK_BLUE = paint("#3f6fd1");
const COURT_GREEN = paint("#4fae6b");
const PENCIL = paint("#f2c230");
const COVER = paint("#c8323c");
const CAP = paint("#f08a3c");
// The tip of the guide's wand glows a little, like a Launch Star.
const STAR_GLOW = new MeshStandardMaterial({
  color: "#f4c44e",
  emissive: "#f4c44e",
  emissiveIntensity: 0.6,
  flatShading: true,
});

// The body's front and its middle's height, as in Villager.tsx.
const FRONT = 0.21 * 0.85;
const CHEST = 0.7;

/** A beret, glasses or a visor, on the head; or nothing. */
export function RoleHeadwear({ look }: { look: RoleLook }) {
  switch (look) {
    case "guide":
      // A beret, tipped to one side.
      return (
        <group position-y={0.2} rotation-z={0.18}>
          <mesh material={paint("#2f4a8a")} scale={[1.05, 0.32, 1.05]}>
            <sphereGeometry args={[0.36, 14, 8]} />
          </mesh>
          <mesh material={paint("#2f4a8a")} position-y={0.12}>
            <cylinderGeometry args={[0.015, 0.02, 0.05, 5]} />
          </mesh>
        </group>
      );
    case "hacker":
    case "tutor":
      return <Glasses />;
    case "rocker":
      // Dark sunglasses.
      return (
        <group position={[0, -0.01, 0.325]}>
          {[-1, 1].map((side) => (
            <mesh key={side} material={DARK} position-x={side * 0.125}>
              <boxGeometry args={[0.13, 0.08, 0.02]} />
            </mesh>
          ))}
          <mesh material={DARK}>
            <boxGeometry args={[0.1, 0.02, 0.02]} />
          </mesh>
        </group>
      );
    case "skater":
      // A cap on backwards: the brim out over the neck.
      return (
        <group rotation-y={Math.PI}>
          <mesh material={CAP} position-y={0.12} scale={[1, 0.75, 1]}>
            <sphereGeometry
              args={[0.36, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]}
            />
          </mesh>
          <Brim material={CAP} y={0.11} />
        </group>
      );
    case "athlete":
      return (
        <>
          {/* The band round the head, and the brim. */}
          <mesh
            material={COURT_GREEN}
            position-y={0.13}
            scale={[0.335, 1, 0.318]}
          >
            <cylinderGeometry args={[1, 1, 0.07, 14, 1, true]} />
          </mesh>
          <Brim material={WHITE} y={0.11} />
        </>
      );
    default:
      return null;
  }
}

type BrimProps = { material: typeof WHITE; y: number };

/** The half-round brim of a visor, out over the eyes. */
function Brim({ material, y }: BrimProps) {
  return (
    <mesh
      material={material}
      position={[0, y, 0.2]}
      rotation-x={0.15}
      scale={[1.3, 1, 1]}
    >
      <cylinderGeometry
        args={[0.2, 0.2, 0.02, 12, 1, false, -Math.PI / 2, Math.PI]}
      />
    </mesh>
  );
}

/** Round glasses, over the eyes in Villager.tsx's face. */
function Glasses() {
  return (
    <group position-y={-0.01}>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh material={DARK} position={[side * 0.125, 0, 0.325]}>
            <torusGeometry args={[0.065, 0.012, 5, 14]} />
          </mesh>
          {/* The arm, back to the ear. */}
          <mesh
            material={DARK}
            position={[side * 0.27, 0.01, 0.19]}
            rotation-y={side * 0.55}
          >
            <boxGeometry args={[0.015, 0.015, 0.26]} />
          </mesh>
        </group>
      ))}
      <mesh material={DARK} position={[0, 0.01, 0.335]}>
        <boxGeometry args={[0.07, 0.015, 0.015]} />
      </mesh>
    </group>
  );
}

/** Anything worn over the shirt: a badge, a suit's front... */
export function RoleLayer({ look }: { look: RoleLook }) {
  switch (look) {
    case "guide":
      // A scarf, wrapped round the neck with one end hanging down.
      return (
        <>
          <mesh
            material={GOLD}
            position-y={CHEST + 0.3}
            rotation-x={Math.PI / 2}
            scale={[1.1, 0.9, 1]}
          >
            <torusGeometry args={[0.14, 0.045, 6, 12]} />
          </mesh>
          <mesh
            material={GOLD}
            position={[0.08, CHEST + 0.17, FRONT + 0.02]}
            rotation-z={0.12}
          >
            <boxGeometry args={[0.07, 0.18, 0.03]} />
          </mesh>
        </>
      );
    case "hacker":
      // A hoodie's hood, and a hackathon badge on a lanyard.
      return (
        <>
          <mesh
            material={HACK_BLUE}
            position={[0, CHEST + 0.28, -0.13]}
            scale={[0.2, 0.1, 0.1]}
          >
            <icosahedronGeometry args={[1, 1]} />
          </mesh>
          <Lanyard material={DARK} />
          <mesh material={WHITE} position={[0, CHEST + 0.03, FRONT + 0.02]}>
            <boxGeometry args={[0.09, 0.12, 0.012]} />
          </mesh>
          <mesh
            material={HACK_BLUE}
            position={[0, CHEST + 0.075, FRONT + 0.022]}
          >
            <boxGeometry args={[0.09, 0.03, 0.012]} />
          </mesh>
        </>
      );
    case "delegate":
      return <Suit lapel="#1a2847" tie="#c8323c" />;
    case "senator":
      return <Suit lapel="#5e1c2b" tie="#1e3a6b" bow pin />;
    case "gymgoer":
    case "skater":
      return null;
    case "rocker":
      // A white tee, showing where the jacket's open.
      return (
        <mesh material={WHITE} position={[0, CHEST + 0.02, FRONT + 0.006]}>
          <boxGeometry args={[0.12, 0.32, 0.02]} />
        </mesh>
      );
    case "tutor":
      // A pencil tucked in the shirt pocket.
      return (
        <>
          <mesh material={WHITE} position={[-0.09, CHEST + 0.12, FRONT + 0.01]}>
            <boxGeometry args={[0.08, 0.07, 0.012]} />
          </mesh>
          <mesh material={PENCIL} position={[-0.07, CHEST + 0.17, FRONT + 0.014]}>
            <cylinderGeometry args={[0.01, 0.01, 0.1, 6]} />
          </mesh>
        </>
      );
    case "athlete":
      // A polo shirt's collar and buttons.
      return (
        <>
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              material={WHITE}
              position={[side * 0.05, CHEST + 0.28, 0.13]}
              rotation={[-0.6, 0, side * 0.4]}
            >
              <boxGeometry args={[0.08, 0.04, 0.012]} />
            </mesh>
          ))}
          {[0.2, 0.14].map((y) => (
            <mesh
              key={y}
              material={WHITE}
              position={[0, CHEST + y, FRONT + 0.003]}
            >
              <icosahedronGeometry args={[0.012, 0]} />
            </mesh>
          ))}
        </>
      );
  }
}

/**
 * A cord round the neck that hangs down the chest, for a badge to
 * hang from.
 */
function Lanyard({ material }: { material: typeof WHITE }) {
  return (
    <>
      <mesh
        material={material}
        position={[0, CHEST + 0.17, FRONT + 0.008]}
        rotation-z={Math.PI}
      >
        <torusGeometry args={[0.08, 0.008, 4, 10, Math.PI]} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          material={material}
          position={[side * 0.08, CHEST + 0.23, 0.165]}
          rotation-x={-0.35}
        >
          <boxGeometry args={[0.016, 0.12, 0.01]} />
        </mesh>
      ))}
    </>
  );
}

type SuitProps = {
  lapel: string; // the jacket's lapels, a shade darker than it
  tie: string;
  bow?: boolean; // a bow tie, not a long one
  pin?: boolean; // a gold pin on the lapel
};

/** A suit jacket's front: white shirt, lapels, and a tie. */
function Suit({ lapel, tie, bow, pin }: SuitProps) {
  const lapels = paint(lapel);
  const tied = paint(tie);
  return (
    <>
      {/* The shirt, showing in a V between the lapels. */}
      <mesh
        material={WHITE}
        position={[0, CHEST + 0.21, 0.155]}
        rotation={[-0.5, 0, Math.PI / 4]}
      >
        <boxGeometry args={[0.12, 0.12, 0.01]} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          material={lapels}
          position={[side * 0.06, CHEST + 0.15, FRONT + 0.004]}
          rotation-z={-side * 0.35}
        >
          <boxGeometry args={[0.045, 0.2, 0.012]} />
        </mesh>
      ))}
      {bow ? (
        // Two wings and a knot, under the chin.
        <group position={[0, CHEST + 0.25, 0.16]}>
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              material={tied}
              position-x={side * 0.035}
              scale={[0.04, 0.03, 0.015]}
            >
              <icosahedronGeometry args={[1, 0]} />
            </mesh>
          ))}
          <mesh material={tied}>
            <icosahedronGeometry args={[0.016, 0]} />
          </mesh>
        </group>
      ) : (
        <>
          <mesh material={tied} position={[0, CHEST + 0.23, 0.165]}>
            <icosahedronGeometry args={[0.022, 0]} />
          </mesh>
          <mesh material={tied} position={[0, CHEST + 0.1, FRONT + 0.008]}>
            <boxGeometry args={[0.045, 0.22, 0.012]} />
          </mesh>
        </>
      )}
      {pin && (
        <mesh material={GOLD} position={[0.1, CHEST + 0.12, FRONT + 0.012]}>
          <icosahedronGeometry args={[0.018, 0]} />
        </mesh>
      )}
    </>
  );
}

/** What the busy hand holds, kept upright, its front toward +z. */
export function RoleHeld({ look }: { look: RoleLook }) {
  switch (look) {
    case "guide":
      return <StarWand />;
    case "hacker":
      return <Megaphone />;
    case "delegate":
      return <Clipboard />;
    case "athlete":
      return <Paddle />;
    case "senator":
      return <Gavel />;
    case "tutor":
      return <Textbook />;
    case "gymgoer":
    case "rocker":
    case "skater":
      return null;
  }
}

// A little five-pointed star, its face toward +z.
const STAR = (() => {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.08 : 0.035; // points, then dips
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.025,
    bevelEnabled: false,
  });
  geometry.center();
  return geometry;
})();

/** A wand with a glowing star on top, for pointing the way. */
function StarWand() {
  return (
    <group position-z={0.03}>
      <mesh material={WHITE} position-y={0.1}>
        <cylinderGeometry args={[0.012, 0.012, 0.32, 5]} />
      </mesh>
      <mesh geometry={STAR} material={STAR_GLOW} position-y={0.3} />
    </group>
  );
}

/** For getting the word out: held by its handle, aimed ahead. */
function Megaphone() {
  return (
    <group position-z={0.03}>
      <mesh material={DARK} position-y={0.03}>
        <boxGeometry args={[0.03, 0.1, 0.04]} />
      </mesh>
      {/* The horn, wide end forward, with a blue band round it. */}
      <group position-y={0.1} rotation-x={Math.PI / 2}>
        <mesh material={WHITE} position-y={0.06}>
          <cylinderGeometry args={[0.085, 0.03, 0.22, 12]} />
        </mesh>
        <mesh material={HACK_BLUE} position-y={0.15}>
          <cylinderGeometry args={[0.09, 0.09, 0.035, 12]} />
        </mesh>
        <mesh material={DARK} position-y={0.169}>
          <cylinderGeometry args={[0.075, 0.075, 0.004, 12]} />
        </mesh>
        <mesh material={DARK} position-y={-0.07}>
          <cylinderGeometry args={[0.03, 0.025, 0.05, 8]} />
        </mesh>
      </group>
    </group>
  );
}

/** A clipboard with notes on it. */
function Clipboard() {
  return (
    <group position={[0, 0.06, 0.06]}>
      <mesh material={paint("#b07a45")}>
        <boxGeometry args={[0.16, 0.22, 0.014]} />
      </mesh>
      <mesh material={WHITE} position={[0, -0.01, 0.009]}>
        <boxGeometry args={[0.13, 0.17, 0.004]} />
      </mesh>
      {[0.04, 0.0, -0.04, -0.08].map((y) => (
        <mesh key={y} material={METAL} position={[0, y, 0.012]}>
          <boxGeometry args={[0.09, 0.008, 0.002]} />
        </mesh>
      ))}
      <mesh material={IRON} position={[0, 0.105, 0.012]}>
        <boxGeometry args={[0.06, 0.03, 0.02]} />
      </mesh>
    </group>
  );
}

/** A pickleball paddle, held by the grip, face forward. */
function Paddle() {
  return (
    <group position-z={0.03}>
      <mesh material={DARK} position-y={0.02}>
        <cylinderGeometry args={[0.022, 0.022, 0.13, 6]} />
      </mesh>
      <mesh
        material={paint("#2a7de1")}
        position-y={0.2}
        rotation-x={Math.PI / 2}
        scale={[1, 1, 1.25]}
      >
        <cylinderGeometry args={[0.09, 0.09, 0.018, 14]} />
      </mesh>
    </group>
  );
}

/** A gavel, held by the handle, head up. */
function Gavel() {
  return (
    <group position-z={0.03}>
      <mesh material={paint("#b07a45")} position-y={0.06}>
        <cylinderGeometry args={[0.018, 0.018, 0.22, 6]} />
      </mesh>
      <group position-y={0.19} rotation-z={Math.PI / 2}>
        <mesh material={TIMBER}>
          <cylinderGeometry args={[0.045, 0.045, 0.15, 10]} />
        </mesh>
        {[-0.05, 0.05].map((y) => (
          <mesh key={y} material={GOLD} position-y={y}>
            <cylinderGeometry args={[0.048, 0.048, 0.015, 10]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** A thick textbook, held upright, its cover facing out. */
function Textbook() {
  return (
    <group position-z={0.05}>
      <mesh material={COVER} position-y={0.08}>
        <boxGeometry args={[0.2, 0.26, 0.07]} />
      </mesh>
      {/* The pages, showing along the edge. */}
      <mesh material={WHITE} position={[0.012, 0.08, 0]}>
        <boxGeometry args={[0.19, 0.24, 0.072]} />
      </mesh>
    </group>
  );
}
