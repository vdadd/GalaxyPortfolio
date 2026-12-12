import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Mesh } from "three";
import type { Planet } from "../../data/planets";
import {
  COURT,
  COURT_TOP,
  GAZEBO,
  GAZEBO_POSTS,
  POST_RING,
  gazeboRails,
} from "../../data/venues";
import type { Placement } from "../../utils/placement";
import { GOLD, METAL, STONE, WOOD, paint } from "../landmarks/materials";
import { ballAt } from "../activity";
import { RoundDeck, Steps } from "./parts";
import { useRoofPaints } from "./useRoofPaints";

const WHITE = paint("#f6f6f2");
const OUTSIDE = paint("#4fae6b"); // round the court
const INSIDE = paint("#3d78c9"); // the court itself
const NET = paint("#26262c");
const BALL = paint("#e9f03a");
const [CX, CZ] = COURT.half;
// The no-volley zone ("the kitchen") reaches this far from the net.
const KITCHEN = 0.7;
const LINE = 0.04;

type Props = { planet: Planet; spot: Placement };

/**
 * The Pickleball Club: a white gazebo to hang out in, and a court
 * beside it where two players keep a rally going. The gazebo's way
 * in faces +z.
 */
export function PickleballPark({ planet, spot }: Props) {
  const [roof] = useRoofPaints(
    planet,
    spot,
    ["#4fae6b"],
    (x, y, z) =>
      Math.hypot(x - GAZEBO.x, z) < GAZEBO.radius + 0.3 && y < GAZEBO.post,
  );
  return (
    <group>
      {/* The gazebo: eight posts, a railing, an eight-sided roof. */}
      <RoundDeck
        x={GAZEBO.x}
        radius={GAZEBO.radius}
        floor={GAZEBO.floor}
        top={WOOD}
        sides={8}
      />
      <Steps x={GAZEBO.x} z={GAZEBO.radius - 0.1} floor={GAZEBO.floor} width={1.2} />
      <group position-y={GAZEBO.floor}>
        {GAZEBO_POSTS.map((a) => (
          <mesh
            key={a}
            material={WHITE}
            position={[
              GAZEBO.x + Math.sin(a) * POST_RING,
              GAZEBO.post / 2,
              Math.cos(a) * POST_RING,
            ]}
          >
            <cylinderGeometry args={[0.08, 0.08, GAZEBO.post, 6]} />
          </mesh>
        ))}
        {gazeboRails().map((rail) => (
          <group
            key={rail.turn}
            position={[rail.at[0], 0, rail.at[1]]}
            rotation-y={rail.turn}
          >
            {[0.82, 0.35].map((y) => (
              <mesh key={y} material={WHITE} position-y={y}>
                <boxGeometry args={[rail.length, 0.06, 0.07]} />
              </mesh>
            ))}
            {[-0.3, 0, 0.3].map((x) => (
              <mesh key={x} material={WHITE} position={[x, 0.58, 0]}>
                <boxGeometry args={[0.04, 0.48, 0.04]} />
              </mesh>
            ))}
          </group>
        ))}
        <mesh material={roof} position={[GAZEBO.x, GAZEBO.post + 0.55, 0]}>
          <coneGeometry args={[GAZEBO.radius + 0.45, 1.1, 8, 1, false, Math.PI / 8]} />
        </mesh>
        <mesh material={GOLD} position={[GAZEBO.x, GAZEBO.post + 1.2, 0]}>
          <icosahedronGeometry args={[0.1, 0]} />
        </mesh>
      </group>

      <Court />
    </group>
  );
}

/** The court: lines, a net across the middle, and a ball in play. */
function Court() {
  const ball = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (ball.current) ballAt(clock.elapsedTime, ball.current.position);
  });
  const y = COURT_TOP;
  // Lines: [x, z, width, depth], from the court's middle.
  const lines: [number, number, number, number][] = [
    [-CX, 0, LINE, CZ * 2], // the sidelines
    [CX, 0, LINE, CZ * 2],
    [0, -CZ, CX * 2, LINE], // the baselines
    [0, CZ, CX * 2, LINE],
    [0, -KITCHEN, CX * 2, LINE], // the kitchen lines
    [0, KITCHEN, CX * 2, LINE],
    // The center lines, from the kitchen back to each baseline.
    [0, -(CZ + KITCHEN) / 2, LINE, CZ - KITCHEN],
    [0, (CZ + KITCHEN) / 2, LINE, CZ - KITCHEN],
  ];
  return (
    <group position-x={COURT.x}>
      <mesh material={STONE} position-y={y - 0.9}>
        <boxGeometry args={[CX * 2 + 0.5, 1.8, CZ * 2 + 0.5]} />
      </mesh>
      <mesh material={OUTSIDE} position-y={y - 0.02}>
        <boxGeometry args={[CX * 2 + 0.4, 0.04, CZ * 2 + 0.4]} />
      </mesh>
      <mesh material={INSIDE} position-y={y - 0.005}>
        <boxGeometry args={[CX * 2, 0.02, CZ * 2]} />
      </mesh>
      {lines.map(([x, z, w, d]) => (
        <mesh key={`${x},${z},${w}`} material={WHITE} position={[x, y + 0.008, z]}>
          <boxGeometry args={[w, 0.005, d]} />
        </mesh>
      ))}
      {/* The net, on a post each side, with white tape along the top. */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          material={METAL}
          position={[side * (CX + 0.15), y + COURT.net / 2 + 0.03, 0]}
        >
          <cylinderGeometry args={[0.035, 0.035, COURT.net + 0.06, 6]} />
        </mesh>
      ))}
      <mesh material={NET} position-y={y + COURT.net / 2 + 0.05}>
        <boxGeometry args={[CX * 2 + 0.3, COURT.net - 0.1, 0.015]} />
      </mesh>
      <mesh material={WHITE} position-y={y + COURT.net}>
        <boxGeometry args={[CX * 2 + 0.3, 0.06, 0.025]} />
      </mesh>
      {/* The ball is worked out in the venue's space: undo the shift. */}
      <group position={[-COURT.x, y, 0]}>
        <mesh ref={ball} material={BALL}>
          <icosahedronGeometry args={[0.06, 1]} />
        </mesh>
      </group>
    </group>
  );
}
