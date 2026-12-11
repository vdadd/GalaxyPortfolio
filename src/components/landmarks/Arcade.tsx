import { useEffect, useMemo } from "react";
import {
  CanvasTexture,
  NearestFilter,
  SRGBColorSpace,
} from "three";
import { textTexture } from "../../utils/textTexture";
import { GOLD, IRON, WOOD, paint } from "./materials";

const CABINET = paint("#7b5bd6");
const TRIM = paint("#3fd0c9");
const INSIDE = paint("#3a2d63");
const BALL = paint("#ff5d73");
const BUTTONS = ["#ffd34d", "#ff8fb1", "#5cc8ff"];
const RUG = paint("#3a2d63");
const SEAT = paint("#d64b3f");
const BEANBAG = paint("#9b7be0");

// A tiny rocket of our own, drawn one pixel per letter.
const ROCKET = ["..R..", ".RWR.", ".WBW.", ".WWW.", "RW.WR", "O...O"];
const PIXEL: Record<string, string> = {
  R: "#ff5d73",
  W: "#f2f2f2",
  B: "#5cc8ff",
  O: "#ffb340",
};
const STARS = [[3, 3], [12, 6], [25, 4], [29, 13], [6, 15], [18, 2]];

/** The game screen: a few stars and a rocket, in chunky pixels. */
function screenTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 24;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#14123a";
    ctx.fillRect(0, 0, 32, 24);
    ctx.fillStyle = "#ffffff";
    for (const [x, y] of STARS) ctx.fillRect(x, y, 1, 1);
    ROCKET.forEach((row, y) =>
      [...row].forEach((letter, x) => {
        if (letter === ".") return;
        ctx.fillStyle = PIXEL[letter];
        ctx.fillRect(13 + x, 9 + y, 1, 1);
      }),
    );
    ctx.fillStyle = "#3fd0c9";
    ctx.fillRect(0, 22, 32, 1); // the ground
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  // Keep pixels as hard-edged squares instead of blurring them.
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  return texture;
}

/**
 * Inside the game den: an arcade cabinet, a desk with a computer
 * and a gaming chair, a beanbag, and a poster. Standing on the
 * floor at y = 0, the open front toward +z.
 */
export function GameRoom() {
  const poster = useMemo(() => screenTexture(), []);
  useEffect(() => () => poster.dispose(), [poster]);
  return (
    <group>
      <mesh material={RUG} position={[0.2, 0.01, 0.2]}>
        <boxGeometry args={[2.6, 0.02, 1.8]} />
      </mesh>
      <group
        position={[1.35, 0, -1.15]}
        rotation-y={-0.35}
        scale={0.78}
      >
        <Cabinet />
      </group>
      <group position={[-1.05, 0, -1.35]}>
        <Desk />
      </group>
      <group position={[-1.05, 0, -0.7]}>
        <Chair />
      </group>
      <mesh
        material={BEANBAG}
        position={[1.45, 0.28, 0.75]}
        scale={[0.42, 0.3, 0.42]}
      >
        <icosahedronGeometry args={[1, 1]} />
      </mesh>
      {/* The arcade game's rocket, framed on the back wall. */}
      <mesh material={WOOD} position={[0.2, 1.55, -1.625]}>
        <boxGeometry args={[0.6, 0.48, 0.03]} />
      </mesh>
      <mesh position={[0.2, 1.55, -1.605]}>
        <planeGeometry args={[0.52, 0.4]} />
        <meshStandardMaterial map={poster} roughness={0.9} />
      </mesh>
    </group>
  );
}

/** An arcade cabinet with a glowing screen and a lit-up sign. */
function Cabinet() {
  const screen = useMemo(() => screenTexture(), []);
  const marquee = useMemo(
    () =>
      textTexture(["ARCADE"], {
        width: 256,
        height: 80,
        background: "#ffd84d",
        ink: "#6b2fbf",
      }),
    [],
  );
  useEffect(
    () => () => {
      screen.dispose();
      marquee.dispose();
    },
    [screen, marquee],
  );

  return (
    <group>
      {/* A low base that reaches below the ground on any slope. */}
      <mesh material={INSIDE} position-y={-0.55}>
        <boxGeometry args={[1.4, 1.4, 1.3]} />
      </mesh>
      {/* The body, two side panels, and the lower front. */}
      <mesh material={INSIDE} position={[0, 1.2, -0.15]}>
        <boxGeometry args={[0.95, 2.1, 0.7]} />
      </mesh>
      {[-0.5, 0.5].map((x) => (
        <mesh key={x} material={CABINET} position={[x, 1.25, 0]}>
          <boxGeometry args={[0.08, 2.2, 1]} />
        </mesh>
      ))}
      <mesh material={CABINET} position={[0, 0.62, 0.42]}>
        <boxGeometry args={[0.92, 0.95, 0.08]} />
      </mesh>
      <mesh material={GOLD} position={[0, 0.75, 0.47]}>
        <boxGeometry args={[0.16, 0.2, 0.02]} />
      </mesh>

      {/* Control panel with a joystick and three buttons. */}
      <mesh material={TRIM} position={[0, 1.12, 0.45]} rotation-x={0.3}>
        <boxGeometry args={[0.92, 0.1, 0.45]} />
      </mesh>
      <mesh material={IRON} position={[-0.2, 1.27, 0.45]}>
        <cylinderGeometry args={[0.025, 0.025, 0.22, 5]} />
      </mesh>
      <mesh material={BALL} position={[-0.2, 1.39, 0.45]}>
        <icosahedronGeometry args={[0.07, 0]} />
      </mesh>
      {BUTTONS.map((color, i) => (
        <mesh
          key={color}
          material={paint(color)}
          position={[0.06 + i * 0.13, 1.18, 0.5]}
          rotation-x={0.3}
        >
          <cylinderGeometry args={[0.045, 0.045, 0.05, 8]} />
        </mesh>
      ))}

      {/* Screen and sign glow by themselves (emissive). The screen
          leans back, so it sits far enough forward that its top
          edge stays in front of the body. */}
      <mesh position={[0, 1.6, 0.29]} rotation-x={-0.25}>
        <planeGeometry args={[0.76, 0.6]} />
        <meshStandardMaterial
          map={screen}
          emissive="#ffffff"
          emissiveMap={screen}
          emissiveIntensity={0.9}
        />
      </mesh>
      <mesh material={CABINET} position={[0, 2.12, 0.21]}>
        <boxGeometry args={[0.92, 0.32, 0.1]} />
      </mesh>
      <mesh position={[0, 2.12, 0.27]}>
        <planeGeometry args={[0.86, 0.26]} />
        <meshStandardMaterial
          map={marquee}
          emissive="#ffffff"
          emissiveMap={marquee}
          emissiveIntensity={0.6}
        />
      </mesh>
    </group>
  );
}

/** A desk with a computer on it and the tower underneath. */
function Desk() {
  const screen = useMemo(() => worldTexture(), []);
  useEffect(() => () => screen.dispose(), [screen]);
  return (
    <group>
      <mesh material={WOOD} position-y={0.74}>
        <boxGeometry args={[1.3, 0.05, 0.55]} />
      </mesh>
      {[-0.6, 0.6].flatMap((x) =>
        [-0.22, 0.22].map((z) => (
          <mesh
            key={`${x},${z}`}
            material={IRON}
            position={[x, 0.36, z]}
          >
            <boxGeometry args={[0.05, 0.72, 0.05]} />
          </mesh>
        )),
      )}
      {/* The monitor on its stand, a world on the screen. */}
      <mesh material={IRON} position={[0, 0.77, -0.1]}>
        <boxGeometry args={[0.25, 0.02, 0.15]} />
      </mesh>
      <mesh material={IRON} position={[0, 0.88, -0.12]}>
        <boxGeometry args={[0.06, 0.2, 0.04]} />
      </mesh>
      <mesh material={IRON} position={[0, 1.12, -0.1]}>
        <boxGeometry args={[0.75, 0.45, 0.04]} />
      </mesh>
      <mesh position={[0, 1.12, -0.078]}>
        <planeGeometry args={[0.7, 0.4]} />
        <meshStandardMaterial
          map={screen}
          emissive="#ffffff"
          emissiveMap={screen}
          emissiveIntensity={0.7}
        />
      </mesh>
      {/* Keyboard with a glowing strip, and a mouse. */}
      <mesh material={IRON} position={[0, 0.775, 0.1]}>
        <boxGeometry args={[0.45, 0.02, 0.14]} />
      </mesh>
      <mesh position={[0, 0.787, 0.17]}>
        <boxGeometry args={[0.43, 0.005, 0.01]} />
        <meshStandardMaterial
          color="#3fd0c9"
          emissive="#3fd0c9"
          emissiveIntensity={0.8}
        />
      </mesh>
      <mesh material={IRON} position={[0.32, 0.775, 0.1]}>
        <boxGeometry args={[0.05, 0.02, 0.08]} />
      </mesh>
      {/* The tower under the desk, lit up down its front. */}
      <mesh material={IRON} position={[0.42, 0.23, 0]}>
        <boxGeometry args={[0.2, 0.45, 0.45]} />
      </mesh>
      <mesh position={[0.42, 0.23, 0.23]}>
        <boxGeometry args={[0.02, 0.35, 0.01]} />
        <meshStandardMaterial
          color="#c79bff"
          emissive="#c79bff"
          emissiveIntensity={0.8}
        />
      </mesh>
    </group>
  );
}

/** A gaming chair, turned to the desk (toward -z). */
function Chair() {
  return (
    <group>
      <mesh material={IRON} position-y={0.04}>
        <boxGeometry args={[0.5, 0.04, 0.08]} />
      </mesh>
      <mesh material={IRON} position-y={0.04}>
        <boxGeometry args={[0.08, 0.04, 0.5]} />
      </mesh>
      <mesh material={IRON} position-y={0.24}>
        <cylinderGeometry args={[0.03, 0.03, 0.36, 6]} />
      </mesh>
      <mesh material={SEAT} position-y={0.45}>
        <boxGeometry args={[0.45, 0.08, 0.45]} />
      </mesh>
      <mesh material={SEAT} position={[0, 0.85, 0.21]}>
        <boxGeometry args={[0.45, 0.7, 0.08]} />
      </mesh>
      <mesh material={IRON} position={[0, 0.8, 0.255]}>
        <boxGeometry args={[0.2, 0.6, 0.01]} />
      </mesh>
      {[-0.25, 0.25].map((x) => (
        <mesh key={x} material={IRON} position={[x, 0.6, 0]}>
          <boxGeometry args={[0.05, 0.05, 0.35]} />
        </mesh>
      ))}
    </group>
  );
}

/** The computer's screen: blocky hills under a big sky. */
function worldTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 48;
  canvas.height = 27;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#8fd3ff";
    ctx.fillRect(0, 0, 48, 27);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(6, 4, 8, 2); // a cloud
    ctx.fillRect(32, 6, 10, 2);
    // Hills, a step at a time, then grass on top of dirt.
    const hills = [14, 13, 13, 12, 12, 13, 14, 15, 15, 14, 12, 11];
    hills.forEach((top, i) => {
      ctx.fillStyle = "#7a5230";
      ctx.fillRect(i * 4, top + 2, 4, 27 - top);
      ctx.fillStyle = "#5fcf8a";
      ctx.fillRect(i * 4, top, 4, 2);
    });
    ctx.fillStyle = "#2f8a4f"; // a blocky tree
    ctx.fillRect(34, 6, 6, 5);
    ctx.fillStyle = "#7a5230";
    ctx.fillRect(36, 11, 2, 4);
    ctx.fillStyle = "#ffffff"; // and a crosshair in the middle
    ctx.fillRect(23, 11, 3, 1);
    ctx.fillRect(24, 10, 1, 3);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  return texture;
}
