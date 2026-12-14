import { BackSide, BufferAttribute, Color, SphereGeometry, Vector3 } from "three";

const SKY_RADIUS = 1500; // far bigger than the galaxy, so the sky always surrounds you
const HORIZON_HEX = "#d9f3ff";
const ZENITH = new Color("#3f97ec"); // straight up: deep, clear blue
const HORIZON = new Color(HORIZON_HEX); // eye level: pale, hazy blue
const NADIR = new Color("#7cc4f5"); // straight down: soft blue (the planets float in open sky)

// The sun sits high, to the right and behind the usual camera angle, so it lights
// the side of each planet you're looking at.
const SUN_POSITION = new Vector3(0.5, 0.8, 0.6).normalize().multiplyScalar(1100);

/** A huge ball around everything, colored on the inside from deep blue (top) to pale (horizon). */
function makeSkyGeometry() {
  const geometry = new SphereGeometry(SKY_RADIUS, 32, 16);
  const position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  const c = new Color();
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) / SKY_RADIUS; // -1 at the very bottom, 1 at the very top
    // Math.pow(..., 0.6) makes the blue deepen quickly as you look up from the horizon.
    if (y >= 0) c.lerpColors(HORIZON, ZENITH, Math.pow(y, 0.6));
    else c.lerpColors(HORIZON, NADIR, Math.pow(-y, 0.6));
    c.toArray(colors, i * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  return geometry;
}

const SKY_GEOMETRY = makeSkyGeometry();

export function SunnySky() {
  return (
    <>
      {/* Shown for the instant before the sky draws, so there's no dark flash. */}
      <color attach="background" args={[HORIZON_HEX]} />
      {/* Far-off things fade into the horizon color, like haze on a clear day. */}
      <fog attach="fog" args={[HORIZON_HEX, 160, 650]} />

      {/* Soft fill light: sky-blue from above, grass-green bouncing up from below. */}
      <hemisphereLight args={["#cfeaff", "#6fae5a", 1.1]} />
      {/* The sunlight itself, with its shadows, is in SunLight.tsx. */}

      {/* BackSide paints the inside of the ball, which is the side you see from within.
          toneMapped={false} keeps the sky colors exactly as written above. */}
      <mesh geometry={SKY_GEOMETRY}>
        <meshBasicMaterial vertexColors side={BackSide} fog={false} toneMapped={false} />
      </mesh>

      {/* The sun: a bright disc with a faint glow around it. */}
      <group position={SUN_POSITION}>
        <mesh>
          <sphereGeometry args={[40, 24, 12]} />
          {/* Far brighter than white, so it glows (see Bloom in Effects.tsx). */}
          <meshBasicMaterial color={[5, 4.8, 4.2]} fog={false} toneMapped={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[75, 24, 12]} />
          <meshBasicMaterial
            color="#fff2b3"
            transparent
            opacity={0.25}
            depthWrite={false}
            fog={false}
            toneMapped={false}
          />
        </mesh>
      </group>
    </>
  );
}
