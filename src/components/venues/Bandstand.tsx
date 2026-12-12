import { BackSide, MeshStandardMaterial } from "three";
import type { Planet } from "../../data/planets";
import { DRUMS, MIC, SHELL, STAGE } from "../../data/venues";
import type { Placement } from "../../utils/placement";
import { GOLD, IRON, METAL, WOOD, paint } from "../landmarks/materials";
import { Stool } from "./HackTent";
import { Deck, Steps } from "./parts";
import { useRoofPaints } from "./useRoofPaints";

const TOP = paint("#e3a95c"); // the guitar's light wooden face
const SIDES = paint("#9a5a2e"); // and its darker sides and neck
const GRILLE = paint("#5a4f55"); // the amp's speaker cloth
const KNOB = paint("#f2f2f2");
const VINYL = paint("#1f1f24");
const DRUM_RED = paint("#c8323c");
const HEAD = paint("#f4f0e6"); // drum skins
const CYMBAL = paint("#e0b84a");
// Bulbs round the shell's front glow warm.
const BULB = new MeshStandardMaterial({
  color: "#ffe9a8",
  emissive: "#ffc94d",
  emissiveIntensity: 0.8,
  flatShading: true,
});
const BULBS = 11;
const [HX, HZ] = STAGE.half;

type Props = { planet: Planet; spot: Placement };

/**
 * The bandstand: a stage under a band shell, half a dome lit with
 * bulbs round its front. A guitarist and a drummer play under it;
 * Riff's acoustic waits on its stand. The way in faces +z.
 */
export function Bandstand({ planet, spot }: Props) {
  // On the stage, the camera's often out behind the shell: fade it.
  const onStage = (x: number, y: number, z: number) =>
    Math.abs(x) < HX + 0.3 && z > -HZ - 0.3 && z < HZ + 0.6 && y < 3;
  const [outside, trim] = useRoofPaints(
    planet,
    spot,
    ["#f4e6c8", "#f4c44e"],
    onStage,
  );
  const [inside] = useRoofPaints(planet, spot, ["#8e6bd8"], onStage, BackSide);
  return (
    <group>
      <Deck half={STAGE.half} floor={STAGE.floor} top={WOOD} />
      <Steps z={HZ} floor={STAGE.floor} />
      <group position-y={STAGE.floor}>
        {/* The shell: cream outside, purple in, gold round the edge. */}
        <group position-z={SHELL.z}>
          <mesh material={outside}>
            <sphereGeometry
              args={[SHELL.radius + 0.05, 24, 10, Math.PI, Math.PI, 0, Math.PI / 2]}
            />
          </mesh>
          <mesh material={inside}>
            <sphereGeometry
              args={[SHELL.radius, 24, 10, Math.PI, Math.PI, 0, Math.PI / 2]}
            />
          </mesh>
          <mesh material={trim}>
            <torusGeometry args={[SHELL.radius + 0.03, 0.07, 6, 24, Math.PI]} />
          </mesh>
          {Array.from({ length: BULBS }, (_, i) => {
            const a = ((i + 0.5) / BULBS) * Math.PI;
            const r = SHELL.radius + 0.03;
            return (
              <mesh
                key={i}
                material={BULB}
                position={[Math.cos(a) * r, Math.sin(a) * r, 0.08]}
              >
                <icosahedronGeometry args={[0.05, 0]} />
              </mesh>
            );
          })}
        </group>

        {/* The drummer's stool and kit, the guitarist's amp. */}
        <Stool x={DRUMS[0]} z={DRUMS[1]} />
        <group position={[DRUMS[0], 0, DRUMS[1] + 0.5]}>
          <DrumKit />
        </group>
        <group position={[-1.6, 0, -1.3]} rotation-y={0.3} scale={1.3}>
          <Amp />
        </group>
        <group position={[MIC[0], 0, MIC[1]]}>
          <MicStand />
        </group>
        <group position={[1.6, 0, -1.1]} rotation-y={-0.4}>
          <Guitar />
        </group>
        {/* Speakers on the front corners, turned in a little. */}
        {[-1, 1].map((x) => (
          <group key={x} position={[x * 2, 0, 1.8]} rotation-y={-x * 0.25}>
            <Speaker />
          </group>
        ))}
      </group>
    </group>
  );
}

/**
 * A drum kit, from the audience's side: a bass drum in front, a tom
 * on it, a snare and a floor tom, a hi-hat and a crash. The drummer
 * sits behind it, toward -z.
 */
function DrumKit() {
  return (
    <group>
      <group position={[0, 0.3, 0.1]} rotation-x={Math.PI / 2}>
        <mesh material={DRUM_RED}>
          <cylinderGeometry args={[0.3, 0.3, 0.3, 14]} />
        </mesh>
        <mesh material={HEAD} position-y={0.155}>
          <cylinderGeometry args={[0.27, 0.27, 0.01, 14]} />
        </mesh>
      </group>
      <Drum at={[-0.12, 0.7, -0.05]} radius={0.13} depth={0.14} tilt={-0.4} />
      <Drum at={[0.28, 0.6, -0.25]} radius={0.16} depth={0.1} tilt={-0.2} />
      <Drum at={[-0.4, 0.42, -0.25]} radius={0.18} depth={0.3} tilt={0} />
      {/* Hi-hat and crash, on stands. */}
      <Cymbal at={[0.52, 0.85, -0.2]} radius={0.16} tilt={0} />
      <Cymbal at={[-0.45, 1.12, 0.05]} radius={0.22} tilt={-0.35} />
    </group>
  );
}

type DrumProps = {
  at: [number, number, number];
  radius: number;
  depth: number;
  tilt: number; // its top tipped toward the drummer
};

/** A drum: a red shell, a skin on top, a leg down to the floor. */
function Drum({ at, radius, depth, tilt }: DrumProps) {
  return (
    <group position={at}>
      <mesh material={METAL} position-y={-at[1] / 2}>
        <cylinderGeometry args={[0.015, 0.015, at[1], 5]} />
      </mesh>
      <group rotation-x={tilt}>
        <mesh material={DRUM_RED}>
          <cylinderGeometry args={[radius, radius, depth, 12]} />
        </mesh>
        <mesh material={HEAD} position-y={depth / 2 + 0.003}>
          <cylinderGeometry args={[radius - 0.01, radius - 0.01, 0.006, 12]} />
        </mesh>
      </group>
    </group>
  );
}

type CymbalProps = {
  at: [number, number, number];
  radius: number;
  tilt: number;
};

/** A gold cymbal on a thin stand. */
function Cymbal({ at, radius, tilt }: CymbalProps) {
  return (
    <group position={at}>
      <mesh material={METAL} position-y={-at[1] / 2}>
        <cylinderGeometry args={[0.012, 0.012, at[1], 5]} />
      </mesh>
      <mesh material={CYMBAL} rotation-x={tilt}>
        <cylinderGeometry args={[radius * 0.2, radius, 0.02, 12]} />
      </mesh>
    </group>
  );
}

/** A microphone on a tall stand. */
function MicStand() {
  return (
    <group>
      <mesh material={IRON} position-y={0.02}>
        <cylinderGeometry args={[0.16, 0.16, 0.04, 10]} />
      </mesh>
      <mesh material={METAL} position-y={0.72}>
        <cylinderGeometry args={[0.015, 0.015, 1.4, 5]} />
      </mesh>
      <group position-y={1.45} rotation-x={0.5}>
        <mesh material={IRON} position-y={0.05}>
          <cylinderGeometry args={[0.025, 0.02, 0.14, 6]} />
        </mesh>
        <mesh material={METAL} position-y={0.14}>
          <icosahedronGeometry args={[0.045, 1]} />
        </mesh>
      </group>
    </group>
  );
}

/** A tall speaker cabinet, two cones on its front (+z). */
function Speaker() {
  return (
    <group>
      <mesh material={IRON} position-y={0.5}>
        <boxGeometry args={[0.55, 1, 0.45]} />
      </mesh>
      {[0.3, 0.7].map((y, i) => (
        <mesh
          key={y}
          material={GRILLE}
          position={[0, y, 0.226]}
          rotation-x={Math.PI / 2}
        >
          <cylinderGeometry args={[i ? 0.1 : 0.18, i ? 0.1 : 0.18, 0.01, 12]} />
        </mesh>
      ))}
    </group>
  );
}

/** An acoustic guitar leaning back in a stand. */
function Guitar() {
  return (
    <group>
      <group position-y={0.15} rotation-x={-0.15}>
        {/* The body: a big round bout, a smaller one above. */}
        <mesh
          material={SIDES}
          position-y={0.2}
          scale={[0.2, 0.2, 0.07]}
        >
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
        <mesh
          material={SIDES}
          position-y={0.43}
          scale={[0.15, 0.15, 0.06]}
        >
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
        {/* Its face, the sound hole and the bridge. */}
        <mesh
          material={TOP}
          position={[0, 0.27, 0.035]}
          scale={[0.17, 0.25, 0.04]}
        >
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
        <mesh
          material={VINYL}
          position={[0, 0.32, 0.075]}
          rotation-x={Math.PI / 2}
        >
          <cylinderGeometry args={[0.05, 0.05, 0.01, 10]} />
        </mesh>
        <mesh material={SIDES} position={[0, 0.15, 0.075]}>
          <boxGeometry args={[0.12, 0.025, 0.015]} />
        </mesh>
        {/* The neck and the head, with tuning pegs. */}
        <mesh material={SIDES} position={[0, 0.78, 0.02]}>
          <boxGeometry args={[0.055, 0.5, 0.03]} />
        </mesh>
        <mesh material={SIDES} position={[0, 1.08, 0.02]}>
          <boxGeometry args={[0.09, 0.13, 0.025]} />
        </mesh>
        {[-1, 1].flatMap((side) =>
          [1.04, 1.12].map((y) => (
            <mesh
              key={`${side},${y}`}
              material={GOLD}
              position={[side * 0.055, y, 0.02]}
            >
              <icosahedronGeometry args={[0.014, 0]} />
            </mesh>
          )),
        )}
      </group>
      {/* The stand: a cradle under it, two legs behind. */}
      <mesh material={IRON} position={[0, 0.14, 0.04]}>
        <boxGeometry args={[0.3, 0.03, 0.12]} />
      </mesh>
      {[-0.1, 0.1].map((x) => (
        <mesh
          key={x}
          material={IRON}
          position={[x, 0.32, -0.12]}
          rotation-x={0.3}
        >
          <boxGeometry args={[0.025, 0.65, 0.025]} />
        </mesh>
      ))}
    </group>
  );
}

/** A small practice amp, its speaker toward +z. */
function Amp() {
  return (
    <group>
      <mesh material={IRON} position-y={0.25}>
        <boxGeometry args={[0.55, 0.5, 0.3]} />
      </mesh>
      <mesh material={GRILLE} position={[0, 0.21, 0.155]}>
        <boxGeometry args={[0.46, 0.3, 0.01]} />
      </mesh>
      <mesh material={GOLD} position={[0, 0.43, 0.155]}>
        <boxGeometry args={[0.48, 0.07, 0.01]} />
      </mesh>
      {[-0.12, 0, 0.12].map((x) => (
        <mesh
          key={x}
          material={KNOB}
          position={[x, 0.43, 0.17]}
          rotation-x={Math.PI / 2}
        >
          <cylinderGeometry args={[0.018, 0.018, 0.03, 6]} />
        </mesh>
      ))}
    </group>
  );
}
