import { paint } from "./materials";

const YELLOW = paint("#ffd23f");
const LEATHER = paint("#8a4b25");
const LACES = paint("#ffffff");
const TEE = paint("#ff8a3d");

/** A plain yellow football goalpost, with a ball on a kicking tee. */
export function Goalpost() {
  return (
    <group>
      {/* The base post reaches below the ground, so it never floats
          on a slope. A short arm reaches forward to the crossbar. */}
      <mesh material={YELLOW} position={[0, 0.35, -0.5]}>
        <cylinderGeometry args={[0.1, 0.12, 2.7, 8]} />
      </mesh>
      <mesh
        material={YELLOW}
        position={[0, 1.7, -0.25]}
        rotation-x={Math.PI / 2}
      >
        <cylinderGeometry args={[0.09, 0.09, 0.6, 8]} />
      </mesh>
      <mesh material={YELLOW} position-y={1.7} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.09, 0.09, 2.7, 8]} />
      </mesh>
      {[-1.3, 1.3].map((x) => (
        <mesh key={x} material={YELLOW} position={[x, 2.8, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 2.2, 8]} />
        </mesh>
      ))}

      {/* The ball on its tee, out in front. The tee reaches below
          the ground too. */}
      <group position={[0, 0, 1.4]}>
        <mesh material={TEE} position-y={-0.2}>
          <cylinderGeometry args={[0.05, 0.16, 0.8, 6]} />
        </mesh>
        <group position-y={0.42} rotation-x={-0.5}>
          <mesh material={LEATHER} scale={[0.22, 0.22, 0.36]}>
            <icosahedronGeometry args={[1, 1]} />
          </mesh>
          <mesh material={LACES} position-y={0.21}>
            <boxGeometry args={[0.04, 0.03, 0.2]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
