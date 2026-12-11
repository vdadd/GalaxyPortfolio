import { useMemo } from "react";
import { ExtrudeGeometry, Shape, Vector3 } from "three";
import { PLANETS, type Planet } from "../../data/planets";
import type { Placement } from "../../utils/placement";
import { Board } from "./parts";
import { GOLD, TIMBER, WOOD } from "./materials";

// The pointed end of an arrow: a triangle, given a little thickness.
const tip = new Shape();
tip.moveTo(0, -0.22);
tip.lineTo(0.3, 0);
tip.lineTo(0, 0.22);
tip.closePath();
const ARROW_TIP = new ExtrudeGeometry(tip, {
  depth: 0.1,
  bevelEnabled: false,
}).translate(0, 0, -0.05);

type SignpostProps = {
  planet: Planet; // the planet it stands on
  spot: Placement; // where it stands there
  arrows: { label: string; to: string }[]; // `to` is a planet id
};

/** A signpost whose arrows point at the planets they name. */
export function Signpost({ planet, spot, arrows }: SignpostProps) {
  // How far to turn each arrow so it points at its planet.
  const turns = useMemo(() => {
    const here = new Vector3(...planet.position).add(spot.position);
    // Undoing the signpost's own rotation gives directions as the
    // signpost sees them: +x to its right, +z out its front.
    const undo = spot.quaternion.clone().invert();
    return arrows.map(({ to }) => {
      const target = PLANETS.find((p) => p.id === to);
      if (!target) return 0;
      const toward = new Vector3(...target.position)
        .sub(here)
        .applyQuaternion(undo);
      // Arrows stick out along +x. Turning by this angle swings +x
      // around to face `toward` (its up/down part doesn't matter).
      return Math.atan2(-toward.z, toward.x);
    });
  }, [planet, spot, arrows]);

  return (
    <group>
      {/* The post reaches below the ground, so a slope never leaves
          it floating. */}
      <mesh material={TIMBER} position-y={0.8}>
        <cylinderGeometry args={[0.1, 0.12, 3.6, 6]} />
      </mesh>
      <mesh material={GOLD} position-y={2.68}>
        <icosahedronGeometry args={[0.14, 0]} />
      </mesh>
      {arrows.map(({ label }, i) => (
        <group
          key={label}
          position-y={2.3 - i * 0.42}
          rotation-y={turns[i]}
        >
          <Board
            lines={[label]}
            width={1.3}
            height={0.34}
            position={[0.78, 0, 0]}
          />
          <mesh
            geometry={ARROW_TIP}
            material={WOOD}
            position-x={1.43}
          />
        </group>
      ))}
    </group>
  );
}
