import { BENCH, PULLUP_BAR, RIG, YARD } from "../../data/venues";
import { BENCH_PAD } from "../activity";
import { Dumbbell } from "../GymGear";
import { IRON, METAL, paint } from "../landmarks/materials";
import { Deck, Steps } from "./parts";

const RUBBER = paint("#3c3a42"); // the gym floor
const PAD = paint("#d64b3f"); // bench padding
const PLATE = paint("#3d6fd6");

/**
 * An open-air gym on a rubber floor: a pull-up rig, a bench with
 * someone pressing, a rack of dumbbells and someone curling them.
 * The front, up the steps, faces +z.
 */
export function OutdoorGym() {
  return (
    <group>
      <Deck half={YARD.half} floor={YARD.floor} top={RUBBER} />
      <Steps z={YARD.half[1]} floor={YARD.floor} />
      <group position-y={YARD.floor}>
        {/* The pull-up rig: two posts, a bar across the top. */}
        <group position={[RIG[0], 0, RIG[1]]}>
          {[-0.65, 0.65].map((x) => (
            <mesh key={x} material={METAL} position={[x, (PULLUP_BAR + 0.1) / 2, 0]}>
              <boxGeometry args={[0.1, PULLUP_BAR + 0.1, 0.1]} />
            </mesh>
          ))}
          <mesh material={METAL} position-y={PULLUP_BAR} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.03, 0.03, 1.4, 6]} />
          </mesh>
        </group>

        {/* The bench: a padded top along z, and the rack's uprights
            past its head end. The bar's in the bencher's hands. */}
        <group position={[BENCH[0], 0, BENCH[1]]}>
          <mesh material={PAD} position={[0, BENCH_PAD - 0.05, -0.1]}>
            <boxGeometry args={[0.34, 0.1, 1.3]} />
          </mesh>
          {[-0.6, 0.4].map((z) => (
            <mesh key={z} material={METAL} position={[0, (BENCH_PAD - 0.1) / 2, z]}>
              <boxGeometry args={[0.28, BENCH_PAD - 0.1, 0.06]} />
            </mesh>
          ))}
          {[-0.55, 0.55].map((x) => (
            <group key={x} position={[x, 0, -0.85]}>
              <mesh material={METAL} position-y={0.62}>
                <boxGeometry args={[0.07, 1.25, 0.07]} />
              </mesh>
              <mesh material={METAL} position={[0, 1.05, 0.06]}>
                <boxGeometry args={[0.05, 0.05, 0.12]} />
              </mesh>
            </group>
          ))}
        </group>

        {/* A rack of dumbbells by the side, and spare plates. */}
        <group position={[2.15, 0, 0.5]}>
          {[-0.5, 0.5].map((z) => (
            <mesh key={z} material={METAL} position={[0, 0.3, z]}>
              <boxGeometry args={[0.36, 0.6, 0.05]} />
            </mesh>
          ))}
          {[0.3, 0.55].map((y) => (
            <group key={y} position-y={y} rotation-z={0.2}>
              <mesh material={METAL}>
                <boxGeometry args={[0.36, 0.04, 1]} />
              </mesh>
              {[-0.3, 0, 0.3].map((z) => (
                <group key={z} position={[0, 0.07, z]} rotation-y={Math.PI / 2}>
                  <Dumbbell />
                </group>
              ))}
            </group>
          ))}
        </group>
        {[0, 1, 2].map((i) => (
          <mesh
            key={i}
            material={i % 2 ? IRON : PLATE}
            position={[-2.05, 0.03 + i * 0.06, -0.2]}
          >
            <cylinderGeometry args={[0.24 - i * 0.03, 0.24 - i * 0.03, 0.06, 12]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
