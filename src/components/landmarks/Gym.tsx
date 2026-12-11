import { useState } from "react";
import { useTravel } from "../../store";
import { Board } from "./parts";
import { METAL, TIMBER, WOOD, paint } from "./materials";

const MAT = paint("#3c3a42"); // rubber gym floor
const PAD = paint("#d64b3f"); // bench padding
const RED_PLATE = paint("#d64b3f");
const BLUE_PLATE = paint("#3d6fd6");

type GymProps = {
  planetId: string; // the planet it stands on
  link: string; // where the sign takes you when clicked
  sign: string[];
};

/**
 * A weight bench under a loaded barbell, on a rubber mat, with a
 * sign that opens a link in a new tab when clicked.
 */
export function Gym({ planetId, link, sign }: GymProps) {
  const [hovered, setHovered] = useState(false);
  // Like the Launch Star, the sign only works on the planet you're on.
  const isHere = useTravel((s) => s.currentPlanetId === planetId);

  return (
    <group>
      {/* A wooden deck that reaches below the ground on any slope,
          with a thin rubber mat on top. */}
      <mesh material={WOOD} position-y={-0.65}>
        <boxGeometry args={[3.6, 1.6, 2.6]} />
      </mesh>
      <mesh material={MAT} position-y={0.18}>
        <boxGeometry args={[3.2, 0.06, 2.2]} />
      </mesh>

      {/* Bench: a padded top on two legs. */}
      <mesh material={PAD} position={[-0.3, 0.75, 0.25]}>
        <boxGeometry args={[0.55, 0.16, 1.7]} />
      </mesh>
      {[-0.4, 0.9].map((z) => (
        <mesh key={z} material={METAL} position={[-0.3, 0.42, z]}>
          <boxGeometry args={[0.45, 0.55, 0.1]} />
        </mesh>
      ))}

      {/* Rack posts holding the bar over the head of the bench. */}
      {[-1.2, 0.6].map((x) => (
        <mesh key={x} material={METAL} position={[x, 1.1, -0.65]}>
          <boxGeometry args={[0.1, 1.9, 0.1]} />
        </mesh>
      ))}
      <group position={[-0.3, 1.75, -0.6]} rotation-z={Math.PI / 2}>
        <mesh material={METAL}>
          <cylinderGeometry args={[0.045, 0.045, 2.8, 6]} />
        </mesh>
        {/* Plates on both ends: big red ones, smaller blue ones. */}
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh material={RED_PLATE} position-y={side * 1.1}>
              <cylinderGeometry args={[0.42, 0.42, 0.1, 12]} />
            </mesh>
            <mesh material={BLUE_PLATE} position-y={side * 1.22}>
              <cylinderGeometry args={[0.33, 0.33, 0.1, 12]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* The link sign on its post. */}
      <group position={[1.4, 0, 0.6]} rotation-y={-0.35}>
        <mesh material={TIMBER} position-y={0.4}>
          <boxGeometry args={[0.14, 2.8, 0.14]} />
        </mesh>
        <Board
          lines={sign}
          width={1.5}
          height={0.85}
          position={[0, 1.75, 0.1]}
          glow={isHere && hovered}
          onClick={(e) => {
            if (!isHere) return;
            e.stopPropagation(); // the planet behind shouldn't get it
            window.open(link, "_blank", "noopener,noreferrer");
          }}
          onPointerOver={(e) => {
            if (!isHere) return;
            e.stopPropagation();
            setHovered(true);
            document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            setHovered(false);
            document.body.style.cursor = "auto";
          }}
        />
      </group>
    </group>
  );
}
