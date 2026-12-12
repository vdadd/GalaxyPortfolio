import { IRON, METAL, paint } from "./landmarks/materials";

const RED_PLATE = paint("#d64b3f");
const BLUE_PLATE = paint("#3d6fd6");

/** A little dumbbell, its handle along x. */
export function Dumbbell({ size = 1 }: { size?: number }) {
  return (
    <group scale={size} rotation-z={Math.PI / 2}>
      <mesh material={METAL}>
        <cylinderGeometry args={[0.02, 0.02, 0.22, 5]} />
      </mesh>
      {[-0.13, 0.13].map((y) => (
        <mesh key={y} material={IRON} position-y={y}>
          <cylinderGeometry args={[0.065, 0.065, 0.08, 6]} />
        </mesh>
      ))}
    </group>
  );
}

/** A loaded barbell, its bar along x: red plates and blue ones. */
export function Barbell() {
  return (
    <group rotation-z={Math.PI / 2}>
      <mesh material={METAL}>
        <cylinderGeometry args={[0.025, 0.025, 1.5, 6]} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh material={RED_PLATE} position-y={side * 0.55}>
            <cylinderGeometry args={[0.2, 0.2, 0.06, 12]} />
          </mesh>
          <mesh material={BLUE_PLATE} position-y={side * 0.62}>
            <cylinderGeometry args={[0.14, 0.14, 0.06, 12]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
