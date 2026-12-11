import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useFrame } from "@react-three/fiber";
import {
  MeshStandardMaterial,
  Vector3,
  type ColorRepresentation,
} from "three";
import type { Planet } from "../../data/planets";
import { DEN } from "../../data/solids";
import { player, useTravel } from "../../store";
import type { Placement } from "../../utils/placement";
import { Board, GableRoof } from "./parts";
import { PLASTER, STONE, TIMBER, WOOD } from "./materials";

const { width: W, depth: D, wall: WALL, floor: FLOOR } = DEN;
// While you're inside, the roof fades to SEE_THROUGH, so the camera
// can see you through it. FADE is how fast. Bigger is faster.
const SEE_THROUGH = 0.15;
const FADE = 6;
// The stone base reaches this far down, past any slope's low side.
const BASE = 1.6;

// Reused every frame.
const local = new Vector3();

type DenProps = {
  planet: Planet; // the planet it stands on
  spot: Placement; // where on it
  roof: string; // roof color
  sign: string[]; // words on the board over the way in
  link?: string; // clicking the board opens this
  children: ReactNode; // what's inside, standing on the floor
};

/**
 * An open-fronted hut you walk right into: a plank floor up a few
 * steps, a back wall, low walls down the sides and a pitched roof
 * on corner posts, with a sign on the front. Facing +z.
 */
export function Den(props: DenProps) {
  const { planet, spot, roof, sign, link, children } = props;
  const isHere = useTravel((s) => s.currentPlanetId === planet.id);
  const [hovered, setHovered] = useState(false);
  // Its own roof and gable paint, so its roof can fade by itself.
  const paints = useMemo(
    () => ({
      roof: seeThrough(roof),
      gable: seeThrough(PLASTER.color),
    }),
    [roof],
  );
  const shown = useRef(1); // how much of the roof shows
  useEffect(
    () => () => {
      paints.roof.dispose();
      paints.gable.dispose();
    },
    [paints],
  );
  // Its floor's middle in world space, and the turn that takes
  // world directions into its own.
  const origin = useMemo(
    () => new Vector3(...planet.position).add(spot.position),
    [planet, spot],
  );
  const inverse = useMemo(
    () => spot.quaternion.clone().invert(),
    [spot],
  );

  useFrame((_, delta) => {
    // Are you inside? Measured in its own space.
    local.copy(player.position).sub(origin).applyQuaternion(inverse);
    const inside =
      isHere &&
      Math.abs(local.x) < W / 2 + 0.3 &&
      local.z > -D / 2 &&
      local.z < D / 2 + 0.5 &&
      local.y < WALL;
    const want = inside ? SEE_THROUGH : 1;
    const ease = 1 - Math.exp(-FADE * delta);
    shown.current += (want - shown.current) * ease;
    const clear = shown.current < 0.99;
    for (const paint of [paints.roof, paints.gable]) {
      // Only see-through while it fades, so it sorts and shades
      // like everything else the rest of the time.
      if (paint.transparent !== clear) {
        paint.transparent = clear;
        paint.depthWrite = !clear;
        paint.needsUpdate = true;
      }
      paint.opacity = shown.current;
    }
  });

  const steps = Array.from({ length: DEN.steps }, (_, i) => ({
    top: FLOOR - DEN.stepDrop * (i + 1),
    z: D / 2 + DEN.stepDepth * (i + 0.5),
  }));

  return (
    <group>
      {/* The stone base, with a plank floor on top. */}
      <mesh material={STONE} position-y={FLOOR - 0.1 - BASE / 2}>
        <boxGeometry args={[W + 0.1, BASE, D + 0.1]} />
      </mesh>
      <mesh material={WOOD} position-y={FLOOR - 0.05}>
        <boxGeometry args={[W - 0.1, 0.1, D - 0.1]} />
      </mesh>
      {/* Steps down from the front, also reaching down. */}
      {steps.map(({ top, z }) => (
        <mesh
          key={z}
          material={STONE}
          position={[0, (top - BASE) / 2, z]}
        >
          <boxGeometry args={[1.8, top + BASE, DEN.stepDepth]} />
        </mesh>
      ))}

      {/* The back wall, and low walls down the sides, capped. */}
      <mesh material={PLASTER} position={[0, WALL / 2, 0.08 - D / 2]}>
        <boxGeometry args={[W, WALL, 0.16]} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * (W / 2 - 0.07)}>
          <mesh material={PLASTER} position-y={DEN.rail / 2}>
            <boxGeometry args={[0.14, DEN.rail, D]} />
          </mesh>
          <mesh material={TIMBER} position-y={DEN.rail + 0.04}>
            <boxGeometry args={[0.22, 0.08, D + 0.04]} />
          </mesh>
        </group>
      ))}

      {/* Timber posts at the corners, and beams all round the top. */}
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <mesh
            key={`${x},${z}`}
            material={TIMBER}
            position={[x * (W / 2 - 0.1), WALL / 2, z * (D / 2 - 0.1)]}
          >
            <boxGeometry args={[0.2, WALL, 0.2]} />
          </mesh>
        )),
      )}
      {[-1, 1].map((z) => (
        <mesh
          key={z}
          material={TIMBER}
          position={[0, WALL - 0.1, z * (D / 2 - 0.1)]}
        >
          <boxGeometry args={[W, 0.2, 0.22]} />
        </mesh>
      ))}
      {[-1, 1].map((x) => (
        <mesh
          key={x}
          material={TIMBER}
          position={[x * (W / 2 - 0.1), WALL - 0.1, 0]}
        >
          <boxGeometry args={[0.22, 0.2, D]} />
        </mesh>
      ))}

      {/* The roof's ridge runs front to back, so the front is a
          gable, and the sign hangs on it. */}
      <group rotation-y={Math.PI / 2}>
        <GableRoof
          width={D}
          depth={W}
          rise={DEN.peak}
          base={WALL}
          material={paints.roof}
          gableMaterial={paints.gable}
        />
      </group>
      <Board
        lines={sign}
        width={1.5}
        height={0.62}
        position={[0, WALL + 0.42, D / 2 + 0.1]}
        glow={!!link && isHere && hovered}
        onClick={(e) => {
          if (!link || !isHere) return;
          e.stopPropagation(); // the planet behind shouldn't get it
          window.open(link, "_blank", "noopener,noreferrer");
        }}
        onPointerOver={(e) => {
          if (!link || !isHere) return;
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          if (!link) return;
          setHovered(false);
          document.body.style.cursor = "auto";
        }}
      />

      <group position-y={FLOOR}>{children}</group>
    </group>
  );
}

/** A flat-shaded paint that can fade. */
function seeThrough(color: ColorRepresentation) {
  return new MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: 0.85,
  });
}
