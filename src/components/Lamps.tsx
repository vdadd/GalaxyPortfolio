import { useMemo } from "react";
import { MeshStandardMaterial } from "three";
import { lampsFor } from "../data/lamps";
import type { Planet } from "../data/planets";
import { LAMP } from "../data/solids";
import { standFacingView } from "../utils/placement";
import { GOLD, paint } from "./landmarks/materials";

// Dark blue-black iron, a pale stone foot, and glass that glows
// warm, brighter than the lighting would make it.
const IRON = paint("#262a3f");
const FOOT = paint("#9a96a8");
export const LANTERN_GLASS = new MeshStandardMaterial({
  color: "#fff1c4",
  emissive: "#ffc45c",
  emissiveIntensity: 3.2, // brighter than white, so lanterns glow
  flatShading: true,
  toneMapped: false,
});

/** A town's street lamps. */
export function Lamps({ planet }: { planet: Planet }) {
  const spots = useMemo(
    () => lampsFor(planet).map((lamp) => standFacingView(planet, lamp, LAMP.radius)),
    [planet],
  );
  return (
    <>
      {spots.map((spot, i) => (
        <group key={i} position={spot.position} quaternion={spot.quaternion}>
          <Lamp />
        </group>
      ))}
    </>
  );
}

/**
 * A storybook street lamp: a curly iron post on a stone foot, bent
 * over at the top like a shepherd's crook, with a glowing lantern
 * hanging from the end, and a little curl and gold knobs for show.
 */
function Lamp() {
  return (
    <group>
      {/* The stone foot, in two steps. */}
      <mesh material={FOOT} position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.2, 0.25, 0.2, 8]} />
      </mesh>
      <mesh material={FOOT} position={[0, 0.27, 0]}>
        <cylinderGeometry args={[0.13, 0.17, 0.14, 8]} />
      </mesh>
      {/* The post, a little thicker at the bottom, with gold
          collars. */}
      <mesh material={IRON} position={[0, 1.45, 0]}>
        <cylinderGeometry args={[0.045, 0.07, 2.3, 8]} />
      </mesh>
      {[0.55, 2.35].map((y) => (
        <mesh key={y} material={GOLD} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.07, 0.025, 6, 12]} />
        </mesh>
      ))}
      {/* The crook: half a ring over the top, out to one side. */}
      <mesh material={IRON} position={[0.27, 2.6, 0]}>
        <torusGeometry args={[0.27, 0.04, 6, 16, Math.PI]} />
      </mesh>
      {/* A little curl under it, for decoration. */}
      <mesh material={IRON} position={[0.16, 2.3, 0]} rotation={[0, 0, Math.PI * 0.6]}>
        <torusGeometry args={[0.12, 0.022, 5, 12, Math.PI * 1.4]} />
      </mesh>
      <mesh material={GOLD} position={[0, 2.62, 0]}>
        <sphereGeometry args={[0.06, 8, 6]} />
      </mesh>
      {/* The lantern, hanging from the end of the crook. */}
      <group position={[0.54, 2.38, 0]}>
        <mesh material={IRON} position={[0, 0.17, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.14, 5]} />
        </mesh>
        <mesh material={IRON} position={[0, 0.06, 0]}>
          <coneGeometry args={[0.2, 0.16, 6]} />
        </mesh>
        <mesh material={GOLD} position={[0, 0.16, 0]}>
          <sphereGeometry args={[0.04, 6, 5]} />
        </mesh>
        <mesh material={LANTERN_GLASS} position={[0, -0.14, 0]}>
          <cylinderGeometry args={[0.14, 0.1, 0.3, 6]} />
        </mesh>
        <mesh material={IRON} position={[0, -0.32, 0]}>
          <coneGeometry args={[0.1, 0.1, 6]} />
        </mesh>
      </group>
    </group>
  );
}
