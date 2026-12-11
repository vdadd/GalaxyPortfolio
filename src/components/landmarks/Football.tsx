import { useEffect, useMemo } from "react";
import {
  CanvasTexture,
  ExtrudeGeometry,
  NearestFilter,
  SRGBColorSpace,
  Shape,
} from "three";
import { IRON, WOOD, paint } from "./materials";

const TURF = paint("#4f9a45");
const LINE = paint("#f4f4f4");
const COUCH = paint("#2e3a5c");
const CUSHION = paint("#3b4a72");
const LEATHER = paint("#8a4b25");
const TEE = paint("#ff8a3d");
// Black and gold for one team, navy and white for the other.
const TEAMS = ["#1c1c22", "#f2b632", "#1e3a6b", "#f4f4f4"];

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
 * Inside the game-day den: a turf rug with yard lines, a TV with
 * the game on, a couch, a ball on a kicking tee, and pennants and
 * bunting in both teams' colors. Standing on the floor at y = 0,
 * the open front toward +z.
 */
export function FootballRoom() {
  return (
    <group>
      <mesh material={TURF} position-y={0.01}>
        <boxGeometry args={[3.8, 0.02, 3]} />
      </mesh>
      {[-1.1, -0.55, 0, 0.55, 1.1].map((z) => (
        <mesh key={z} material={LINE} position={[0, 0.022, z]}>
          <boxGeometry args={[3.5, 0.005, 0.05]} />
        </mesh>
      ))}
      <Tv />
      <group position={[1.65, 0, 0.3]}>
        <Couch />
      </group>
      <group position={[-1.55, 0, 1.15]}>
        <BallOnTee />
      </group>
      {/* Two long pennants on the back wall. */}
      {[1.75, 1.3].map((y, i) => (
        <mesh
          key={y}
          geometry={PENNANT}
          material={paint(TEAMS[i * 2])}
          position={[-1.55, y, -1.635]}
          rotation-z={Math.PI / 2}
          scale={[1.4, 3.5, 1]}
        />
      ))}
      {/* Bunting along the beam over the way in. */}
      <mesh
        material={IRON}
        position={[0, 2.15, 1.58]}
        rotation-z={Math.PI / 2}
      >
        <cylinderGeometry args={[0.008, 0.008, 3.9, 4]} />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => (
        <mesh
          key={i}
          geometry={PENNANT}
          material={paint(TEAMS[i % TEAMS.length])}
          position={[-1.8 + i * 0.45, 2.15, 1.57]}
        />
      ))}
    </group>
  );
}

/** A TV on a low stand against the back wall, the game on. */
function Tv() {
  const screen = useMemo(() => fieldTexture(), []);
  useEffect(() => () => screen.dispose(), [screen]);
  return (
    <group position={[0.4, 0, -1.4]}>
      <mesh material={WOOD} position-y={0.25}>
        <boxGeometry args={[1.3, 0.5, 0.4]} />
      </mesh>
      <mesh material={IRON} position={[0, 0.95, -0.02]}>
        <boxGeometry args={[1.3, 0.76, 0.07]} />
      </mesh>
      <mesh position={[0, 0.95, 0.02]}>
        <planeGeometry args={[1.2, 0.66]} />
        <meshStandardMaterial
          map={screen}
          emissive="#ffffff"
          emissiveMap={screen}
          emissiveIntensity={0.7}
        />
      </mesh>
    </group>
  );
}

/** A comfy couch along the side wall, facing into the room. */
function Couch() {
  return (
    <group>
      <mesh material={COUCH} position-y={0.2}>
        <boxGeometry args={[0.7, 0.4, 1.5]} />
      </mesh>
      <mesh material={CUSHION} position={[-0.05, 0.44, 0]}>
        <boxGeometry args={[0.55, 0.1, 1.3]} />
      </mesh>
      <mesh material={COUCH} position={[0.27, 0.6, 0]}>
        <boxGeometry args={[0.18, 0.6, 1.5]} />
      </mesh>
      {[-0.7, 0.7].map((z) => (
        <mesh key={z} material={COUCH} position={[0, 0.5, z]}>
          <boxGeometry args={[0.7, 0.24, 0.12]} />
        </mesh>
      ))}
      {/* Pillows in team colors. */}
      {[-0.4, 0.4].map((z, i) => (
        <mesh
          key={z}
          material={paint(TEAMS[i * 2 + 1])}
          position={[0.12, 0.62, z]}
          rotation-z={-0.25}
        >
          <boxGeometry args={[0.1, 0.3, 0.3]} />
        </mesh>
      ))}
    </group>
  );
}

/** A football standing on its kicking tee. */
function BallOnTee() {
  return (
    <group>
      <mesh material={TEE} position-y={0.05}>
        <cylinderGeometry args={[0.05, 0.08, 0.1, 8]} />
      </mesh>
      <mesh
        material={LEATHER}
        position-y={0.26}
        scale={[0.1, 0.16, 0.1]}
      >
        <icosahedronGeometry args={[1, 1]} />
      </mesh>
      <mesh material={LINE} position={[0, 0.27, 0.095]}>
        <boxGeometry args={[0.015, 0.1, 0.01]} />
      </mesh>
      {[0.24, 0.27, 0.3].map((y) => (
        <mesh key={y} material={LINE} position={[0, y, 0.098]}>
          <boxGeometry args={[0.04, 0.01, 0.01]} />
        </mesh>
      ))}
    </group>
  );
}

/** The game on TV: a field from above, in chunky pixels. */
function fieldTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 48;
  canvas.height = 26;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Mowed stripes, end zones, and the yard lines.
    for (let x = 0; x < 48; x += 4) {
      ctx.fillStyle = x % 8 ? "#3f8f3a" : "#4aa344";
      ctx.fillRect(x, 0, 4, 26);
    }
    ctx.fillStyle = TEAMS[0];
    ctx.fillRect(0, 0, 5, 26);
    ctx.fillStyle = TEAMS[2];
    ctx.fillRect(43, 0, 5, 26);
    ctx.fillStyle = "#ffffff";
    for (let x = 9; x < 43; x += 5) ctx.fillRect(x, 0, 1, 26);
    // Two teams lined up, and the ball between them.
    [6, 10, 13, 16, 20].forEach((y, i) => {
      ctx.fillStyle = TEAMS[i % 2];
      ctx.fillRect(21, y, 2, 2);
      ctx.fillStyle = TEAMS[2 + (i % 2)];
      ctx.fillRect(26, y, 2, 2);
    });
    ctx.fillStyle = "#8a4b25";
    ctx.fillRect(24, 13, 1, 1);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  return texture;
}
