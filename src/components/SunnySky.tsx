import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  Fog,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import { makeRandom } from "../utils/noise";
import { sky } from "../utils/dayNight";

const SKY_RADIUS = 1500; // far bigger than the galaxy, so the sky always surrounds you

// The sky's colours at each time of day: straight up (top), at eye
// level (edge) and straight down (bottom), since the planets float in
// open sky.
const DAY = { top: "#3f97ec", edge: "#d9f3ff", bottom: "#7cc4f5" };
// Sunset: lavender overhead, peach at the horizon, rose below.
const DUSK = { top: "#5d5fc4", edge: "#ffb37a", bottom: "#c87fb8" };
// Night: deep space blue, a little lighter round the middle.
const NIGHT = { top: "#050a26", edge: "#10225e", bottom: "#07103a" };
// The glowing clouds of gas and dust at night: blue, teal, violet and
// a sea green, like the galaxy backdrops of Super Mario Galaxy.
const NEBULA = ["#1f5fd1", "#1fb8c4", "#7a3cd0", "#23a079"];

// Fog and the empty background follow the sky's colour at eye level.
const FOG_COLOURS = [new Color(DAY.edge), new Color("#f4b48f"), new Color("#132a6a")];

// The sun sits high, to the right and behind the usual camera angle,
// so it lights the side of each planet you're looking at. At sunset
// it sinks toward the horizon; at night the moon takes its place.
const SUN_WAY = new Vector3(0.5, 0.8, 0.6).normalize();
const SUN_DISTANCE = 1100;

const VERTEX = /* glsl */ `
varying vec3 vWay;
void main() {
  vWay = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec3 vWay;
uniform float night;
uniform float dusk;
uniform float time;
uniform vec3 sunWay;
uniform vec3 dayTop, dayEdge, dayBottom;
uniform vec3 duskTop, duskEdge, duskBottom, duskGlow;
uniform vec3 nightTop, nightEdge, nightBottom;
uniform vec3 nebulaBlue, nebulaTeal, nebulaViolet, nebulaGreen;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

// Smooth random values in space, for the nebula clouds.
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

float fbm(vec3 p) {
  float sum = 0.0;
  float size = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += size * noise(p);
    p = p * 2.03 + 1.7;
    size *= 0.5;
  }
  return sum;
}

// One layer of stars: the sky is cut into cells, and some cells hold
// a star at a random spot. Each one twinkles at its own pace. Tiny
// stars are kept at least a pixel wide, dimmed to match, so they
// don't flicker as the camera moves.
vec3 stars(vec3 way, float cells, float share, float bright) {
  vec3 p = way * cells;
  vec3 cell = floor(p);
  float pick = hash(cell);
  if (pick > share) return vec3(0.0);
  vec3 spot = vec3(hash(cell + 1.3), hash(cell + 2.7), hash(cell + 4.1)) * 0.6 + 0.2;
  float gap = length(fract(p) - spot);
  float size = 0.06 + 0.1 * hash(cell + 5.9);
  float pixel = length(fwidth(p)) * 0.7;
  float drawn = max(size, pixel);
  float glow = smoothstep(drawn, 0.0, gap) * (size * size) / (drawn * drawn);
  float twinkle = 0.55 + 0.45 * sin(time * (0.8 + 2.5 * hash(cell + 7.7)) + pick * 60.0);
  // Mostly white, some blue, some gold.
  float hue = hash(cell + 9.1);
  vec3 tint = hue < 0.2 ? vec3(0.75, 0.85, 1.0) : hue > 0.85 ? vec3(1.0, 0.85, 0.6) : vec3(1.0);
  return tint * glow * twinkle * bright;
}

// Now and then at night a shooting star streaks across the upper sky.
vec3 shootingStar(vec3 way) {
  float every = 7.0;
  float slot = floor(time / every);
  float age = time - slot * every;
  float life = 0.9;
  if (age > life) return vec3(0.0);
  // Where it starts and which way it goes, new each time.
  vec3 start = normalize(vec3(hash(vec3(slot, 1, 2)) - 0.5, 0.45 + 0.5 * hash(vec3(slot, 3, 4)), hash(vec3(slot, 5, 6)) - 0.5));
  vec3 across = normalize(cross(start, vec3(hash(vec3(slot, 7, 8)) - 0.5, 1.0, 0.3)));
  vec3 side = cross(start, across);
  float along = atan(dot(way, across), dot(way, start));
  float head = age / life * 0.6;
  float tail = 0.18;
  float off = abs(dot(way, side));
  float width = max(0.0012, length(fwidth(way)) * 0.8);
  float onLine = smoothstep(width, 0.0, off);
  float inStreak = step(head - tail, along) * step(along, head) * (along - (head - tail)) / tail;
  float fade = 1.0 - age / life;
  return vec3(1.0, 0.95, 0.85) * onLine * inStreak * fade * 3.0;
}

void main() {
  vec3 way = normalize(vWay);
  float up = way.y;

  vec3 day = up >= 0.0 ? mix(dayEdge, dayTop, pow(up, 0.6)) : mix(dayEdge, dayBottom, pow(-up, 0.6));

  vec3 evening = up >= 0.0 ? mix(duskEdge, duskTop, pow(up, 0.5)) : mix(duskEdge, duskBottom, pow(-up, 0.6));
  // A warm glow on the sun's side of the sky.
  float towardSun = max(dot(way, normalize(vec3(sunWay.x, 0.0, sunWay.z))), 0.0);
  evening += duskGlow * pow(towardSun, 4.0) * (1.0 - abs(up)) * 0.7;

  vec3 space = mix(nightEdge, nightTop, pow(abs(up), 0.6));
  if (up < 0.0) space = mix(nightEdge, nightBottom, pow(-up, 0.6));
  // A broad, slowly turning band across the sky, like the Milky Way,
  // where the clouds and stars gather.
  vec3 bandAxis = normalize(vec3(0.35, 1.0, 0.5));
  float band = exp(-pow(dot(way, bandAxis) * 2.6, 2.0));
  vec3 q = way * 2.4 + vec3(time * 0.004, 0.0, 0.0);
  float cloud = smoothstep(0.38, 0.8, fbm(q)) * (0.3 + 0.9 * band);
  float mixA = smoothstep(0.35, 0.65, fbm(q * 1.6 + 5.2));
  float mixB = smoothstep(0.5, 0.75, fbm(q * 0.8 + 11.0));
  vec3 gas = mix(nebulaBlue, nebulaTeal, mixA);
  gas = mix(gas, nebulaViolet, mixB * 0.8);
  gas = mix(gas, nebulaGreen, smoothstep(0.55, 0.8, fbm(q * 1.2 + 23.0)) * 0.6);
  // Brighter wisps inside the clouds.
  float wisp = smoothstep(0.55, 0.9, fbm(q * 3.0 + 2.0));
  space += gas * cloud * (0.8 + 0.9 * wisp);
  // Dust: tiny dim stars everywhere, more in the band; then fewer,
  // brighter ones.
  space += stars(way, 260.0, 0.28 + 0.35 * band, 0.9);
  space += stars(way, 120.0, 0.12 + 0.12 * band, 1.6);
  space += stars(way, 55.0, 0.05, 2.4);
  space += shootingStar(way) * step(0.0, up);

  vec3 colour = mix(day, evening, dusk);
  colour = mix(colour, space, night);
  gl_FragColor = vec4(colour, 1.0);
}
`;

const BIG_STARS = 260;

const SPARKLE_VERTEX = /* glsl */ `
attribute float size;
attribute float seed;
attribute vec3 tint;
uniform float time;
uniform float night;
uniform float pixelRatio;
varying float vGlow;
varying vec3 vTint;
varying float vTurn;
void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * view;
  float twinkle = 0.6 + 0.4 * sin(time * (0.7 + 1.8 * seed) + seed * 40.0);
  vGlow = twinkle * night;
  vTint = tint;
  vTurn = seed * 6.28;
  gl_PointSize = size * pixelRatio * (0.8 + 0.4 * twinkle);
}
`;

// Each big star is a little four-pointed sparkle: a bright middle
// and two thin rays crossing it.
const SPARKLE_FRAGMENT = /* glsl */ `
varying float vGlow;
varying vec3 vTint;
varying float vTurn;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float c = cos(vTurn * 0.1), s = sin(vTurn * 0.1);
  p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  float core = exp(-dot(p, p) * 30.0);
  float rays = exp(-abs(p.x) * 40.0) * exp(-abs(p.y) * 3.5) + exp(-abs(p.y) * 40.0) * exp(-abs(p.x) * 3.5);
  float halo = exp(-dot(p, p) * 6.0) * 0.25;
  float light = (core * 2.0 + rays + halo) * vGlow;
  if (light < 0.003) discard;
  gl_FragColor = vec4(vTint * light, 1.0);
}
`;

/** Big sparkling stars, scattered over the night sky. */
function makeBigStars() {
  const random = makeRandom(4242);
  const positions = new Float32Array(BIG_STARS * 3);
  const sizes = new Float32Array(BIG_STARS);
  const seeds = new Float32Array(BIG_STARS);
  const tints = new Float32Array(BIG_STARS * 3);
  const palette = [new Color(3, 3, 3.2), new Color(2.2, 2.6, 3.6), new Color(3.4, 2.8, 1.8), new Color(2.6, 2.2, 3.4)];
  const way = new Vector3();
  for (let i = 0; i < BIG_STARS; i++) {
    // An even spread over the whole sphere.
    const y = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const r = Math.sqrt(1 - y * y);
    way.set(r * Math.cos(angle), y, r * Math.sin(angle));
    way.multiplyScalar(SKY_RADIUS * 0.9).toArray(positions, i * 3);
    // Mostly small, a few big.
    sizes[i] = 7 + Math.pow(random(), 3) * 26;
    seeds[i] = random();
    palette[Math.floor(random() * palette.length)].toArray(tints, i * 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("size", new BufferAttribute(sizes, 1));
  geometry.setAttribute("seed", new BufferAttribute(seeds, 1));
  geometry.setAttribute("tint", new BufferAttribute(tints, 3));
  return geometry;
}

// The moon: a ball lit from one side, so only a fat crescent shows;
// its dark side lets the sky through.
const MOON_VERTEX = /* glsl */ `
varying vec3 vNormal;
void main() {
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const MOON_FRAGMENT = /* glsl */ `
varying vec3 vNormal;
uniform vec3 lightWay;
uniform float night;
void main() {
  float lit = smoothstep(-0.05, 0.25, dot(normalize(vNormal), lightWay));
  if (lit * night < 0.01) discard;
  gl_FragColor = vec4(vec3(2.6, 2.5, 2.1) * lit, lit * night);
}
`;

const toColour = (hex: string) => new Color(hex);

// The fill light from the whole sky: its colour from above and from
// below (light bouncing off the ground), and its strength.
const FILL = {
  day: { sky: new Color("#cfeaff"), ground: new Color("#6fae5a"), strength: 1.1 },
  dusk: { sky: new Color("#ffc6a6"), ground: new Color("#7a6458"), strength: 0.95 },
  night: { sky: new Color("#5468c8"), ground: new Color("#26305a"), strength: 0.85 },
};

// The sky, the big stars and the moon, each drawn by its own shader.
const SKY = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      night: { value: 0 },
      dusk: { value: 0 },
      time: { value: 0 },
      sunWay: { value: SUN_WAY.clone() },
      dayTop: { value: toColour(DAY.top) },
      dayEdge: { value: toColour(DAY.edge) },
      dayBottom: { value: toColour(DAY.bottom) },
      duskTop: { value: toColour(DUSK.top) },
      duskEdge: { value: toColour(DUSK.edge) },
      duskBottom: { value: toColour(DUSK.bottom) },
      duskGlow: { value: toColour("#ff8a4a") },
      nightTop: { value: toColour(NIGHT.top) },
      nightEdge: { value: toColour(NIGHT.edge) },
      nightBottom: { value: toColour(NIGHT.bottom) },
      nebulaBlue: { value: toColour(NEBULA[0]) },
      nebulaTeal: { value: toColour(NEBULA[1]) },
      nebulaViolet: { value: toColour(NEBULA[2]) },
      nebulaGreen: { value: toColour(NEBULA[3]) },
    },
  });

const SPARKLES = new ShaderMaterial({
    vertexShader: SPARKLE_VERTEX,
    fragmentShader: SPARKLE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    fog: false,
    uniforms: { time: { value: 0 }, night: { value: 0 }, pixelRatio: { value: 1 } },
  });

const MOON = new ShaderMaterial({
    vertexShader: MOON_VERTEX,
    fragmentShader: MOON_FRAGMENT,
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      // Lit from the upper left, as seen from the planets.
      lightWay: { value: new Vector3(-0.8, 0.5, 0.35).normalize() },
      night: { value: 0 },
    },
  });

/**
 * The sky all round: blue by day, gold and rose at sunset, and at
 * night deep space full of glowing clouds and twinkling stars. Also
 * the sun, the moon, the sky's soft fill light and the fog's colour.
 */
export function SunnySky() {
  const bigStars = useMemo(() => makeBigStars(), []);
  const skyGeometry = useMemo(() => new SphereGeometry(SKY_RADIUS, 64, 32), []);

  const sun = useRef<Mesh>(null);
  const sunCore = useRef<MeshBasicMaterial>(null);
  const sunHalo = useRef<MeshBasicMaterial>(null);
  const moonGlow = useRef<MeshBasicMaterial>(null);
  const fill = useRef<HemisphereLight>(null);
  const sunWay = useMemo(() => new Vector3(), []);

  useFrame(({ scene, gl }) => {
    const { night, dusk, sunDown, time } = sky;
    const u = SKY.uniforms;
    u.night.value = night;
    u.dusk.value = dusk;
    u.time.value = time;
    SPARKLES.uniforms.time.value = time;
    SPARKLES.uniforms.night.value = night;
    SPARKLES.uniforms.pixelRatio.value = gl.getPixelRatio();
    MOON.uniforms.night.value = night;

    // The sun sinks along its own bearing, down to the horizon.
    sunWay.set(SUN_WAY.x, SUN_WAY.y * (1 - sunDown) - 0.12 * sunDown, SUN_WAY.z).normalize();
    u.sunWay.value.copy(sunWay);
    sun.current?.position.copy(sunWay).multiplyScalar(SUN_DISTANCE);
    // Bigger and orange low in the sky; gone at night.
    const shown = 1 - night;
    sun.current?.scale.setScalar(1 + 0.5 * sunDown);
    if (sun.current) sun.current.visible = shown > 0.01;
    if (sunCore.current) {
      sunCore.current.color.setRGB(5, 4.8 - 1.8 * dusk, 4.2 - 2.8 * dusk);
      sunCore.current.opacity = shown;
    }
    if (sunHalo.current) {
      sunHalo.current.color.set("#fff2b3").lerp(new Color("#ff9a55"), dusk);
      sunHalo.current.opacity = 0.25 * shown + 0.2 * dusk;
    }
    if (moonGlow.current) moonGlow.current.opacity = 0.12 * night;

    // The sky's fill light and the fog take on the time of day.
    const light = fill.current;
    if (light) {
      light.color.copy(FILL.day.sky).lerp(FILL.dusk.sky, dusk).lerp(FILL.night.sky, night);
      light.groundColor.copy(FILL.day.ground).lerp(FILL.dusk.ground, dusk).lerp(FILL.night.ground, night);
      light.intensity = FILL.day.strength + (FILL.dusk.strength - FILL.day.strength) * dusk + (FILL.night.strength - FILL.day.strength) * night;
    }
    if (scene.fog instanceof Fog) {
      scene.fog.color.copy(FOG_COLOURS[0]).lerp(FOG_COLOURS[1], dusk).lerp(FOG_COLOURS[2], night);
    }
    if (scene.background instanceof Color && scene.fog) scene.background.copy(scene.fog.color);
  });

  return (
    <>
      {/* Shown for the instant before the sky draws, so there's no dark flash. */}
      <color attach="background" args={[DAY.edge]} />
      {/* Far-off things fade into the colour at the horizon, like haze. */}
      <fog attach="fog" args={[DAY.edge, 160, 650]} />

      {/* Soft fill light from the whole sky, and bouncing up off the ground. */}
      <hemisphereLight ref={fill} args={["#cfeaff", "#6fae5a", 1.1]} />
      {/* The sunlight itself, with its shadows, is in SunLight.tsx. */}

      {/* The inside of a huge ball, painted by the shader above. */}
      <mesh geometry={skyGeometry} material={SKY} userData={{ noShadow: true }} renderOrder={-10} />
      <points geometry={bigStars} material={SPARKLES} frustumCulled={false} renderOrder={-9} />

      {/* The sun: a bright disc with a faint glow around it. */}
      <group ref={sun} position={SUN_WAY.clone().multiplyScalar(SUN_DISTANCE)}>
        <mesh>
          <sphereGeometry args={[40, 24, 12]} />
          {/* Far brighter than white, so it glows (see Bloom in Effects.tsx). */}
          <meshBasicMaterial ref={sunCore} color={[5, 4.8, 4.2]} transparent fog={false} toneMapped={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[75, 24, 12]} />
          <meshBasicMaterial
            ref={sunHalo}
            color="#fff2b3"
            transparent
            opacity={0.25}
            depthWrite={false}
            fog={false}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* The moon, where the sun stood by day, so its light falls the same way. */}
      <group position={SUN_WAY.clone().multiplyScalar(SUN_DISTANCE)}>
        <mesh material={MOON} userData={{ noShadow: true }}>
          <sphereGeometry args={[46, 32, 16]} />
        </mesh>
        <mesh>
          <sphereGeometry args={[110, 24, 12]} />
          <meshBasicMaterial
            ref={moonGlow}
            color="#9fc2ff"
            transparent
            opacity={0}
            depthWrite={false}
            fog={false}
            toneMapped={false}
          />
        </mesh>
      </group>
    </>
  );
}
