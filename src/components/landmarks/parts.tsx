import { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import {
  ExtrudeGeometry,
  Shape,
  type Material,
  type Mesh,
} from "three";
import { textTexture } from "../../utils/textTexture";
import {
  DOOR,
  GLASS,
  GOLD,
  PLASTER,
  TIMBER,
  WOOD,
  paint,
} from "./materials";

type Vec3 = [number, number, number];

type BoardProps = {
  lines: string[]; // first line big, the rest smaller
  width: number;
  height: number;
  position?: Vec3;
  glow?: boolean; // light the words up (on hover)
  onClick?: (event: ThreeEvent<MouseEvent>) => void;
  onPointerOver?: (event: ThreeEvent<PointerEvent>) => void;
  onPointerOut?: () => void;
};

/** A wooden board with words painted on both faces, facing +z. */
export function Board({
  lines,
  width,
  height,
  position,
  glow,
  ...events
}: BoardProps) {
  // Paint the words again only when they (or the board's shape)
  // change. Joined into one string, so a new array with the same
  // words doesn't count as a change.
  const text = lines.join("\n");
  const texture = useMemo(
    () =>
      textTexture(text.split("\n"), {
        width: 512,
        height: Math.round((512 * height) / width),
        background: "#e2b077",
        ink: "#4a2a12",
      }),
    [text, width, height],
  );
  // Free the texture's GPU memory when the board goes away.
  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <group position={position} {...events}>
      <mesh material={WOOD}>
        <boxGeometry args={[width, height, 0.1]} />
      </mesh>
      {/* The painted face, on the front and (turned around) back. */}
      {[0, Math.PI].map((turn) => (
        <mesh
          key={turn}
          rotation-y={turn}
          position-z={turn ? -0.051 : 0.051}
        >
          <planeGeometry args={[width * 0.94, height * 0.88]} />
          <meshStandardMaterial
            map={texture}
            roughness={0.9}
            emissive="#ffffff"
            emissiveMap={texture}
            emissiveIntensity={glow ? 0.35 : 0}
          />
        </mesh>
      ))}
    </group>
  );
}

/** A wooden door with a rounded top, standing on y = 0, facing +z. */
export function ArchedDoor({ position }: { position: Vec3 }) {
  const r = 0.35; // half the door's width
  return (
    <group position={position}>
      <mesh material={DOOR} position-y={0.55}>
        <boxGeometry args={[r * 2, 1.1, 0.1]} />
      </mesh>
      {/* The round top: a thin disc cut in half, tipped forward so
          the curved edge points up. */}
      <mesh material={DOOR} position-y={1.1} rotation-x={-Math.PI / 2}>
        <cylinderGeometry
          args={[r, r, 0.1, 10, 1, false, -Math.PI / 2, Math.PI]}
        />
      </mesh>
      <mesh material={GOLD} position={[0.2, 0.55, 0.07]}>
        <icosahedronGeometry args={[0.06, 0]} />
      </mesh>
    </group>
  );
}

type WindowProps = { position: Vec3; radius?: number };

/** A round, lamp-lit window with a cross of bars, facing +z. */
export function RoundWindow({ position, radius = 0.3 }: WindowProps) {
  return (
    <group position={position}>
      <mesh material={GLASS} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[radius, radius, 0.06, 10]} />
      </mesh>
      <mesh material={TIMBER}>
        <torusGeometry args={[radius, 0.06, 4, 10]} />
      </mesh>
      <mesh material={TIMBER} position-z={0.03}>
        <boxGeometry args={[radius * 2, 0.05, 0.04]} />
      </mesh>
      <mesh material={TIMBER} position-z={0.03}>
        <boxGeometry args={[0.05, radius * 2, 0.04]} />
      </mesh>
    </group>
  );
}

/** A square, lamp-lit window in a timber frame, facing +z. */
export function SquareWindow({ position }: { position: Vec3 }) {
  const bars: [number, number, number, number][] = [
    // x, y, width, height of each frame piece
    [0, 0.33, 0.78, 0.08],
    [0, -0.33, 0.78, 0.08],
    [0.35, 0, 0.08, 0.74],
    [-0.35, 0, 0.08, 0.74],
    [0, 0, 0.7, 0.04],
    [0, 0, 0.04, 0.66],
  ];
  return (
    <group position={position}>
      <mesh material={GLASS}>
        <boxGeometry args={[0.7, 0.66, 0.05]} />
      </mesh>
      {bars.map(([x, y, w, h]) => (
        <mesh
          key={`${x},${y},${w}`}
          material={TIMBER}
          position={[x, y, 0.03]}
        >
          <boxGeometry args={[w, h, 0.05]} />
        </mesh>
      ))}
    </group>
  );
}

const PETALS = ["#ff8fb1", "#ffd34d", "#ffffff", "#c79bff"];

/** A planter of flowers, to hang under a window. */
export function FlowerBox({ position }: { position: Vec3 }) {
  return (
    <group position={position}>
      <mesh material={WOOD}>
        <boxGeometry args={[0.7, 0.16, 0.22]} />
      </mesh>
      {PETALS.map((color, i) => (
        <mesh
          key={color}
          material={paint(color)}
          position={[(i - 1.5) * 0.16, 0.12, 0]}
        >
          <icosahedronGeometry args={[0.08, 0]} />
        </mesh>
      ))}
    </group>
  );
}

type GableRoofProps = {
  width: number; // along x: how long the ridge is (walls only)
  depth: number; // along z: front wall to back wall
  rise: number; // how high the ridge is above the wall tops
  base: number; // height of the wall tops
  material: Material;
  gableMaterial?: Material; // the end triangles: plaster if not
};

/**
 * A pitched roof: two slanted slabs that meet at a ridge and hang
 * out past the walls, with a plaster triangle filling each end.
 */
export function GableRoof({
  width,
  depth,
  rise,
  base,
  material,
  gableMaterial = PLASTER,
}: GableRoofProps) {
  const half = depth / 2;
  const slope = Math.hypot(half, rise); // ridge down to a wall top
  const tilt = Math.atan2(rise, half); // how steep the roof is
  const overhang = 0.35;
  const thick = 0.22;
  const length = slope + overhang;

  // The end walls' triangle: draw its outline, then stretch it the
  // length of the house (the Launch Star is made the same way).
  const gable = useMemo(() => {
    const outline = new Shape();
    outline.moveTo(-half, 0);
    outline.lineTo(0, rise);
    outline.lineTo(half, 0);
    outline.closePath();
    return new ExtrudeGeometry(outline, {
      depth: width,
      bevelEnabled: false,
    })
      .translate(0, 0, -width / 2)
      .rotateY(Math.PI / 2); // stretch along x instead of z
  }, [half, rise, width]);
  useEffect(() => () => gable.dispose(), [gable]);

  // Each slab's middle: down the slope from the ridge by half its
  // length, then out from the roof by half its thickness.
  const down = (length / 2) / slope;
  const out = (thick / 2) / slope;
  return (
    <group position-y={base}>
      <mesh geometry={gable} material={gableMaterial} />
      {[1, -1].map((side) => (
        <mesh
          key={side}
          material={material}
          position={[
            0,
            rise - rise * down + half * out,
            side * (half * down + rise * out),
          ]}
          rotation-x={side * tilt}
        >
          <boxGeometry args={[width + overhang * 2, thick, length]} />
        </mesh>
      ))}
      {/* A beam along the top covers the seam where the slabs meet. */}
      <mesh material={TIMBER} position-y={rise + thick * 0.8}>
        <boxGeometry args={[width + overhang * 2, 0.2, 0.34]} />
      </mesh>
    </group>
  );
}

const SMOKE = paint("#f4f4f4");

/** Three puffs that rise from a chimney, grow, shrink away, repeat. */
export function Smoke({ position }: { position: Vec3 }) {
  const puffs = useRef<Mesh[]>([]);
  useFrame(({ clock }) => {
    puffs.current.forEach((puff, i) => {
      // 0 at the chimney, 1 at the top. Each puff runs a third of a
      // cycle behind the one before it.
      const t = (clock.elapsedTime * 0.3 + i / 3) % 1;
      puff.position.set(Math.sin(t * 4 + i) * 0.15, t * 1.6, 0);
      // Grow while rising, then shrink to nothing near the top.
      const size = (0.15 + t * 0.3) * Math.min(1, (1 - t) * 4);
      puff.scale.setScalar(size);
    });
  });
  return (
    <group position={position}>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          material={SMOKE}
          ref={(mesh) => {
            if (mesh) puffs.current[i] = mesh;
          }}
        >
          <icosahedronGeometry args={[1, 0]} />
        </mesh>
      ))}
    </group>
  );
}
