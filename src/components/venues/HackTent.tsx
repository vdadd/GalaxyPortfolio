import { MeshStandardMaterial } from "three";
import type { Planet } from "../../data/planets";
import { SEAT, TENT } from "../../data/venues";
import type { Placement } from "../../utils/placement";
import { Board } from "../landmarks/parts";
import { METAL, WOOD, paint } from "../landmarks/materials";
import { Deck, Steps } from "./parts";
import { useRoofPaints } from "./useRoofPaints";

const [HX, HZ] = TENT.half;
const WHITE = paint("#f4f4f4");
const DARK = paint("#2a2d36");
// The laptops' screens glow, as if code's up on them.
const SCREEN = new MeshStandardMaterial({
  color: "#7fd4ff",
  emissive: "#4fb8ff",
  emissiveIntensity: 0.7,
  flatShading: true,
});
// Stripes round the canopy, blue then white.
const STRIPES = 8;

type Props = { planet: Planet; spot: Placement };

/**
 * HackPSU: a striped tent over a long table, where hackers code
 * away on laptops, a banner on the back. Its open front is +z.
 */
export function HackTent({ planet, spot }: Props) {
  const [blue, white] = useRoofPaints(
    planet,
    spot,
    ["#3f6fd1", "#f4f4f4"],
    (x, y, z) => Math.abs(x) < HX + 0.4 && Math.abs(z) < HZ + 0.4 && y < 2.4,
  );
  return (
    <group>
      <Deck half={TENT.half} floor={TENT.floor} top={WOOD} />
      <Steps z={HZ} floor={TENT.floor} />
      <group position-y={TENT.floor}>
        {/* The poles, and the canopy on top: a cone in stripes. */}
        {[-1, 1].flatMap((x) =>
          [-1, 1].map((z) => (
            <mesh
              key={`${x},${z}`}
              material={METAL}
              position={[x * 2.15, TENT.pole / 2, z * 1.75]}
            >
              <cylinderGeometry args={[0.05, 0.05, TENT.pole, 6]} />
            </mesh>
          )),
        )}
        {Array.from({ length: STRIPES }, (_, i) => (
          <mesh
            key={i}
            material={i % 2 ? white : blue}
            position-y={TENT.pole + 0.6}
          >
            <coneGeometry
              args={[
                3.1,
                1.2,
                3,
                1,
                false,
                (i / STRIPES) * Math.PI * 2,
                (Math.PI * 2) / STRIPES,
              ]}
            />
          </mesh>
        ))}
        <mesh material={blue} position-y={TENT.pole + 1.35}>
          <coneGeometry args={[0.08, 0.35, 5]} />
        </mesh>

        {/* The banner, strung between the back poles. */}
        <Board
          lines={["HackPSU", "Penn State's largest hackathon"]}
          width={2.6}
          height={0.7}
          position={[0, 2, -1.72]}
        />

        {/* The long table, three laptops on it. */}
        <mesh material={WHITE} position={[0, 0.69, -1.25]}>
          <boxGeometry args={[3, 0.06, 0.7]} />
        </mesh>
        {[-1.4, 1.4].map((x) => (
          <mesh key={x} material={METAL} position={[x, 0.33, -1.25]}>
            <boxGeometry args={[0.05, 0.66, 0.6]} />
          </mesh>
        ))}
        {[-0.75, 0, 0.75].map((x) => (
          <group key={x} position={[x, 0.72, -1.2]}>
            <mesh material={DARK} position-y={0.01}>
              <boxGeometry args={[0.38, 0.02, 0.26]} />
            </mesh>
            <group position={[0, 0.01, -0.13]} rotation-x={-0.25}>
              <mesh material={DARK} position-y={0.13}>
                <boxGeometry args={[0.38, 0.26, 0.02]} />
              </mesh>
              <mesh material={SCREEN} position={[0, 0.13, 0.011]}>
                <boxGeometry args={[0.33, 0.21, 0.005]} />
              </mesh>
            </group>
          </group>
        ))}
        {/* Stools for the two at work. */}
        {[-0.75, 0.75].map((x) => (
          <Stool key={x} x={x} z={-0.6} />
        ))}
      </group>
    </group>
  );
}

/** A round stool, its seat at SEAT. */
export function Stool({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh material={DARK} position-y={SEAT - 0.03}>
        <cylinderGeometry args={[0.2, 0.2, 0.06, 10]} />
      </mesh>
      <mesh material={METAL} position-y={(SEAT - 0.06) / 2}>
        <cylinderGeometry args={[0.03, 0.05, SEAT - 0.06, 6]} />
      </mesh>
    </group>
  );
}
