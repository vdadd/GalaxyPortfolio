import { ArchedDoor, Board, RoundWindow } from "./parts";
import { GOLD, PLASTER, STONE, TIMBER, WOOD, paint } from "./materials";

type HutProps = {
  roof: string; // roof color
  size?: number; // 1 = full size
  sign?: string[]; // words for a board out front
  flag?: string; // color of a little flag on the roof tip
};

// Wall posts all the way around, except at the front (angle 0),
// where the door is. Angles are in radians.
const POSTS = [0.7, 1.6, 2.5, 3.4, 4.3, 5.2];

/** A round storybook hut: stone base, cream walls, cone roof. */
export function Hut({ roof, size = 1, sign, flag }: HutProps) {
  return (
    <group scale={size}>
      {/* Stone base. It reaches well below the ground, so a slope
          never leaves a gap under the hut. */}
      <mesh material={STONE} position-y={-0.6}>
        <cylinderGeometry args={[1.55, 1.7, 1.8, 10]} />
      </mesh>
      <mesh material={PLASTER} position-y={1.1}>
        <cylinderGeometry args={[1.3, 1.3, 1.6, 10]} />
      </mesh>
      {/* A timber band under the roof, and posts around the wall. */}
      <mesh material={TIMBER} position-y={1.85}>
        <cylinderGeometry args={[1.36, 1.36, 0.16, 10]} />
      </mesh>
      {POSTS.map((a) => (
        <mesh
          key={a}
          material={TIMBER}
          position={[Math.sin(a) * 1.31, 1.1, Math.cos(a) * 1.31]}
          rotation-y={a}
        >
          <boxGeometry args={[0.14, 1.6, 0.08]} />
        </mesh>
      ))}
      <mesh material={paint(roof)} position-y={2.7}>
        <coneGeometry args={[1.85, 1.7, 10]} />
      </mesh>
      <mesh material={GOLD} position-y={3.6}>
        <icosahedronGeometry args={[0.13, 0]} />
      </mesh>
      {flag && (
        <group position-y={3.6}>
          <mesh material={TIMBER} position-y={0.45}>
            <cylinderGeometry args={[0.03, 0.03, 0.9, 5]} />
          </mesh>
          <mesh material={paint(flag)} position={[0.25, 0.75, 0]}>
            <boxGeometry args={[0.5, 0.3, 0.03]} />
          </mesh>
        </group>
      )}
      <ArchedDoor position={[0, 0.3, 1.27]} />
      {/* A window on the right, turned to face out from the wall. */}
      <group rotation-y={1.15}>
        <RoundWindow position={[0, 1.25, 1.31]} radius={0.24} />
      </group>
      {sign && (
        <group position={[1.75, 0, 1.75]} rotation-y={-0.3}>
          {/* The post reaches below ground too, for the same reason
              as the base. */}
          <mesh material={TIMBER} position-y={0.2}>
            <boxGeometry args={[0.14, 2.4, 0.14]} />
          </mesh>
          <Board
            lines={sign}
            width={1.7}
            height={0.9}
            position={[0, 1.5, 0.1]}
          />
        </group>
      )}
      {/* A wooden step up to the door. */}
      <mesh material={WOOD} position={[0, 0.2, 1.62]}>
        <boxGeometry args={[0.9, 0.2, 0.4]} />
      </mesh>
    </group>
  );
}
