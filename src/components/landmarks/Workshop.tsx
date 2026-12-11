import { ExtrudeGeometry, Path, Shape } from "three";
import { GableRoof, RoundWindow, Smoke, SquareWindow } from "./parts";
import {
  DOOR,
  GOLD,
  IRON,
  PLASTER,
  STONE,
  TIMBER,
  WOOD,
  paint,
} from "./materials";

const LOWER_WALLS = paint("#d8cfbf"); // pale stone
const ROOF_TILES = paint("#c9553f");

/**
 * A gear outline: the edge steps out to `outer` for each tooth and
 * back in to `inner` between teeth, with a round hole in the middle.
 */
function gearShape(teeth: number, outer: number, inner: number) {
  const shape = new Shape();
  const steps = teeth * 4;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    // Of every 4 points, the middle 2 are the tooth's flat top.
    const r = i % 4 === 1 || i % 4 === 2 ? outer : inner;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const hole = new Path();
  hole.absarc(0, 0, inner * 0.35, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return shape;
}

// Built once and shared, like the Launch Star.
const GEAR = new ExtrudeGeometry(gearShape(8, 0.5, 0.38), {
  depth: 0.12,
  bevelEnabled: true,
  bevelThickness: 0.03,
  bevelSize: 0.03,
  bevelSegments: 1,
}).center();

// Upper-floor timber: (x, z) of each corner post, and the x of each
// stud on the front and back walls.
const CORNERS = [
  [-2.45, -1.75],
  [2.45, -1.75],
  [-2.45, 1.75],
  [2.45, 1.75],
];
const STUDS = [-2, -0.45, 0.45, 2];

/**
 * The Projects workshop, built like a medieval house: a pale stone
 * ground floor, a timber-framed upper floor that juts out over it,
 * a tiled roof, a forge chimney, big double doors, a gear sign on a
 * bracket, and an anvil and workbench in the yard.
 */
export function Workshop() {
  return (
    <group>
      {/* Stone base with a yard out front. It reaches below the
          ground on any slope. */}
      <mesh material={STONE} position={[0, -0.6, 0.6]}>
        <boxGeometry args={[5.6, 1.8, 5]} />
      </mesh>
      <mesh material={LOWER_WALLS} position-y={1.25}>
        <boxGeometry args={[4.6, 1.9, 3.2]} />
      </mesh>
      {/* The upper floor is a bit bigger than the lower one. Beam
          ends poke out under the overhang at the front. */}
      <mesh material={PLASTER} position-y={3}>
        <boxGeometry args={[4.9, 1.6, 3.5]} />
      </mesh>
      {[-2, -1, 0, 1, 2].map((x) => (
        <mesh key={x} material={TIMBER} position={[x, 2.15, 1.7]}>
          <boxGeometry args={[0.16, 0.16, 0.36]} />
        </mesh>
      ))}

      {/* Upper-floor timber frame: corner posts, studs, rails along
          the bottom and top, and crossed braces on both ends. */}
      {CORNERS.map(([x, z]) => (
        <mesh key={`${x},${z}`} material={TIMBER} position={[x, 3, z]}>
          <boxGeometry args={[0.2, 1.6, 0.2]} />
        </mesh>
      ))}
      {STUDS.flatMap((x) =>
        [1.76, -1.76].map((z) => (
          <mesh
            key={`${x},${z}`}
            material={TIMBER}
            position={[x, 3, z]}
          >
            <boxGeometry args={[0.14, 1.6, 0.06]} />
          </mesh>
        )),
      )}
      {[2.28, 3.72].flatMap((y) =>
        [1.76, -1.76].map((z) => (
          <mesh
            key={`${y},${z}`}
            material={TIMBER}
            position={[0, y, z]}
          >
            <boxGeometry args={[4.9, 0.16, 0.06]} />
          </mesh>
        )),
      )}
      {[2.46, -2.46].flatMap((x) =>
        [0.75, -0.75].map((lean) => (
          <mesh
            key={`${x},${lean}`}
            material={TIMBER}
            position={[x, 3, 0]}
            rotation-x={lean}
          >
            <boxGeometry args={[0.06, 2, 0.14]} />
          </mesh>
        )),
      )}

      <GableRoof
        width={4.9}
        depth={3.5}
        rise={1.9}
        base={3.8}
        material={ROOF_TILES}
      />
      {/* Attic windows, one in each end wall's triangle. */}
      {[1, -1].map((side) => (
        <group key={side} rotation-y={(side * Math.PI) / 2}>
          <RoundWindow position={[0, 4.45, 2.47]} radius={0.28} />
        </group>
      ))}
      <SquareWindow position={[-1.25, 3, 1.78]} />
      <SquareWindow position={[1.25, 3, 1.78]} />
      {/* The forge chimney. */}
      <mesh material={STONE} position={[-1.5, 4.6, -0.9]}>
        <boxGeometry args={[0.7, 2.6, 0.7]} />
      </mesh>
      <Smoke position={[-1.5, 6.1, -0.9]} />

      {/* Double doors under a beam, with iron straps and handles. */}
      <mesh material={TIMBER} position={[0, 1.95, 1.64]}>
        <boxGeometry args={[2, 0.22, 0.18]} />
      </mesh>
      {[-0.42, 0.42].map((x) => (
        <group key={x} position={[x, 0, 1.62]}>
          <mesh material={DOOR} position-y={1.07}>
            <boxGeometry args={[0.8, 1.55, 0.1]} />
          </mesh>
          {[0.6, 1.5].map((y) => (
            <mesh key={y} material={IRON} position={[0, y, 0.06]}>
              <boxGeometry args={[0.7, 0.08, 0.02]} />
            </mesh>
          ))}
          <mesh material={GOLD} position={[-x * 0.25, 1.05, 0.08]}>
            <icosahedronGeometry args={[0.06, 0]} />
          </mesh>
        </group>
      ))}
      <SquareWindow position={[-1.65, 1.35, 1.62]} />
      <SquareWindow position={[1.65, 1.35, 1.62]} />

      {/* The gear sign, hung by two chains from a bracket that
          sticks out from the front corner. */}
      <mesh material={TIMBER} position={[3.05, 3.35, 1.4]}>
        <boxGeometry args={[1.2, 0.12, 0.12]} />
      </mesh>
      {[2.75, 3.35].map((x) => (
        <mesh key={x} material={IRON} position={[x, 3.09, 1.4]}>
          <cylinderGeometry args={[0.015, 0.015, 0.5, 4]} />
        </mesh>
      ))}
      <mesh
        geometry={GEAR}
        material={GOLD}
        position={[3.05, 2.45, 1.4]}
      />

      {/* Anvil: a stack of iron blocks with a pointed horn. */}
      <group position={[-1.7, 0.3, 2.45]} rotation-y={0.4}>
        <mesh material={IRON} position-y={0.08}>
          <boxGeometry args={[0.55, 0.16, 0.4]} />
        </mesh>
        <mesh material={IRON} position-y={0.31}>
          <boxGeometry args={[0.3, 0.3, 0.25]} />
        </mesh>
        <mesh material={IRON} position-y={0.56}>
          <boxGeometry args={[0.8, 0.2, 0.35]} />
        </mesh>
        <mesh
          material={IRON}
          position={[0.55, 0.56, 0]}
          rotation-z={-Math.PI / 2} // tip points along +x
        >
          <coneGeometry args={[0.13, 0.35, 6]} />
        </mesh>
      </group>

      {/* Workbench with a hammer and a spare gear on it. */}
      <group position={[1.5, 0.3, 2.5]}>
        <mesh material={WOOD} position-y={0.75}>
          <boxGeometry args={[1.5, 0.12, 0.6]} />
        </mesh>
        {[-0.65, 0.65].flatMap((x) =>
          [-0.22, 0.22].map((z) => (
            <mesh
              key={`${x},${z}`}
              material={TIMBER}
              position={[x, 0.35, z]}
            >
              <boxGeometry args={[0.1, 0.7, 0.1]} />
            </mesh>
          )),
        )}
        <mesh
          material={WOOD}
          position={[-0.3, 0.84, 0]}
          rotation-y={0.5}
        >
          <boxGeometry args={[0.06, 0.06, 0.5]} />
        </mesh>
        <mesh
          material={IRON}
          position={[-0.18, 0.86, 0.22]}
          rotation-y={0.5}
        >
          <boxGeometry args={[0.22, 0.1, 0.1]} />
        </mesh>
        <mesh
          geometry={GEAR}
          material={GOLD}
          position={[0.35, 0.85, 0]}
          rotation-x={-Math.PI / 2}
          scale={0.4}
        />
      </group>
    </group>
  );
}
