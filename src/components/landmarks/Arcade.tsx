import { useEffect, useMemo } from "react";
import {
  CanvasTexture,
  NearestFilter,
  SRGBColorSpace,
} from "three";
import { textTexture } from "../../utils/textTexture";
import { GOLD, IRON, paint } from "./materials";

const CABINET = paint("#7b5bd6");
const TRIM = paint("#3fd0c9");
const INSIDE = paint("#3a2d63");
const BALL = paint("#ff5d73");
const BUTTONS = ["#ffd34d", "#ff8fb1", "#5cc8ff"];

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

/** An arcade cabinet with a glowing screen and a lit-up sign. */
export function Arcade() {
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
