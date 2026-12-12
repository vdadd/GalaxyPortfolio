import { IRON, paint } from "./landmarks/materials";

const RED = paint("#d64b3f");
const PICKGUARD = paint("#f4f4f4");
const MAPLE = paint("#e3a95c");
const STICK = paint("#e8c48a");

/**
 * An electric guitar, its body round the middle and its neck out
 * along +x, the strings toward +z.
 */
export function ElectricGuitar() {
  return (
    <group>
      <mesh material={RED} position-x={-0.08} scale={[0.17, 0.14, 0.05]}>
        <icosahedronGeometry args={[1, 1]} />
      </mesh>
      <mesh
        material={RED}
        position={[0.04, 0.03, 0]}
        scale={[0.11, 0.1, 0.045]}
      >
        <icosahedronGeometry args={[1, 1]} />
      </mesh>
      <mesh material={PICKGUARD} position={[-0.06, -0.02, 0.045]}>
        <boxGeometry args={[0.13, 0.08, 0.01]} />
      </mesh>
      <mesh material={MAPLE} position={[0.33, 0.02, 0.01]}>
        <boxGeometry args={[0.5, 0.045, 0.03]} />
      </mesh>
      <mesh material={IRON} position={[0.63, 0.03, 0.01]}>
        <boxGeometry args={[0.11, 0.065, 0.025]} />
      </mesh>
    </group>
  );
}

/** A drumstick, held at one end, pointing ahead and a bit down. */
export function Drumstick() {
  return (
    <group rotation-x={Math.PI / 2 + 0.6}>
      <mesh material={STICK} position-y={0.14}>
        <cylinderGeometry args={[0.01, 0.014, 0.36, 5]} />
      </mesh>
    </group>
  );
}
