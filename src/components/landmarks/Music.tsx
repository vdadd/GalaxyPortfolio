import { GOLD, IRON, WOOD, paint } from "./materials";

const BODY = paint("#e0703a"); // warm orange guitar body
const NECK = paint("#7a4a26");
const GRILLE = paint("#5a4f55"); // the amp's speaker cloth
const KNOB = paint("#f2f2f2");

/** A guitar on a stand, next to a little amp, on a wooden stage. */
export function Music() {
  return (
    <group>
      {/* The stage reaches below the ground on any slope. */}
      <mesh material={WOOD} position-y={-0.65}>
        <boxGeometry args={[3.2, 1.6, 2.2]} />
      </mesh>

      {/* The guitar, leaning back a little. Its body is two squashed
          balls: a big one at the bottom, a smaller one above. */}
      <group position={[-0.55, 0.15, 0]} rotation-x={-0.15}>
        <mesh
          material={BODY}
          position-y={0.85}
          scale={[0.62, 0.62, 0.2]}
        >
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
        <mesh
          material={BODY}
          position-y={1.55}
          scale={[0.48, 0.48, 0.17]}
        >
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
        <mesh
          material={IRON}
          position={[0, 1.22, 0.17]}
          rotation-x={Math.PI / 2}
        >
          <cylinderGeometry args={[0.16, 0.16, 0.04, 10]} />
        </mesh>
        <mesh material={IRON} position={[0, 0.65, 0.19]}>
          <boxGeometry args={[0.32, 0.06, 0.04]} />
        </mesh>
        <mesh material={NECK} position={[0, 2.6, 0.05]}>
          <boxGeometry args={[0.16, 1.4, 0.1]} />
        </mesh>
        <mesh material={NECK} position={[0, 3.45, 0.05]}>
          <boxGeometry args={[0.26, 0.4, 0.08]} />
        </mesh>
        {[-1, 1].flatMap((side) =>
          [3.35, 3.55].map((y) => (
            <mesh
              key={`${side},${y}`}
              material={GOLD}
              position={[side * 0.16, y, 0.05]}
            >
              <icosahedronGeometry args={[0.04, 0]} />
            </mesh>
          )),
        )}
      </group>
      {/* The stand: a cradle under the guitar, two legs behind it. */}
      <mesh material={IRON} position={[-0.55, 0.32, 0.12]}>
        <boxGeometry args={[0.7, 0.06, 0.3]} />
      </mesh>
      {[-0.25, 0.25].map((x) => (
        <mesh
          key={x}
          material={IRON}
          position={[-0.55 + x, 0.8, -0.32]}
          rotation-x={0.3}
        >
          <boxGeometry args={[0.05, 1.3, 0.05]} />
        </mesh>
      ))}

      {/* The amp: a dark box with a cloth front, a gold control strip,
          knobs, and a handle. */}
      <group position={[0.9, 0.15, -0.1]} rotation-y={-0.25}>
        <mesh material={IRON} position-y={0.5}>
          <boxGeometry args={[1.2, 1, 0.7]} />
        </mesh>
        <mesh material={GRILLE} position={[0, 0.42, 0.36]}>
          <boxGeometry args={[1, 0.6, 0.02]} />
        </mesh>
        <mesh material={GOLD} position={[0, 0.86, 0.36]}>
          <boxGeometry args={[1.05, 0.14, 0.02]} />
        </mesh>
        {[-0.3, -0.1, 0.1, 0.3].map((x) => (
          <mesh
            key={x}
            material={KNOB}
            position={[x, 0.86, 0.39]}
            rotation-x={Math.PI / 2}
          >
            <cylinderGeometry args={[0.035, 0.035, 0.05, 6]} />
          </mesh>
        ))}
        <mesh material={IRON} position-y={1.04}>
          <boxGeometry args={[0.4, 0.06, 0.1]} />
        </mesh>
      </group>
    </group>
  );
}
