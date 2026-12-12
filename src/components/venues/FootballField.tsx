import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { ExtrudeGeometry, Shape, type Group } from "three";
import { CATCH, FIELD, STANDS } from "../../data/venues";
import { textTexture } from "../../utils/textTexture";
import { footballAt } from "../activity";
import { IRON, METAL, paint } from "../landmarks/materials";
import { Deck, Steps } from "./parts";

const TURF = paint("#4f9a45");
const STRIPE = paint("#468c3d"); // mowed a shade darker
const LINE = paint("#f4f4f4");
const END_ZONE = paint("#1c1c22");
const POST = paint("#f5c518");
const RISER = paint("#5a5f6b");
const LEATHER = paint("#8a4b25");
// Black and gold for one team, navy and white for the other.
const TEAMS = ["#1c1c22", "#f2b632", "#1e3a6b", "#f4f4f4"];
const [HX, HZ] = FIELD.half;
const YARD_LINES = [-1.2, -0.6, 0, 0.6, 1.2, 1.8];

// A little pennant: a triangle pointing down, thick enough to be
// seen from both sides. Shared by every flag.
const PENNANT = (() => {
  const outline = new Shape();
  outline.moveTo(-0.12, 0);
  outline.lineTo(0.12, 0);
  outline.lineTo(0, -0.24);
  outline.closePath();
  return new ExtrudeGeometry(outline, {
    depth: 0.015,
    bevelEnabled: false,
  });
})();

/**
 * Game day: a patch of turf with yard lines, an end zone and a
 * goalpost, stands down one side with a fan on them, and two
 * playing catch. The way in faces +z.
 */
export function FootballField() {
  return (
    <group>
      <Deck half={FIELD.half} floor={FIELD.floor} top={TURF} />
      <Steps z={HZ} floor={FIELD.floor} />
      <group position-y={FIELD.floor}>
        {/* Mowed stripes, yard lines, and the end zone. */}
        {YARD_LINES.map((z, i) => (
          <group key={z}>
            {i % 2 === 0 && (
              <mesh material={STRIPE} position={[0, 0.003, z + 0.3]}>
                <boxGeometry args={[HX * 2 - 0.1, 0.005, 0.6]} />
              </mesh>
            )}
            <mesh material={LINE} position={[0, 0.008, z]}>
              <boxGeometry args={[HX * 2 - 0.1, 0.005, 0.05]} />
            </mesh>
          </group>
        ))}
        <mesh material={END_ZONE} position={[0, 0.006, (-HZ - 1.2) / 2 + 0.03]}>
          <boxGeometry args={[HX * 2 - 0.1, 0.005, HZ - 1.2 - 0.06]} />
        </mesh>
        <Goalpost />
        <Stands />
        <Scoreboard />
        <Ball />
      </group>
    </group>
  );
}

/** A yellow goalpost at the back: one post up, a crossbar, uprights. */
function Goalpost() {
  return (
    <group position-z={-1.95}>
      <mesh material={POST} position-y={0.75}>
        <cylinderGeometry args={[0.06, 0.06, 1.5, 6]} />
      </mesh>
      <mesh material={POST} position-y={1.5} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.04, 0.04, 1.8, 6]} />
      </mesh>
      {[-0.9, 0.9].map((x) => (
        <mesh key={x} material={POST} position={[x, 2.25, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 1.5, 6]} />
        </mesh>
      ))}
    </group>
  );
}

/** Two rows of benches down the left, a railing and flags behind. */
function Stands() {
  const back = STANDS.rows[1][0] - 0.3;
  return (
    <group position-z={STANDS.z}>
      {STANDS.rows.map(([x, top]) => (
        <group key={x} position-x={x}>
          <mesh material={RISER} position-y={(top - 0.06) / 2}>
            <boxGeometry args={[0.5, top - 0.06, STANDS.length]} />
          </mesh>
          <mesh material={METAL} position-y={top - 0.03}>
            <boxGeometry args={[0.5, 0.06, STANDS.length]} />
          </mesh>
        </group>
      ))}
      {/* The railing along the back, flags hung off it. */}
      {[-1, 1].map((end) => (
        <mesh
          key={end}
          material={METAL}
          position={[back, 0.6, (end * STANDS.length) / 2]}
        >
          <cylinderGeometry args={[0.03, 0.03, 1.2, 5]} />
        </mesh>
      ))}
      <mesh material={METAL} position={[back, 1.2, 0]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.025, 0.025, STANDS.length, 5]} />
      </mesh>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh
          key={i}
          geometry={PENNANT}
          material={paint(TEAMS[i % TEAMS.length])}
          position={[back + 0.01, 1.18, -1.05 + i * 0.3]}
          rotation-y={Math.PI / 2}
        />
      ))}
    </group>
  );
}

/** The scoreboard at the back, lit up: the home team's winning. */
function Scoreboard() {
  const face = useMemo(
    () =>
      textTexture(["HOME 21", "AWAY 14  ·  4TH"], {
        width: 256,
        height: 140,
        background: "#1c1c22",
        ink: "#f2b632",
      }),
    [],
  );
  useEffect(() => () => face.dispose(), [face]);
  return (
    <group position={[1.6, 0, -1.95]}>
      {[-0.5, 0.5].map((x) => (
        <mesh key={x} material={IRON} position={[x, 1.1, 0]}>
          <boxGeometry args={[0.1, 2.2, 0.1]} />
        </mesh>
      ))}
      <mesh material={IRON} position-y={2.45}>
        <boxGeometry args={[1.35, 0.75, 0.12]} />
      </mesh>
      <mesh position={[0, 2.45, 0.065]}>
        <planeGeometry args={[1.25, 0.68]} />
        <meshStandardMaterial
          map={face}
          emissive="#ffffff"
          emissiveMap={face}
          emissiveIntensity={0.6}
        />
      </mesh>
    </group>
  );
}

/** The football, thrown back and forth (see footballAt). */
function Ball() {
  const ball = useRef<Group>(null);
  useFrame(({ clock }) => {
    const g = ball.current;
    if (!g) return;
    footballAt(clock.elapsedTime, g.position);
    // A tight spiral, nose first.
    g.rotation.z = clock.elapsedTime * 12;
  });
  return (
    <group ref={ball} position-x={CATCH.x}>
      <mesh material={LEATHER} scale={[0.07, 0.07, 0.11]}>
        <icosahedronGeometry args={[1, 1]} />
      </mesh>
      <mesh material={LINE} position-y={0.068}>
        <boxGeometry args={[0.012, 0.008, 0.07]} />
      </mesh>
    </group>
  );
}
