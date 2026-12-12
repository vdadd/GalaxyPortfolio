import type { Planet } from "../../data/planets";
import { HALL, SEAT } from "../../data/venues";
import type { Placement } from "../../utils/placement";
import { Board, GableRoof } from "../landmarks/parts";
import { GOLD, TIMBER, WOOD, paint } from "../landmarks/materials";
import { Deck, Steps } from "./parts";
import { useRoofPaints } from "./useRoofPaints";

const [HX, HZ] = HALL.half;
const WALL = HALL.wall;
const MARBLE = paint("#ece6da");
const MAROON = paint("#7a2638");

type Props = { planet: Planet; spot: Placement };

/**
 * Behrend SGA: a little senate hall with columns and a pediment out
 * front. Senators sit on two rows of benches, an aisle up the
 * middle, facing the podium and its gavel. Facing +z.
 */
export function SenateHall({ planet, spot }: Props) {
  const [roof, gable] = useRoofPaints(
    planet,
    spot,
    ["#7a2638", "#ece6da"],
    (x, y, z) => Math.abs(x) < HX + 0.3 && Math.abs(z) < HZ + 0.4 && y < WALL,
  );
  return (
    <group>
      <Deck half={HALL.half} floor={HALL.floor} top={MARBLE} />
      <Steps z={HZ} floor={HALL.floor} />
      <group position-y={HALL.floor}>
        {/* The back wall, maroon, with the senate's board on it. */}
        <mesh material={MAROON} position={[0, WALL / 2, 0.08 - HZ]}>
          <boxGeometry args={[HX * 2, WALL, 0.16]} />
        </mesh>
        <Board
          lines={["SENATE", "Behrend SGA"]}
          width={1.5}
          height={0.6}
          position={[0, 1.95, 0.2 - HZ]}
        />
        {/* Columns along the front and down the sides. */}
        {[
          ...[-2.25, -1, 1, 2.25].map((x) => [x, HZ - 0.2]),
          [-2.25, -0.2],
          [2.25, -0.2],
        ].map(([x, z]) => (
          <group key={`${x},${z}`} position={[x, 0, z]}>
            <mesh material={MARBLE} position-y={WALL / 2}>
              <cylinderGeometry args={[0.15, 0.17, WALL, 10]} />
            </mesh>
            <mesh material={MARBLE} position-y={WALL - 0.06}>
              <boxGeometry args={[0.38, 0.12, 0.38]} />
            </mesh>
          </group>
        ))}
        {/* Beams round the top, under the roof. */}
        {[-1, 1].map((side) => (
          <mesh key={side} material={MARBLE} position={[side * (HX - 0.15), WALL + 0.08, 0]}>
            <boxGeometry args={[0.3, 0.16, HZ * 2]} />
          </mesh>
        ))}
        <mesh material={MARBLE} position={[0, WALL + 0.08, HZ - 0.2]}>
          <boxGeometry args={[HX * 2, 0.16, 0.3]} />
        </mesh>
        {/* The ridge runs front to back: a pediment over the front. */}
        <group rotation-y={Math.PI / 2}>
          <GableRoof
            width={HZ * 2}
            depth={HX * 2}
            rise={1.1}
            base={WALL + 0.16}
            material={roof}
            gableMaterial={gable}
          />
        </group>

        {/* The podium, with a gold seal and a gavel on top. */}
        <group position={[0, 0, -1.05]}>
          <mesh material={WOOD} position-y={0.5}>
            <boxGeometry args={[0.8, 1, 0.5]} />
          </mesh>
          <mesh material={WOOD} position={[0, 1.02, 0.03]} rotation-x={0.2}>
            <boxGeometry args={[0.86, 0.05, 0.56]} />
          </mesh>
          <mesh material={GOLD} position={[0, 0.6, 0.255]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.17, 0.17, 0.02, 14]} />
          </mesh>
          <group position={[0.2, 1.08, 0.05]} rotation-y={0.5}>
            <mesh material={TIMBER} rotation-z={Math.PI / 2}>
              <cylinderGeometry args={[0.04, 0.04, 0.16, 8]} />
            </mesh>
            <mesh material={TIMBER} position-z={0.1} rotation-x={Math.PI / 2}>
              <cylinderGeometry args={[0.012, 0.012, 0.2, 5]} />
            </mesh>
          </group>
        </group>

        {/* Two rows of benches, facing the podium. */}
        {[0.3, 1.1].flatMap((z) =>
          [-1.2, 1.2].map((x) => <Bench key={`${x},${z}`} x={x} z={z} />),
        )}
      </group>
    </group>
  );
}

/** A long bench with a back, its seat at SEAT, facing -z. */
function Bench({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh material={WOOD} position-y={SEAT - 0.03}>
        <boxGeometry args={[1.4, 0.06, 0.4]} />
      </mesh>
      <mesh material={WOOD} position={[0, SEAT + 0.24, 0.2]}>
        <boxGeometry args={[1.4, 0.36, 0.05]} />
      </mesh>
      {[-0.6, 0.6].map((dx) => (
        <mesh key={dx} material={TIMBER} position={[dx, (SEAT - 0.06) / 2, 0]}>
          <boxGeometry args={[0.06, SEAT - 0.06, 0.36]} />
        </mesh>
      ))}
    </group>
  );
}
