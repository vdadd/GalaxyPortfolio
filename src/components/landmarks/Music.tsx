import { GOLD, IRON, WOOD, paint } from "./materials";

const TOP = paint("#e3a95c"); // the guitar's light wooden face
const SIDES = paint("#9a5a2e"); // and its darker sides and neck
const GRILLE = paint("#5a4f55"); // the amp's speaker cloth
const KNOB = paint("#f2f2f2");
const RUG = paint("#c9724f");
const VINYL = paint("#1f1f24");
const SLEEVES = ["#ff8fb1", "#5cc8ff", "#ffd34d", "#9b7be0", "#5fcf8a"];

type Vec3 = [number, number, number];

/**
 * Inside the music den: an acoustic guitar on its stand, a little
 * amp, a record player, and records on a shelf and the wall.
 * Standing on the floor at y = 0, the open front toward +z.
 */
export function MusicRoom() {
  return (
    <group>
      <mesh material={RUG} position={[0, 0.01, 0.3]}>
        <cylinderGeometry args={[1.1, 1.1, 0.02, 20]} />
      </mesh>
      <group position={[1.15, 0, -1.15]} rotation-y={-0.4}>
        <Guitar />
      </group>
      <Amp position={[1.65, 0, -0.3]} />
      <RecordPlayer position={[-0.1, 0, -1.4]} />
      <Records />
    </group>
  );
}

/** An acoustic guitar leaning back in a stand. */
function Guitar() {
  return (
    <group>
      <group position-y={0.15} rotation-x={-0.15}>
        {/* The body: a big round bout, a smaller one above. */}
        <mesh
          material={SIDES}
          position-y={0.2}
          scale={[0.2, 0.2, 0.07]}
        >
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
        <mesh
          material={SIDES}
          position-y={0.43}
          scale={[0.15, 0.15, 0.06]}
        >
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
        {/* Its face, the sound hole and the bridge. */}
        <mesh
          material={TOP}
          position={[0, 0.27, 0.035]}
          scale={[0.17, 0.25, 0.04]}
        >
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
        <mesh
          material={VINYL}
          position={[0, 0.32, 0.075]}
          rotation-x={Math.PI / 2}
        >
          <cylinderGeometry args={[0.05, 0.05, 0.01, 10]} />
        </mesh>
        <mesh material={SIDES} position={[0, 0.15, 0.075]}>
          <boxGeometry args={[0.12, 0.025, 0.015]} />
        </mesh>
        {/* The neck and the head, with tuning pegs. */}
        <mesh material={SIDES} position={[0, 0.78, 0.02]}>
          <boxGeometry args={[0.055, 0.5, 0.03]} />
        </mesh>
        <mesh material={SIDES} position={[0, 1.08, 0.02]}>
          <boxGeometry args={[0.09, 0.13, 0.025]} />
        </mesh>
        {[-1, 1].flatMap((side) =>
          [1.04, 1.12].map((y) => (
            <mesh
              key={`${side},${y}`}
              material={GOLD}
              position={[side * 0.055, y, 0.02]}
            >
              <icosahedronGeometry args={[0.014, 0]} />
            </mesh>
          )),
        )}
      </group>
      {/* The stand: a cradle under it, two legs behind. */}
      <mesh material={IRON} position={[0, 0.14, 0.04]}>
        <boxGeometry args={[0.3, 0.03, 0.12]} />
      </mesh>
      {[-0.1, 0.1].map((x) => (
        <mesh
          key={x}
          material={IRON}
          position={[x, 0.32, -0.12]}
          rotation-x={0.3}
        >
          <boxGeometry args={[0.025, 0.65, 0.025]} />
        </mesh>
      ))}
    </group>
  );
}

/** A small practice amp, turned to face into the room. */
function Amp({ position }: { position: Vec3 }) {
  return (
    <group position={position} rotation-y={-0.5}>
      <mesh material={IRON} position-y={0.25}>
        <boxGeometry args={[0.55, 0.5, 0.3]} />
      </mesh>
      <mesh material={GRILLE} position={[0, 0.21, 0.155]}>
        <boxGeometry args={[0.46, 0.3, 0.01]} />
      </mesh>
      <mesh material={GOLD} position={[0, 0.43, 0.155]}>
        <boxGeometry args={[0.48, 0.07, 0.01]} />
      </mesh>
      {[-0.12, 0, 0.12].map((x) => (
        <mesh
          key={x}
          material={KNOB}
          position={[x, 0.43, 0.17]}
          rotation-x={Math.PI / 2}
        >
          <cylinderGeometry args={[0.018, 0.018, 0.03, 6]} />
        </mesh>
      ))}
    </group>
  );
}

/** A record player on a low wooden cabinet. */
function RecordPlayer({ position }: { position: Vec3 }) {
  return (
    <group position={position}>
      <mesh material={WOOD} position-y={0.3}>
        <boxGeometry args={[0.9, 0.6, 0.42]} />
      </mesh>
      <mesh material={IRON} position-y={0.63}>
        <boxGeometry args={[0.55, 0.06, 0.38]} />
      </mesh>
      <mesh material={VINYL} position={[-0.06, 0.67, 0]}>
        <cylinderGeometry args={[0.15, 0.15, 0.015, 16]} />
      </mesh>
      <mesh material={paint(SLEEVES[0])} position={[-0.06, 0.68, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.01, 10]} />
      </mesh>
      {/* The arm, reaching in from the corner. */}
      <mesh
        material={paint("#d9d9de")}
        position={[0.15, 0.69, -0.04]}
        rotation-y={0.5}
      >
        <boxGeometry args={[0.02, 0.015, 0.24]} />
      </mesh>
    </group>
  );
}

/**
 * Records on a shelf on the back wall, standing on their edges,
 * and two hung face out above it.
 */
function Records() {
  const wall = -1.64; // the back wall's inside face
  return (
    <group position={[-1.2, 0, wall]}>
      <mesh material={WOOD} position={[0, 1.3, 0.14]}>
        <boxGeometry args={[1.2, 0.05, 0.28]} />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => (
        <mesh
          key={i}
          material={paint(SLEEVES[i % SLEEVES.length])}
          position={[-0.45 + i * 0.07, 1.47, 0.14]}
          rotation-z={i === 8 ? -0.25 : 0}
        >
          <boxGeometry args={[0.025, 0.28, 0.26]} />
        </mesh>
      ))}
      {[-0.3, 0.3].map((x, i) => (
        <group key={x} position={[x, 1.9, 0.02]}>
          <mesh material={paint(SLEEVES[i + 2])}>
            <boxGeometry args={[0.34, 0.34, 0.02]} />
          </mesh>
          {/* The record, peeking out from behind its sleeve. */}
          <mesh
            material={VINYL}
            position={[0.12, 0, -0.015]}
            rotation-x={Math.PI / 2}
          >
            <cylinderGeometry args={[0.15, 0.15, 0.01, 14]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
