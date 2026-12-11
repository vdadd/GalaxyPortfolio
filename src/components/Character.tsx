import { useEffect, useMemo } from "react";
import { CanvasTexture, DoubleSide, SRGBColorSpace } from "three";
import { useBodyMotion } from "../utils/bodyMotion";
import { paint } from "./landmarks/materials";

// Change these to restyle the character.
const SKIN = paint("#a0683f");
const HAIR = paint("#1c1a1d");
const HOODIE = paint("#1e407c"); // Penn State blue
const HOODIE_DARK = paint("#163064"); // pocket, cuffs, collar
const PANTS = paint("#9b9ea6"); // grey sweatpants
const PANTS_DARK = paint("#7f838c"); // their ankle cuffs
const SHOES = paint("#f4f4f4");
const SOLES = paint("#8a8d94");
const DARK = paint("#1f1f24"); // eyes, glasses, headphones
const WHITE = paint("#ffffff");
const MOUTH = paint("#5a3020");
const ACCENT = paint("#ff6b5b"); // headphone ear cups

// The hair is a cap over the top of the head. Seen from below, its
// inside would be invisible without a second side.
const HAIR_CAP = HAIR.clone();
HAIR_CAP.side = DoubleSide;

// Fonts every computer already has, like the signs use.
const FONT = "'Trebuchet MS', 'Segoe UI', Verdana, sans-serif";

/** White "PSU" letters on a see-through background. */
function letteringTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold 78px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PSU", 128, 52);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

// The hoodie's body is a capsule (a cylinder with rounded ends),
// squashed a bit front to back.
const BODY_RADIUS = 0.22;
// The pocket and letters sit on a slightly bigger cylinder, so they
// show just outside the body.
const LAYER = BODY_RADIUS + 0.004;
const BODY_SCALE: [number, number, number] = [1.15, 1, 0.85];

// The hips: the legs swing from here, and the upper body twists
// around them.
const HIP = 0.44;
// Right, then left. The character faces +z, so +x is its left.
const SIDES = [-1, 1];

/**
 * The player: a big-headed cartoon version of me, standing on
 * y = 0 and facing +z. Black hair, glasses, a Penn State hoodie,
 * grey sweatpants, white sneakers, headphones around the neck.
 * The legs, arms, upper body and head are separate groups, each
 * placed at its joint, so useBodyMotion can swing them.
 */
export function Character() {
  const rig = useBodyMotion();

  return (
    <group ref={rig.body}>
      {SIDES.map((side, i) => (
        <group
          key={side}
          ref={rig.legs[i]}
          position={[side * 0.11, HIP, 0]}
        >
          <Leg />
        </group>
      ))}

      {/* Everything above the hips. The inner group moves it back
          down, so each part keeps its height above the feet. */}
      <group ref={rig.upper} position-y={HIP}>
        <group position-y={-HIP}>
          <Hoodie />
          {/* Sleeves hanging at the sides from the shoulders. */}
          {SIDES.map((side, i) => (
            <group
              key={side}
              ref={rig.arms[i]}
              position={[side * 0.27, 0.9, 0]}
              rotation-z={side * 0.22}
            >
              <Arm />
            </group>
          ))}
          <Headphones />
          <group ref={rig.head} position-y={1.42}>
            <Head />
          </group>
        </group>
      </group>
    </group>
  );
}

/** A sneaker and a sweatpants leg, hanging from the hip. */
function Leg() {
  return (
    // Built standing on y = 0, then lowered so the hip is at 0.
    <group position-y={-HIP}>
      <mesh
        material={SHOES}
        position={[0, 0.075, 0.03]}
        rotation-x={Math.PI / 2}
        scale={[1, 1, 0.8]}
      >
        <capsuleGeometry args={[0.075, 0.13, 3, 8]} />
      </mesh>
      <mesh
        material={SOLES}
        position={[0, 0.02, 0.03]}
        rotation-x={Math.PI / 2}
        scale={[1, 1, 0.25]}
      >
        <capsuleGeometry args={[0.08, 0.13, 2, 8]} />
      </mesh>
      <mesh material={PANTS_DARK} position-y={0.16}>
        <cylinderGeometry args={[0.085, 0.09, 0.06, 8]} />
      </mesh>
      <mesh material={PANTS} position-y={0.3}>
        <capsuleGeometry args={[0.085, 0.16, 3, 8]} />
      </mesh>
    </group>
  );
}

/** The hoodie's body, pocket, letters, collar and hood. */
function Hoodie() {
  const lettering = useMemo(() => letteringTexture(), []);
  useEffect(() => () => lettering.dispose(), [lettering]);
  return (
    <>
      {/* The hoodie: body, front pocket, and the letters, which
          wrap around the chest on a thin slice of a cylinder. */}
      <mesh material={HOODIE} position-y={0.72} scale={BODY_SCALE}>
        <capsuleGeometry args={[BODY_RADIUS, 0.26, 4, 10]} />
      </mesh>
      <mesh material={HOODIE_DARK} position-y={0.62} scale={BODY_SCALE}>
        <cylinderGeometry
          args={[LAYER, LAYER, 0.11, 10, 1, true, -0.6, 1.2]}
        />
      </mesh>
      <mesh position-y={0.79} scale={BODY_SCALE}>
        <cylinderGeometry
          args={[LAYER, LAYER, 0.1, 12, 1, true, -0.75, 1.5]}
        />
        <meshStandardMaterial
          map={lettering}
          transparent
          alphaTest={0.5}
          roughness={0.85}
        />
      </mesh>
      {/* Collar, the hood bunched up behind the neck, and the
          drawstrings. */}
      <mesh
        material={HOODIE_DARK}
        position-y={1.04}
        rotation-x={Math.PI / 2}
      >
        <torusGeometry args={[0.15, 0.06, 6, 12]} />
      </mesh>
      <mesh
        material={HOODIE}
        position={[0, 1.02, -0.15]}
        scale={[0.22, 0.16, 0.11]}
      >
        <icosahedronGeometry args={[1, 1]} />
      </mesh>
      {[-0.06, 0.06].map((x) => (
        <mesh key={x} material={WHITE} position={[x, 0.93, 0.18]}>
          <cylinderGeometry args={[0.01, 0.01, 0.14, 4]} />
        </mesh>
      ))}
    </>
  );
}

/** A sleeve with a cuff and a hand, hanging from the shoulder. */
function Arm() {
  return (
    <>
      <mesh material={HOODIE} position-y={-0.16}>
        <capsuleGeometry args={[0.075, 0.2, 3, 8]} />
      </mesh>
      <mesh material={HOODIE_DARK} position-y={-0.3}>
        <cylinderGeometry args={[0.07, 0.07, 0.05, 8]} />
      </mesh>
      <mesh material={SKIN} position-y={-0.37}>
        <icosahedronGeometry args={[0.065, 1]} />
      </mesh>
    </>
  );
}

/**
 * Headphones resting around the neck: a band behind it, and an ear
 * cup on each side.
 */
function Headphones() {
  return (
    <>
      <mesh
        material={DARK}
        position-y={1.1}
        rotation-x={-Math.PI / 2}
      >
        <torusGeometry args={[0.26, 0.025, 6, 12, Math.PI]} />
      </mesh>
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * 0.26, 1.07, 0.04]}
          rotation-z={(side * Math.PI) / 2}
        >
          <mesh material={DARK}>
            <cylinderGeometry args={[0.085, 0.085, 0.07, 10]} />
          </mesh>
          <mesh material={ACCENT} position-y={side * -0.04}>
            <cylinderGeometry args={[0.06, 0.06, 0.02, 10]} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** The head, hair, face and glasses, centered on 0, 0, 0. */
function Head() {
  return (
    <>
      <mesh material={SKIN} scale={[0.36, 0.34, 0.34]}>
        <icosahedronGeometry args={[1, 2]} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          material={SKIN}
          position={[side * 0.35, -0.01, 0]}
          scale={[0.04, 0.07, 0.05]}
        >
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
      ))}
      {/* Short hair: a cap that hugs the head, tipped back so it
          reaches the nape but leaves the forehead clear, with a
          few tufts along the front. */}
      <mesh
        material={HAIR_CAP}
        rotation-x={-0.7}
        scale={[0.375, 0.36, 0.36]}
      >
        <sphereGeometry
          args={[1, 14, 8, 0, Math.PI * 2, 0, 1.65]}
        />
      </mesh>
      {[-0.6, -0.3, 0, 0.3, 0.6].map((a) => (
        <mesh
          key={a}
          material={HAIR}
          position={[Math.sin(a) * 0.33, 0.17, Math.cos(a) * 0.31]}
          rotation={[0.5, a, 0]}
          scale={[0.07, 0.04, 0.06]}
        >
          <icosahedronGeometry args={[1, 0]} />
        </mesh>
      ))}

      {/* Face: eyes with a shine, eyebrows, nose, and a smile. */}
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * 0.13}>
          <mesh
            material={DARK}
            position={[0, -0.01, 0.31]}
            scale={[0.04, 0.055, 0.02]}
          >
            <icosahedronGeometry args={[1, 1]} />
          </mesh>
          <mesh material={WHITE} position={[0.015, 0.01, 0.33]}>
            <icosahedronGeometry args={[0.012, 0]} />
          </mesh>
          <mesh material={HAIR} position={[0, 0.11, 0.31]}>
            <boxGeometry args={[0.1, 0.025, 0.02]} />
          </mesh>
        </group>
      ))}
      <mesh material={SKIN} position={[0, -0.07, 0.335]}>
        <icosahedronGeometry args={[0.03, 1]} />
      </mesh>
      <mesh
        material={MOUTH}
        position={[0, -0.14, 0.31]}
        rotation-z={Math.PI}
      >
        <torusGeometry args={[0.045, 0.012, 4, 8, Math.PI]} />
      </mesh>

      {/* Glasses: two round frames, a bridge, and arms that run
          back to the ears. */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh
            material={DARK}
            position={[side * 0.13, -0.01, 0.345]}
          >
            <torusGeometry args={[0.085, 0.016, 4, 12]} />
          </mesh>
          <mesh
            material={DARK}
            position={[side * 0.28, 0, 0.19]}
            rotation-y={-side * 0.35}
          >
            <boxGeometry args={[0.016, 0.016, 0.3]} />
          </mesh>
        </group>
      ))}
      <mesh material={DARK} position={[0, 0, 0.35]}>
        <boxGeometry args={[0.09, 0.016, 0.016]} />
      </mesh>
    </>
  );
}
