import { Color, MeshStandardMaterial, Vector3 } from "three";
import { sky } from "../utils/dayNight";

/**
 * The look of every pond's water, worked out on the graphics card
 * for each pixel, so it needs no textures:
 *  - colour by depth: deep blue in the middle, a clear pale
 *    turquoise in the shallows, where you can see the sand through it
 *  - Fresnel: looking straight down you see the water's own colour;
 *    toward the far shore, at a low angle, it mirrors the sky
 *  - ripples that wander across it, and little points of sunlight
 *    that glint and twinkle on them
 *  - a soft band of white foam along the shore, breathing in and out
 *  - it follows the time of day (see dayNight.ts): the mirrored sky
 *    turns peach and lavender at sunset and deep starry navy at
 *    night, the sun's glints become the moon's soft silver ones,
 *    and a few stars twinkle in the reflection
 *
 * Each point of the water's shape carries a `depth`: how deep the
 * water is right there (see makeWater in Water.tsx).
 */

// Little waves: each point bobs up and down by up to RIPPLE units.
export const RIPPLE = 0.035;

// The sun's way, as in SunnySky.tsx. At night the moon hangs in the
// same spot, so its glints come from the same way.
const SUN = new Vector3(0.5, 0.8, 0.6).normalize();
// The sky the water mirrors (as in SunnySky.tsx): overhead, at the
// horizon and below it. By day...
const ZENITH = new Color("#3f97ec");
const HORIZON = new Color("#d9f3ff");
const NADIR = new Color("#7cc4f5");
// ...at sunset and sunrise (lavender overhead, peach low down)...
const DUSK_ZENITH = new Color("#7b74d6");
const DUSK_HORIZON = new Color("#ffb37a");
const DUSK_NADIR = new Color("#c98fa8");
// ...and at night: the deep navy of space, a little bluer low down.
const NIGHT_ZENITH = new Color("#0a1440");
const NIGHT_HORIZON = new Color("#1b2f6e");
const NIGHT_NADIR = new Color("#13245a");
// The water's own colour: deep, middling and shallow. By day...
const DEEP = new Color("#1f6fc0");
const MIDDLE = new Color("#2f98d8");
const SHALLOW = new Color("#56cfd9");
// ...and at night: deep navy and teal, still light enough to read
// as water in the moonlight.
const NIGHT_DEEP = new Color("#0e2f6a");
const NIGHT_MIDDLE = new Color("#16508a");
const NIGHT_SHALLOW = new Color("#1f7f8c");
const FOAM = new Color("#f4fbff");
const NIGHT_FOAM = new Color("#9fb8e0");
// The glints: warm sunlight by day, a little over white so they
// catch the bloom; golden at sunset; soft cool silver from the moon
// at night. (Plain numbers here are already linear light.)
const SUN_GLINT = new Color(1.0, 0.96, 0.86);
const DUSK_GLINT = new Color(1.0, 0.68, 0.42);
const MOON_GLINT = new Color(0.62, 0.72, 0.95);

// The numbers the shader reads, shared by every pond and changed
// with the time of day in tickWater.
const clock = { value: 0 };
const night = { value: 0 };
const skyTop = { value: ZENITH.clone() };
const skyEdge = { value: HORIZON.clone() };
const skyBottom = { value: NADIR.clone() };
const deepWater = { value: DEEP.clone() };
const middleWater = { value: MIDDLE.clone() };
const shallowWater = { value: SHALLOW.clone() };
const foamColour = { value: FOAM.clone() };
const glintColour = { value: SUN_GLINT.clone() };

/** Blend `out` from day to dusk to night colours. */
function blend(out: Color, day: Color, dusk: Color | null, dark: Color) {
  out.copy(day);
  if (dusk) out.lerp(dusk, sky.dusk);
  return out.lerp(dark, sky.night);
}

/**
 * Set the water's clock: call once a frame with the time now. It
 * also brings the water's colours round to the time of day.
 */
export function tickWater(seconds: number) {
  // Every pond calls this; once a frame is enough.
  if (clock.value === seconds) return;
  clock.value = seconds;
  night.value = sky.night;
  blend(skyTop.value, ZENITH, DUSK_ZENITH, NIGHT_ZENITH);
  blend(skyEdge.value, HORIZON, DUSK_HORIZON, NIGHT_HORIZON);
  blend(skyBottom.value, NADIR, DUSK_NADIR, NIGHT_NADIR);
  blend(deepWater.value, DEEP, null, NIGHT_DEEP);
  blend(middleWater.value, MIDDLE, null, NIGHT_MIDDLE);
  blend(shallowWater.value, SHALLOW, null, NIGHT_SHALLOW);
  blend(foamColour.value, FOAM, null, NIGHT_FOAM);
  blend(glintColour.value, SUN_GLINT, DUSK_GLINT, MOON_GLINT);
}

function makeWaterMaterial() {
  const material = new MeshStandardMaterial({
    transparent: true,
    // Broad and soft: the sun's sheen across the water. The sharp
    // glints are added on top in the shader.
    roughness: 0.4,
    metalness: 0,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.waterTime = clock;
    shader.uniforms.night = night;
    shader.uniforms.sunWay = { value: SUN };
    shader.uniforms.skyTop = skyTop;
    shader.uniforms.skyEdge = skyEdge;
    shader.uniforms.skyBottom = skyBottom;
    shader.uniforms.deepWater = deepWater;
    shader.uniforms.middleWater = middleWater;
    shader.uniforms.shallowWater = shallowWater;
    shader.uniforms.foamColour = foamColour;
    shader.uniforms.glintColour = glintColour;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERTEX_TOP}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${BOB}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n${PASS_ON}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAGMENT_TOP}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${COLOUR}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${RIPPLES}`)
      .replace("#include <opaque_fragment>", `${SKY_AND_GLINTS}\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "pond-water";
  return material;
}

/** The one material all the ponds share. */
export const WATER = makeWaterMaterial();

const VERTEX_TOP = /* glsl */ `
uniform float waterTime;
attribute float depth;
varying float vDepth;
varying vec3 vLocal; // on the planet, from its middle
varying vec3 vWorld;
varying vec3 vUp; // straight out from the planet, in the world
`;

// Each point bobs on its own little wave. The triangles tip as
// they bob, so the water catches the light in facets.
const BOB = /* glsl */ `
{
  vec3 p = position;
  float wave = sin(waterTime * 1.6 + p.x * 1.7 + p.z * 1.3)
    + sin(waterTime * 1.1 - p.y * 1.9 + p.x * 0.7);
  transformed *= 1.0 + ${(RIPPLE * 0.5).toFixed(4)} * wave / length(p);
  vDepth = depth;
  vLocal = position;
}
`;

const PASS_ON = /* glsl */ `
vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
vUp = normalize(mat3(modelMatrix) * position);
`;

const FRAGMENT_TOP = /* glsl */ `
uniform float waterTime;
uniform float night; // 0 by day, 1 at night
uniform vec3 glintColour;
uniform vec3 sunWay;
uniform vec3 skyTop;
uniform vec3 skyEdge;
uniform vec3 skyBottom;
uniform vec3 deepWater;
uniform vec3 middleWater;
uniform vec3 shallowWater;
uniform vec3 foamColour;
varying float vDepth;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec3 vUp;

float waterHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
// Smooth random hills and dips, from 0 to 1.
float waterNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(waterHash(i), waterHash(i + vec3(1, 0, 0)), f.x),
        mix(waterHash(i + vec3(0, 1, 0)), waterHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(waterHash(i + vec3(0, 0, 1)), waterHash(i + vec3(1, 0, 1)), f.x),
        mix(waterHash(i + vec3(0, 1, 1)), waterHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
// One travelling wave across the water: which way the surface
// slopes because of it. k is its direction and how tightly packed
// it is; waves packed tighter than a pixel or two fade out, so far
// water doesn't flicker.
vec3 waveSlope(vec3 p, vec3 k, float speed, float height, float pixel) {
  float tight = length(k);
  float keep = 1.0 - smoothstep(0.25, 0.8, tight * pixel);
  return k * (height * keep * cos(dot(k, p) + speed * waterTime));
}
// The sky's colour looking along \`way\`, as SunnySky paints it.
// At night, faint teal and violet clouds of the starry sky drift
// through it too.
vec3 skyAlong(vec3 way) {
  float y = way.y;
  vec3 colour = y >= 0.0
    ? mix(skyEdge, skyTop, pow(y, 0.6))
    : mix(skyEdge, skyBottom, pow(-y, 0.6));
  if (night > 0.0) {
    float cloud = smoothstep(0.45, 0.85, waterNoise(way * 2.2 + 4.0));
    float hue = waterNoise(way * 1.3 - 2.0);
    vec3 nebula = mix(vec3(0.02, 0.16, 0.18), vec3(0.09, 0.04, 0.2), hue);
    colour += nebula * cloud * night;
  }
  return colour;
}
// Worked out in one step and used in later ones.
float wFoam;
vec3 wNormal; // the rippled surface, in the world
`;

// The water's colour and how see-through it is, by depth, and the
// foam along the shore.
const COLOUR = /* glsl */ `
{
  float d = max(vDepth, 0.0);
  vec3 water = mix(shallowWater, middleWater, smoothstep(0.0, 0.55, d));
  water = mix(water, deepWater, smoothstep(0.5, 1.4, d));
  // Clear in the shallows (the sand shows through), deep water
  // hides what's under it.
  float alpha = mix(0.42, 0.9, smoothstep(0.0, 0.9, d));

  // Foam: a band along the shore that breathes in and out, its
  // inner edge torn up by slowly drifting noise. The band is
  // measured in depth: water shallower than \`reach\` is foamy.
  float t = waterTime;
  float rough = waterNoise(vLocal * 2.3 + vec3(0.0, t * 0.12, t * 0.07));
  float fine = waterNoise(vLocal * 6.5 - vec3(t * 0.2, 0.0, 0.0));
  float breathe = 0.5 + 0.5 * sin(t * 1.2 + rough * 3.0);
  float reach = 0.07 + 0.09 * breathe;
  float edge = vDepth + (rough - 0.5) * 0.07 + (fine - 0.5) * 0.03;
  float soft = fwidth(vDepth) + 0.012;
  float band = 1.0 - smoothstep(reach - soft, reach + soft, edge);
  // A thin second line of foam, drifting in toward the shore and
  // melting away as it gets there, now and then.
  float lap = fract(t * 0.16 + rough * 0.15);
  float lapAt = 0.34 * (1.0 - lap);
  float line = 1.0 - smoothstep(0.0, 0.025 + soft, abs(edge - lapAt));
  line *= sin(lap * PI) * smoothstep(0.35, 0.6, fine) * 0.75;
  wFoam = clamp(max(band * (0.75 + 0.25 * fine), line), 0.0, 1.0);

  diffuseColor.rgb = mix(water, foamColour, wFoam);
  diffuseColor.a = mix(alpha, 0.95, wFoam);
}
`;

// Ripples: a few small waves running different ways, crossing each
// other, tip the surface this way and that. Layered on the gentle
// facets of the bobbing triangles.
const RIPPLES = /* glsl */ `
{
  vec3 up = normalize(vUp);
  vec3 facet = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  facet *= sign(dot(facet, up));
  vec3 n = normalize(mix(up, facet, 0.5));
  // How big a pixel is here, on the water.
  float pixel = length(fwidth(vLocal));
  vec3 p = vLocal;
  vec3 slope = waveSlope(p, vec3(2.1, 0.7, 1.4), 1.9, 0.045, pixel)
    + waveSlope(p, vec3(-1.3, 1.8, 0.9), 1.5, 0.05, pixel)
    + waveSlope(p, vec3(0.6, -1.1, -2.6), 2.3, 0.04, pixel)
    + waveSlope(p, vec3(4.6, 2.9, -3.3), 3.4, 0.018, pixel)
    + waveSlope(p, vec3(-3.8, -4.4, 2.7), 3.9, 0.016, pixel);
  // Only the part along the surface tips it.
  slope -= up * dot(slope, up);
  // Foam lies flat.
  wNormal = normalize(n - slope * (1.0 - wFoam));
  normal = normalize((viewMatrix * vec4(wNormal, 0.0)).xyz);
}
`;

// The sky mirrored in the water, more and more toward low angles
// (Fresnel), and the sun's sharp glints.
const SKY_AND_GLINTS = /* glsl */ `
{
  vec3 toEye = normalize(cameraPosition - vWorld);
  vec3 up = normalize(vUp);
  // How square-on you look at the water: 1 straight down.
  float square = clamp(dot(mix(up, wNormal, 0.6), toEye), 0.0, 1.0);
  float fresnel = 0.08 + 0.92 * pow(1.0 - square, 4.0);
  fresnel *= 1.0 - wFoam;
  vec3 mirrored = reflect(-toEye, wNormal);
  // The side of the planet away from the sun mirrors a dimmer sky.
  float sunUp = dot(up, sunWay);
  float day = 0.55 + 0.45 * smoothstep(-0.3, 0.4, sunUp);
  vec3 sky = skyAlong(mirrored) * day;
  outgoingLight = mix(outgoingLight, sky, fresnel * 0.85);
  diffuseColor.a = mix(diffuseColor.a, 1.0, fresnel * 0.7);

  // Glints: where a ripple mirrors the sun straight at you. Each
  // little patch of water gets its own tiny tilt, and twinkles on
  // and off, so the glints sparkle instead of sliding as one blob.
  // The patches are squares laid flat on the water: two directions
  // along it, worked out from a fixed slant that no pond faces.
  vec3 across = normalize(cross(up, vec3(0.3, 0.9, -0.3)));
  vec3 along = cross(up, across);
  vec2 flatSpot = vec2(dot(vLocal, across), dot(vLocal, along)) * 6.0;
  vec3 cell = vec3(floor(flatSpot), 0.0);
  float r1 = waterHash(cell);
  float r2 = waterHash(cell + 19.7);
  vec3 tilt = (r1 - 0.5) * across + (r2 - 0.5) * along;
  vec3 glintNormal = normalize(wNormal + tilt * 0.6);
  float aim = max(dot(reflect(-toEye, glintNormal), sunWay), 0.0);
  float twinkle = smoothstep(0.4, 1.0, sin(waterTime * (2.0 + 3.0 * r1) + r2 * 6.283));
  // A small round point in the middle of its patch, a little off
  // centre so they don't line up in rows.
  vec2 offCentre = vec2(waterHash(cell + 7.1), waterHash(cell + 3.3)) * 0.4 + 0.3;
  float point = 1.0 - smoothstep(0.08, 0.2, length(fract(flatSpot) - offCentre));
  // Most of them near the path of the sun across the water.
  float nearPath = smoothstep(0.2, 0.9, dot(mirrored, sunWay));
  float sharp = pow(aim, 250.0) * twinkle * point * nearPath;
  // A softer, steadier sun path on the ripples too.
  float sheen = pow(max(dot(mirrored, sunWay), 0.0), 120.0) * 0.25;
  float lit = smoothstep(0.0, 0.25, sunUp) * (1.0 - wFoam);
  // By day the glints are sharp and a little over white, so they
  // just catch the bloom; the moon's are softer, wider and dimmer.
  float moonSharp = pow(aim, 140.0) * twinkle * point * nearPath;
  sharp = mix(sharp * 2.2, moonSharp * 1.1, night);
  sheen *= 1.0 - 0.3 * night;
  outgoingLight += glintColour * (sharp + sheen) * lit;
  diffuseColor.a = max(diffuseColor.a, min(sharp + sheen, 1.0) * lit);

  // Stars mirrored in the water at night: a few points in the sky
  // (picked by chance from a grid of directions), twinkling. Looked
  // up along a calmer surface than the ripples, so they shimmer a
  // little instead of scattering into noise.
  if (night > 0.0) {
    vec3 calm = reflect(-toEye, normalize(mix(up, wNormal, 0.15)));
    vec3 q = calm * 14.0;
    vec3 starCell = floor(q);
    float s1 = waterHash(starCell + 5.3);
    float s2 = waterHash(starCell + 11.9);
    // About one cell in twenty holds a star.
    float isStar = step(0.95, s1);
    // The star sits somewhere in its cell: measure how far, as an
    // angle, the mirrored look passes from it.
    vec3 starAt = vec3(waterHash(starCell + 2.7), s2, waterHash(starCell + 8.1)) * 0.5 + 0.25;
    vec3 starWay = normalize(starCell + starAt);
    float apart = length(calm - starWay);
    float starDot = 1.0 - smoothstep(0.002, 0.007 + 0.005 * s2, apart);
    float flicker = 0.55 + 0.45 * sin(waterTime * (1.5 + 3.0 * s2) + s1 * 40.0);
    float star = isStar * starDot * flicker * night * (0.35 + 0.65 * fresnel) * (1.0 - wFoam);
    // A little over white, so the bloom gives each a soft halo.
    outgoingLight += vec3(0.85, 0.9, 1.0) * star * 2.2;
    diffuseColor.a = max(diffuseColor.a, min(star, 1.0));
  }
}
`;
