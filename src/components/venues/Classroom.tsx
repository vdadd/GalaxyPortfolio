import { useEffect, useMemo } from "react";
import type { Planet } from "../../data/planets";
import { CLASSROOM, SEAT } from "../../data/venues";
import type { Placement } from "../../utils/placement";
import { textTexture } from "../../utils/textTexture";
import { GableRoof } from "../landmarks/parts";
import { METAL, PLASTER, TIMBER, WOOD, paint } from "../landmarks/materials";
import { Deck, Steps } from "./parts";
import { useRoofPaints } from "./useRoofPaints";

const [HX, HZ] = CLASSROOM.half;
const WALL = CLASSROOM.wall;
const RAIL = 1.15; // top of the low side walls
const PAPER = paint("#fbfbf6");
const APPLE = paint("#d93a3a");
const BOOKS = ["#3f6fd1", "#e8a23a", "#4fae6b"].map(paint);

type Props = { planet: Planet; spot: Placement };

/**
 * The Math TA's classroom: open at the front like a den, with a
 * chalkboard of calculus on the back wall, students at their desks
 * taking notes, and the teacher's desk (with an apple). Facing +z.
 */
export function Classroom({ planet, spot }: Props) {
  const [roof, gable] = useRoofPaints(
    planet,
    spot,
    ["#e8a23a", `#${PLASTER.color.getHexString()}`],
    (x, y, z) => Math.abs(x) < HX + 0.3 && z > -HZ && z < HZ + 0.5 && y < WALL,
  );
  const board = useMemo(
    () =>
      textTexture(
        ["∫ 2x dx = x² + C", "d/dx sin x = cos x", "lim (1 + 1/n)ⁿ = e"],
        { width: 768, height: 320, background: "#2f5d46", ink: "#f4f4ee" },
      ),
    [],
  );
  useEffect(() => () => board.dispose(), [board]);

  return (
    <group>
      <Deck half={CLASSROOM.half} floor={CLASSROOM.floor} top={WOOD} />
      <Steps z={HZ} floor={CLASSROOM.floor} />
      <group position-y={CLASSROOM.floor}>
        {/* The back wall, with the chalkboard in a wooden frame. */}
        <mesh material={PLASTER} position={[0, WALL / 2, 0.08 - HZ]}>
          <boxGeometry args={[HX * 2, WALL, 0.16]} />
        </mesh>
        <mesh material={TIMBER} position={[0, 1.45, 0.18 - HZ]}>
          <boxGeometry args={[2.5, 1.15, 0.04]} />
        </mesh>
        <mesh position={[0, 1.45, 0.205 - HZ]}>
          <planeGeometry args={[2.38, 1.03]} />
          <meshStandardMaterial map={board} roughness={0.95} />
        </mesh>
        <mesh material={TIMBER} position={[0, 0.86, 0.26 - HZ]}>
          <boxGeometry args={[2.4, 0.04, 0.12]} />
        </mesh>
        {/* Low walls down the sides, and posts at the front. */}
        {[-1, 1].map((side) => (
          <group key={side} position-x={side * (HX - 0.07)}>
            <mesh material={PLASTER} position-y={RAIL / 2}>
              <boxGeometry args={[0.14, RAIL, HZ * 2]} />
            </mesh>
            <mesh material={TIMBER} position-y={RAIL + 0.04}>
              <boxGeometry args={[0.22, 0.08, HZ * 2 + 0.04]} />
            </mesh>
            {[-1, 1].map((z) => (
              <mesh
                key={z}
                material={TIMBER}
                position={[-side * 0.03, WALL / 2, z * (HZ - 0.1)]}
              >
                <boxGeometry args={[0.2, WALL, 0.2]} />
              </mesh>
            ))}
            <mesh material={TIMBER} position={[-side * 0.03, WALL - 0.1, 0]}>
              <boxGeometry args={[0.22, 0.2, HZ * 2]} />
            </mesh>
          </group>
        ))}
        <mesh material={TIMBER} position={[0, WALL - 0.1, HZ - 0.1]}>
          <boxGeometry args={[HX * 2, 0.2, 0.22]} />
        </mesh>
        <group rotation-y={Math.PI / 2}>
          <GableRoof
            width={HZ * 2}
            depth={HX * 2}
            rise={1.2}
            base={WALL}
            material={roof}
            gableMaterial={gable}
          />
        </group>

        {/* Two student desks, each with a chair and some notes. */}
        {[-0.85, 0.85].map((x) => (
          <group key={x} position-x={x}>
            <Desk z={0.3} width={0.8} depth={0.5} top={0.62} />
            <mesh material={PAPER} position={[0.05, 0.63, 0.35]} rotation-y={0.2}>
              <boxGeometry args={[0.22, 0.01, 0.3]} />
            </mesh>
            <Chair z={0.8} />
          </group>
        ))}
        {/* The teacher's desk: books, and an apple. */}
        <group position={[1.25, 0, -1.15]}>
          <Desk z={0} width={1.1} depth={0.6} top={0.75} />
          {BOOKS.map((book, i) => (
            <mesh
              key={i}
              material={book}
              position={[0.3, 0.79 + i * 0.07, -0.05]}
              rotation-y={i * 0.25}
            >
              <boxGeometry args={[0.3, 0.07, 0.22]} />
            </mesh>
          ))}
          <mesh material={APPLE} position={[-0.25, 0.83, 0.05]}>
            <icosahedronGeometry args={[0.08, 1]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

type DeskProps = { z: number; width: number; depth: number; top: number };

/** A desk on four metal legs. */
function Desk({ z, width, depth, top }: DeskProps) {
  return (
    <group position-z={z}>
      <mesh material={WOOD} position-y={top - 0.03}>
        <boxGeometry args={[width, 0.06, depth]} />
      </mesh>
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((zz) => (
          <mesh
            key={`${x},${zz}`}
            material={METAL}
            position={[x * (width / 2 - 0.05), (top - 0.06) / 2, zz * (depth / 2 - 0.05)]}
          >
            <boxGeometry args={[0.04, top - 0.06, 0.04]} />
          </mesh>
        )),
      )}
    </group>
  );
}

/** A chair facing -z (toward the board), its seat at SEAT. */
function Chair({ z }: { z: number }) {
  return (
    <group position-z={z}>
      <mesh material={WOOD} position-y={SEAT - 0.03}>
        <boxGeometry args={[0.4, 0.05, 0.38]} />
      </mesh>
      <mesh material={WOOD} position={[0, SEAT + 0.25, 0.19]}>
        <boxGeometry args={[0.4, 0.4, 0.04]} />
      </mesh>
      {[-0.17, 0.17].map((x) => (
        <mesh key={x} material={METAL} position={[x, (SEAT - 0.05) / 2, 0]}>
          <boxGeometry args={[0.03, SEAT - 0.05, 0.34]} />
        </mesh>
      ))}
    </group>
  );
}
