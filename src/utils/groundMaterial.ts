import { MeshStandardMaterial } from "three";
import type { Planet } from "../data/planets";
import { REACH, pathMapFor } from "./pathMap";

/**
 * The ground of a planet: its grass (the colours baked into each
 * triangle), with the paths drawn right onto it from the path map
 * (see pathMap.ts):
 *  - dirt trails: packed earth, darker toward the edges, with
 *    pebbles scattered in it, thicker near the edges
 *  - paving (a town's roads, walks and square): cobblestones of
 *    warm and cool greys with dark grout between, edged with a curb
 *    of longer stones; the square has rings of darker stones and a
 *    round stone in the middle
 * The stones come from 3D cell noise on the planet's surface, so
 * they need no texture and never stretch.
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
  material.onBeforeCompile = (shader) => {
    shader.uniforms.pathMap = { value: pathMap };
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
      .replace("#include <color_fragment>", `#include <color_fragment>\n${PATHS}`);
  };
  // Every planet's ground runs the same program.
  material.customProgramCacheKey = () => "ground-with-paths";
  return material;
}

const HELPERS = /* glsl */ `
uniform sampler2D pathMap;
varying vec3 vPlanet;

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
  float across = map.b;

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

  // Cobblestones.
  if (paved < 0.3) {
    float on = 1.0 - smoothstep(-pavedSoft, pavedSoft, paved);
    vec4 stone = cells(vPlanet * 3.6);
    float gap = stone.y - stone.x;
    vec3 warm = srgb(vec3(0.80, 0.75, 0.66));
    vec3 cool = srgb(vec3(0.66, 0.68, 0.70));
    vec3 colour = mix(warm, cool, stone.z);
    colour *= 0.82 + 0.26 * stone.w;
    // Rounded stones: lighter in the middle, darker to the edges.
    colour *= 0.84 + 0.22 * smoothstep(0.0, 0.45, gap);
    colour *= 0.95 + 0.1 * vnoise(vPlanet * 14.0);
    vec3 grout = srgb(vec3(0.42, 0.38, 0.33));
    vec3 cobble = mix(grout, colour, smoothstep(0.05, 0.13, gap));

    // The square: rings of darker stones, and one round stone in
    // the middle.
    if (across < 1.0) {
      float ring = 1.0 - smoothstep(0.03, 0.05, abs(across - 0.45));
      ring = max(ring, 1.0 - smoothstep(0.03, 0.05, abs(across - 0.8)));
      cobble = mix(cobble, cobble * srgb(vec3(0.78, 0.8, 0.86)), ring);
      float boss = 1.0 - smoothstep(0.15, 0.17, across);
      float lip = 1.0 - smoothstep(0.012, 0.03, abs(across - 0.16));
      vec3 medallion = srgb(vec3(0.74, 0.70, 0.62)) * (0.9 + 0.1 * vnoise(vPlanet * 6.0));
      cobble = mix(cobble, medallion, boss);
      cobble = mix(cobble, grout, lip);
    }

    // A curb of longer, darker stones along the edge.
    vec4 block = cells(vPlanet * 1.6);
    float curb = smoothstep(-0.27, -0.23, paved);
    vec3 kerb = srgb(vec3(0.58, 0.55, 0.50)) * (0.88 + 0.18 * block.z);
    kerb = mix(grout, kerb, smoothstep(0.03, 0.08, block.y - block.x));
    cobble = mix(cobble, kerb, curb);

    diffuseColor.rgb = mix(diffuseColor.rgb, cobble, on);
  }
}
`;
