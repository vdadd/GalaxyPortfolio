import {
  ArchedDoor,
  FlowerBox,
  GableRoof,
  RoundWindow,
  Smoke,
} from "./parts";
import { PLASTER, STONE, THATCH, TIMBER } from "./materials";

// Where the cottage's corners are (x, z).
const CORNERS = [
  [-1.6, -1.3],
  [1.6, -1.3],
  [-1.6, 1.3],
  [1.6, 1.3],
];

/**
 * The About Me cottage: timber-framed cream walls, a steep straw
 * roof, round windows with flower boxes, and a smoking chimney.
 */
export function Cottage() {
  return (
    <group>
      {/* Stone base, reaching below the ground on any slope. */}
      <mesh material={STONE} position-y={-0.6}>
        <boxGeometry args={[3.8, 1.8, 3.2]} />
      </mesh>
      <mesh material={PLASTER} position-y={1.3}>
        <boxGeometry args={[3.2, 2, 2.6]} />
      </mesh>

      {/* The timber frame: corner posts, beams along the bottom and
          top of the front and back, posts beside the door, and
          crossed braces on both ends. */}
      {CORNERS.map(([x, z]) => (
        <mesh
          key={`${x},${z}`}
          material={TIMBER}
          position={[x, 1.3, z]}
        >
          <boxGeometry args={[0.2, 2, 0.2]} />
        </mesh>
      ))}
      {[0.4, 2.2].flatMap((y) =>
        [1.31, -1.31].map((z) => (
          <mesh
            key={`${y},${z}`}
            material={TIMBER}
            position={[0, y, z]}
          >
            <boxGeometry args={[3.2, 0.16, 0.06]} />
          </mesh>
        )),
      )}
      {[-0.55, 0.55].map((x) => (
        <mesh key={x} material={TIMBER} position={[x, 1.3, 1.31]}>
          <boxGeometry args={[0.14, 1.8, 0.06]} />
        </mesh>
      ))}
      {[1.61, -1.61].flatMap((x) =>
        [0.7, -0.7].map((lean) => (
          <mesh
            key={`${x},${lean}`}
            material={TIMBER}
            position={[x, 1.3, 0]}
            rotation-x={lean}
          >
            <boxGeometry args={[0.06, 2.2, 0.14]} />
          </mesh>
        )),
      )}

      <GableRoof
        width={3.2}
        depth={2.6}
        rise={1.6}
        base={2.3}
        material={THATCH}
      />
      {/* Attic windows, one in each end wall's triangle. */}
      {[1, -1].map((side) => (
        <group key={side} rotation-y={(side * Math.PI) / 2}>
          <RoundWindow position={[0, 2.85, 1.62]} radius={0.22} />
        </group>
      ))}
      {/* A chimney poking through the back of the roof. */}
      <mesh material={STONE} position={[1, 3.3, -0.6]}>
        <boxGeometry args={[0.55, 2.2, 0.55]} />
      </mesh>
      <Smoke position={[1, 4.5, -0.6]} />

      <ArchedDoor position={[0, 0.3, 1.32]} />
      <RoundWindow position={[-1.05, 1.5, 1.33]} />
      <RoundWindow position={[1.05, 1.5, 1.33]} />
      <FlowerBox position={[-1.05, 1.05, 1.42]} />
      <FlowerBox position={[1.05, 1.05, 1.42]} />
    </group>
  );
}
