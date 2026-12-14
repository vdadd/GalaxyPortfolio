import { MeshStandardMaterial, Vector3 } from "three";
import { TOWNS } from "../data/town";
import type { Planet } from "../data/planets";
import { REACH, pathMapFor } from "./pathMap";

/**
 * The clock the ground's cloud shadows drift by, in seconds. Every
 * planet's ground shares this one object, so ticking it once a
 * frame (see tickGround, called from Atmosphere.tsx) moves the
 * shadows on all of them.
 */
export const groundClock = { value: 0 };

/** Set the ground's clock: call once a frame with the time now. */
export function tickGround(seconds: number) {
  groundClock.value = seconds;
}

/**
 * The ground of a planet: its grass (the colours baked into each
 * triangle), with the paths drawn right onto it from the path map
 * (see pathMap.ts):
 *  - dirt trails: packed earth, darker toward the edges, with
 *    pebbles scattered in it, thicker near the edges
 *  - paving (a town's roads, walks and square): storybook
 *    cobblestones in slate blue, lavender and pale stone with dark
 *    grout, edged with golden sandstone; the square has a ring of
 *    blue stones and a gold star set in deep blue in the middle
 * The stones come from 3D cell noise on the planet's surface, so
 * they need no texture and never stretch.
 *
 * Two more touches on top, also from noise, so no textures:
 *  - big lawns drift gently between warmer and cooler, lighter and
 *    darker greens, so they don't look like one flat sheet
 *  - soft shadows of clouds drift slowly across everything
 */
export function makeGroundMaterial(planet: Planet) {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.9,
    emissive: "#ffffff",
    emissiveIntensity: 0,
  });
  const pathMap = pathMapFor(planet);
  // The town square, if there is one: its middle and two
  // directions across it, to lay the star out by.
  const town = TOWNS[planet.id];
  const middle = new Vector3(...(town?.plaza ?? [0, 1, 0])).normalize();
  const east = new Vector3(1, 0, 0);
  if (Math.abs(middle.x) > 0.9) east.set(0, 0, 1);
  east.addScaledVector(middle, -east.dot(middle)).normalize();
  const north = new Vector3().crossVectors(middle, east);
  const square = { middle, east, north, size: town?.size ?? 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.pathMap = { value: pathMap };
    shader.uniforms.plazaMid = { value: square.middle };
    shader.uniforms.plazaEast = { value: square.east };
    shader.uniforms.plazaNorth = { value: square.north };
    shader.uniforms.plazaSize = { value: square.size };
    shader.uniforms.planetRadius = { value: planet.radius };
    shader.uniforms.groundTime = groundClock;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vPlanet;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvPlanet = position;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${HELPERS}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>\n${GRASS}\n${PATHS}\n${CLOUD_SHADOWS}`,
      );
  };
  // Every planet's ground runs the same program.
  material.customProgramCacheKey = () => "ground-with-paths";
  return material;
}

const HELPERS = /* glsl */ `
uniform sampler2D pathMap;
uniform vec3 plazaMid;
uniform vec3 plazaEast;
uniform vec3 plazaNorth;
uniform float plazaSize;
uniform float planetRadius;
uniform float groundTime;
varying vec3 vPlanet;

// How far from the edge of a five-pointed star, outer radius r,
// its inner corners rf of the way in (below 0 inside). After
// Inigo Quilez's 2D distance functions.
float star5(vec2 p, float r, float rf) {
  const vec2 k1 = vec2(0.809016994375, -0.587785252292);
  const vec2 k2 = vec2(-k1.x, k1.y);
  p.x = abs(p.x);
  p -= 2.0 * max(dot(k1, p), 0.0) * k1;
  p -= 2.0 * max(dot(k2, p), 0.0) * k2;
  p.x = abs(p.x);
  p.y -= r;
  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0, 1);
  float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
// The colours below are picked as on screen (sRGB); the shading
// works in linear light.
vec3 srgb(vec3 c) {
  return pow(c, vec3(2.2));
}
// Smooth random hills and dips, from -0 to 1.
float vnoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x),
        mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x),
        mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
// Cells round scattered points: distance to the nearest point and
// the next nearest, and two random numbers for the nearest one's
// cell.
vec4 cells(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float f1 = 8.0;
  float f2 = 8.0;
  vec3 id = vec3(0.0);
  for (int z = -1; z <= 1; z++)
  for (int y = -1; y <= 1; y++)
  for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 r = g + hash33(i + g) - f;
    float d = dot(r, r);
    if (d < f1) { f2 = f1; f1 = d; id = i + g; }
    else if (d < f2) { f2 = d; }
  }
  return vec4(sqrt(f1), sqrt(f2), hash13(id), hash13(id + 17.0));
}
`;

// Gentle patches across the lawns: some a touch lighter and
// warmer (sunnier, drier grass), some a touch darker and cooler
// (lusher grass). Very slow noise, so the patches are many steps
// across and never look like a pattern repeating. Only green ground
// changes colour; the brightness changes everywhere but stay small.
const GRASS = /* glsl */ `
{
  // Two sizes of patch: big ones about 15 units across, smaller
  // ones about 4 on top of them.
  float lawn = vnoise(vPlanet * 0.07 + 3.1) * 0.65 + vnoise(vPlanet * 0.27 + 8.7) * 0.35;
  float bright = (lawn - 0.5) * 2.0; // about -1 to 1
  // How green this ground is: 1 for grass, 0 for sand and mud.
  vec3 c = diffuseColor.rgb;
  float green = smoothstep(0.05, 0.2, c.g - max(c.r, c.b));
  // Warmer, yellower grass on the light patches; bluer on the dark.
  vec3 warm = c * vec3(1.12, 1.03, 0.8);
  vec3 cool = c * vec3(0.85, 0.97, 1.1);
  vec3 tinted = mix(cool, warm, smoothstep(-0.8, 0.8, bright));
  diffuseColor.rgb = mix(c, tinted, green * 0.7);
  diffuseColor.rgb *= 1.0 + 0.07 * bright;
}
`;

// Shadows of clouds passing over: soft blobs of noise, slid slowly
// through the planet as time goes on, so they drift across its
// ground. Shade under them is about a quarter darker, and a touch
// bluer, as shade under a clear blue sky is.
const CLOUD_SHADOWS = /* glsl */ `
{
  // Which way the weather blows, and how fast: units a second.
  vec3 drift = vec3(0.55, 0.08, 0.32) * groundTime;
  vec3 p = (vPlanet + drift) * 0.1;
  // Puffy edges: a big shape, a smaller one roughing it up, and the
  // blobs slowly changing shape as they go.
  float cloud = vnoise(p + vec3(0.0, groundTime * 0.01, 0.0)) * 0.7
    + vnoise(p * 2.7 + 5.3) * 0.3;
  float shade = smoothstep(0.56, 0.66, cloud);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.74, 0.77, 0.84), shade);
}
`;

const PATHS = /* glsl */ `
{
  vec3 dir = normalize(vPlanet);
  vec2 mapUv = vec2(
    atan(dir.z, dir.x) / (2.0 * PI) + 0.5,
    acos(clamp(dir.y, -1.0, 1.0)) / PI
  );
  vec4 map = texture2D(pathMap, mapUv);
  float dirt = (map.r - 0.5) * ${(2 * REACH).toFixed(3)};
  float paved = (map.g - 0.5) * ${(2 * REACH).toFixed(3)};
  // How far out across the town square: 0 in the middle, 1 at its
  // edge (and more past it). Big with no square.
  float across = plazaSize > 0.0
    ? acos(clamp(dot(dir, plazaMid), -1.0, 1.0)) * planetRadius / plazaSize
    : 99.0;

  // How soft an edge is: about a pixel. (Worked out out here, not
  // inside the ifs below, where it isn't reliable.)
  float ragged = dirt
    + (vnoise(vPlanet * 1.7) - 0.5) * 0.22
    + (vnoise(vPlanet * 6.0) - 0.5) * 0.09;
  float dirtSoft = fwidth(ragged) + 0.02;
  float pavedSoft = fwidth(paved) + 0.01;

  // Dirt: a ragged edge, worn into the grass.
  if (ragged < 0.3) {
    float on = 1.0 - smoothstep(-dirtSoft, dirtSoft, ragged);
    vec3 middle = srgb(vec3(0.79, 0.64, 0.42));
    vec3 edge = srgb(vec3(0.60, 0.45, 0.28));
    vec3 earth = mix(edge, middle, smoothstep(-0.04, -0.32, ragged));
    earth *= 0.9 + 0.18 * vnoise(vPlanet * 11.0);
    // Pebbles, thicker toward the edges.
    vec4 pebble = cells(vPlanet * 5.5);
    float chance = mix(0.14, 0.38, smoothstep(-0.35, 0.0, ragged));
    if (pebble.z < chance) {
      float size = 0.3 + 0.14 * pebble.w;
      float inside = 1.0 - smoothstep(size - 0.06, size, pebble.x);
      vec3 grey = mix(srgb(vec3(0.62, 0.60, 0.56)), srgb(vec3(0.80, 0.77, 0.70)), pebble.w);
      grey *= 0.78 + 0.32 * (1.0 - pebble.x / size); // rounded: lit on top
      earth = mix(earth, grey, inside);
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, earth, on);
  }

  // The town square's star, worked out out here too (it needs
  // fwidth): where you are on the square, laid flat, in units from its
  // middle, and how far from the star's edge.
  vec2 onSquare = vec2(dot(dir, plazaEast), dot(dir, plazaNorth)) * planetRadius;
  float starEdge = star5(onSquare, 0.3 * plazaSize, 0.45);
  float starSoft = fwidth(starEdge) + 0.01;

  // Cobblestones, in slate blues, lavenders and pale stone, with
  // the odd sandy one, and dark grout between.
  if (paved < 0.3) {
    float on = 1.0 - smoothstep(-pavedSoft, pavedSoft, paved);
    vec4 stone = cells(vPlanet * 3.2);
    float gap = stone.y - stone.x;
    vec3 colour = srgb(vec3(0.56, 0.61, 0.73));
    colour = mix(colour, srgb(vec3(0.67, 0.63, 0.76)), step(0.38, stone.z));
    colour = mix(colour, srgb(vec3(0.80, 0.79, 0.76)), step(0.68, stone.z));
    colour = mix(colour, srgb(vec3(0.82, 0.73, 0.56)), step(0.9, stone.z));
    colour *= 0.86 + 0.22 * stone.w;
    // Rounded stones: lighter in the middle, darker to the edges.
    colour *= 0.8 + 0.28 * smoothstep(0.0, 0.5, gap);
    colour *= 0.95 + 0.1 * vnoise(vPlanet * 14.0);
    vec3 grout = srgb(vec3(0.38, 0.37, 0.45));
    vec3 cobble = mix(grout, colour, smoothstep(0.035, 0.09, gap));

    // The square: a ring of blue stones, and in the middle a gold
    // star set in a round of deep blue, rimmed with gold.
    if (across < 1.0) {
      float ring = 1.0 - smoothstep(0.035, 0.055, abs(across - 0.72));
      cobble = mix(cobble, cobble * srgb(vec3(0.62, 0.7, 0.95)), ring);
      vec3 night = srgb(vec3(0.18, 0.24, 0.52)) * (0.9 + 0.15 * vnoise(vPlanet * 5.0));
      // A few specks of light in the blue, like stars.
      vec4 speck = cells(vPlanet * 9.0);
      night = mix(night, srgb(vec3(0.85, 0.9, 1.0)), (1.0 - smoothstep(0.06, 0.1, speck.x)) * step(0.8, speck.z));
      vec3 gold = srgb(vec3(0.96, 0.78, 0.30));
      float disk = 1.0 - smoothstep(0.4, 0.41, across);
      float rim = 1.0 - smoothstep(0.018, 0.028, abs(across - 0.4));
      cobble = mix(cobble, night, disk);
      cobble = mix(cobble, gold * 0.9, rim);
      float inStar = 1.0 - smoothstep(-starSoft, starSoft, starEdge);
      // Lit on one side of each point and shaded on the other, so
      // it looks raised.
      float facet = 0.85 + 0.25 * sign(sin(5.0 * atan(onSquare.y, onSquare.x) * 2.0));
      cobble = mix(cobble, gold * facet, inStar);
    }

    // A curb of long golden sandstone blocks along the edge.
    vec4 block = cells(vPlanet * 1.5);
    float curb = smoothstep(-0.32, -0.27, paved);
    vec3 kerb = srgb(vec3(0.84, 0.70, 0.44)) * (0.88 + 0.18 * block.z);
    kerb *= 0.9 + 0.15 * smoothstep(0.0, 0.3, block.y - block.x);
    kerb = mix(grout, kerb, smoothstep(0.03, 0.08, block.y - block.x));
    cobble = mix(cobble, kerb, curb);

    diffuseColor.rgb = mix(diffuseColor.rgb, cobble, on);
  }
}
`;
