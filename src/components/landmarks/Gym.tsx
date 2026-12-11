import { IRON, METAL, TIMBER, paint } from "./materials";

const MAT = paint("#3c3a42"); // rubber gym floor
const PAD = paint("#d64b3f"); // bench padding
const RED_PLATE = paint("#d64b3f");
const BLUE_PLATE = paint("#3d6fd6");

/**
 * Inside the gym den: a bench under a loaded barbell, a pull-up
 * bar (it's pull day), a dumbbell rack and a big mirror. Standing
 * on the floor at y = 0, the open front toward +z.
 */
export function GymRoom() {
  return (
    <group>
      <mesh material={MAT} position-y={0.01}>
        <boxGeometry args={[4, 0.02, 3.2]} />
      </mesh>
      <Bench />
      <PullUpBar />
      <group position={[1.75, 0, 0.35]}>
        <DumbbellRack />
      </group>
      {/* The mirror, on the back wall behind the bench. */}
      <mesh material={TIMBER} position={[0.6, 1.45, -1.62]}>
        <boxGeometry args={[1.5, 1.1, 0.04]} />
      </mesh>
      <mesh position={[0.6, 1.45, -1.595]}>
        <boxGeometry args={[1.38, 0.98, 0.01]} />
        <meshStandardMaterial
          color="#cfe8f5"
          emissive="#cfe8f5"
          emissiveIntensity={0.25}
          roughness={0.1}
          metalness={0.3}
        />
      </mesh>
    </group>
  );
}

/** A padded bench with the bar racked over its head end. */
function Bench() {
  return (
    <group position-x={0.6}>
      <mesh material={PAD} position={[0, 0.45, -0.35]}>
        <boxGeometry args={[0.32, 0.1, 1]} />
      </mesh>
      {[-0.75, 0.05].map((z) => (
        <mesh key={z} material={METAL} position={[0, 0.2, z]}>
          <boxGeometry args={[0.28, 0.4, 0.06]} />
        </mesh>
      ))}
      {[-0.55, 0.55].map((x) => (
        <mesh key={x} material={METAL} position={[x, 0.62, -0.95]}>
          <boxGeometry args={[0.07, 1.25, 0.07]} />
        </mesh>
      ))}
      <group position={[0, 1.05, -0.95]} rotation-z={Math.PI / 2}>
        <mesh material={METAL}>
          <cylinderGeometry args={[0.025, 0.025, 1.6, 6]} />
        </mesh>
        {/* Plates on both ends: big red ones, smaller blue ones. */}
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh material={RED_PLATE} position-y={side * 0.6}>
              <cylinderGeometry args={[0.22, 0.22, 0.06, 12]} />
            </mesh>
            <mesh material={BLUE_PLATE} position-y={side * 0.68}>
              <cylinderGeometry args={[0.16, 0.16, 0.06, 12]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/** Two posts and a bar, braced back to the wall. */
function PullUpBar() {
  return (
    <group position={[-1.15, 0, -1.35]}>
      {[-0.6, 0.6].map((x) => (
        <group key={x} position-x={x}>
          <mesh material={METAL} position-y={1.1}>
            <boxGeometry args={[0.08, 2.2, 0.08]} />
          </mesh>
          <mesh material={METAL} position={[0, 2.15, -0.15]}>
            <boxGeometry args={[0.06, 0.06, 0.3]} />
          </mesh>
        </group>
      ))}
      <mesh
        material={METAL}
        position-y={2.1}
        rotation-z={Math.PI / 2}
      >
        <cylinderGeometry args={[0.03, 0.03, 1.3, 6]} />
      </mesh>
    </group>
  );
}

/** A low rack along the wall, two shelves of dumbbells. */
function DumbbellRack() {
  return (
    <group>
      {[-0.5, 0.5].map((z) => (
        <mesh key={z} material={METAL} position={[0, 0.3, z]}>
          <boxGeometry args={[0.36, 0.6, 0.05]} />
        </mesh>
      ))}
      {[0.3, 0.55].map((y, shelf) => (
        <group key={y} position-y={y} rotation-z={0.2}>
          <mesh material={METAL}>
            <boxGeometry args={[0.36, 0.04, 1]} />
          </mesh>
          {[-0.3, 0, 0.3].map((z) => (
            <group
              key={z}
              position={[0, 0.07, z]}
              scale={1 - shelf * 0.2}
              rotation-z={Math.PI / 2}
            >
              <mesh material={METAL}>
                <cylinderGeometry args={[0.02, 0.02, 0.22, 5]} />
              </mesh>
              {[-0.13, 0.13].map((x) => (
                <mesh key={x} material={IRON} position-y={x}>
                  <cylinderGeometry args={[0.065, 0.065, 0.08, 6]} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}
