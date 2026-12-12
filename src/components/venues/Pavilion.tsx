import type { Planet } from "../../data/planets";
import { PAVILION, PAVILION_COLUMNS } from "../../data/venues";
import type { Placement } from "../../utils/placement";
import { GOLD, paint } from "../landmarks/materials";
import { Stool } from "./HackTent";
import { RoundDeck, Steps } from "./parts";
import { useRoofPaints } from "./useRoofPaints";

const MARBLE = paint("#ece6da");
const PAPER = paint("#fbfbf6");
const TABLE = paint("#7a4b2a");
const RING = 2.2; // the columns' circle

type Props = { planet: Planet; spot: Placement };

/**
 * CCSG: a round council pavilion of white columns under a blue
 * dome, with delegates around a table, talking it over. The gap in
 * the columns at +z is the way in.
 */
export function Pavilion({ planet, spot }: Props) {
  const top = PAVILION.column;
  const [dome, trim] = useRoofPaints(
    planet,
    spot,
    ["#2f5fa8", "#ece6da"],
    (x, y, z) => Math.hypot(x, z) < PAVILION.radius + 0.3 && y < top,
  );
  return (
    <group>
      <RoundDeck radius={PAVILION.radius} floor={PAVILION.floor} top={MARBLE} />
      <Steps z={PAVILION.radius - 0.1} floor={PAVILION.floor} />
      <group position-y={PAVILION.floor}>
        {PAVILION_COLUMNS.map((a) => (
          <group
            key={a}
            position={[Math.sin(a) * RING, 0, Math.cos(a) * RING]}
          >
            <mesh material={MARBLE} position-y={top / 2}>
              <cylinderGeometry args={[0.15, 0.18, top, 10]} />
            </mesh>
            <mesh material={MARBLE} position-y={top - 0.06}>
              <boxGeometry args={[0.42, 0.12, 0.42]} />
            </mesh>
            <mesh material={MARBLE} position-y={0.06}>
              <boxGeometry args={[0.42, 0.12, 0.42]} />
            </mesh>
          </group>
        ))}
        {/* A band of stone round the top, then the dome. */}
        <mesh material={trim} position-y={top + 0.15}>
          <cylinderGeometry args={[RING + 0.35, RING + 0.35, 0.3, 24, 1, true]} />
        </mesh>
        <mesh material={trim} position-y={top + 0.3}>
          <cylinderGeometry args={[RING + 0.4, RING + 0.4, 0.06, 24]} />
        </mesh>
        <mesh material={dome} position-y={top + 0.3} scale={[1, 0.6, 1]}>
          <sphereGeometry args={[RING + 0.2, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <mesh material={GOLD} position-y={top + 1.85}>
          <icosahedronGeometry args={[0.14, 0]} />
        </mesh>

        {/* The round table, papers on it, and stools round it. */}
        <group position-z={-0.4}>
          <mesh material={TABLE} position-y={0.69}>
            <cylinderGeometry args={[0.65, 0.65, 0.06, 16]} />
          </mesh>
          <mesh material={TABLE} position-y={0.33}>
            <cylinderGeometry args={[0.07, 0.15, 0.66, 8]} />
          </mesh>
          {[
            [-0.35, 0.1, 0.3],
            [0.3, -0.2, -0.4],
            [0.05, 0.3, 1.2],
          ].map(([x, z, turn]) => (
            <mesh
              key={turn}
              material={PAPER}
              position={[x, 0.725, z]}
              rotation-y={turn}
            >
              <boxGeometry args={[0.22, 0.01, 0.3]} />
            </mesh>
          ))}
        </group>
        <Stool x={-1.1} z={-0.45} />
        <Stool x={1.1} z={-0.45} />
        <Stool x={0} z={-1.45} />
      </group>
    </group>
  );
}
