import { MeshDepthMaterial, Vector3, Vector4, type Material } from "three";

/**
 * A gentle breeze for the plants, worked out on the graphics card.
 *
 * Each plant is a copy in an InstancedMesh, stood upright on its
 * planet. Its own "up" is straight out from the planet's middle, and
 * its shape is drawn with y = 0 at the ground. So a point on the
 * shape leans further the higher it is: the trunk's foot stays put,
 * and the top of the crown sways most. Every plant gets its own
 * rhythm from where it stands, so neighbours don't sway in step.
 * And now and then a gust rolls round the planet, bending each plant
 * a little further as it passes.
 */

/** Seconds since start, shared by every swaying thing. */
export const windTime = { value: 0 };

/** Which way the sunlight comes from (see SUN_POSITION in SunnySky.tsx). */
export const SUN_DIRECTION = new Vector3(0.5, 0.8, 0.6).normalize();

// The wind blows round each planet, about this axis: like the
// trade winds round the Earth, but tilted, so no planet's top is
// always calm. E1 and E2 lie square to it, to measure how far round
// the axis a plant stands.
const AXIS = new Vector3(0.25, 0.35, 0.9).normalize();
const E1 = new Vector3().crossVectors(AXIS, new Vector3(0, 1, 0)).normalize();
const E2 = new Vector3().crossVectors(AXIS, E1);

const vec3 = (v: Vector3) => `vec3(${v.x.toFixed(5)}, ${v.y.toFixed(5)}, ${v.z.toFixed(5)})`;

/** How one kind of plant sways. Lengths are in units, at its normal size. */
export type Sway = {
  height: number; // how tall the shape is: its top sways the full `reach`
  reach: number; // how far its top leans in an ordinary breeze
  flutter?: number; // small quick shivers through the leaves
  speed?: number; // 1 is a tree's pace; grass is quicker
  glow?: number; // how much sunlight shines through it (leaves only)
};

// Added at the top of the vertex shader: the wind, as a function
// that says how far to move one point of a plant's shape.
const WIND_VERTEX = /* glsl */ `
uniform float windTime;
uniform vec4 windShape; // height, reach, flutter, speed

vec3 windBend(vec3 p) {
  #ifdef USE_INSTANCING
    // The copy's turn and size, and where its foot stands.
    mat3 turn = mat3(instanceMatrix);
    vec3 foot = instanceMatrix[3].xyz;
    vec3 up = normalize(foot);
    float size = length(turn[1]);

    // Which way the wind blows here: round the axis, along the ground.
    vec3 flow = cross(${vec3(AXIS)}, up);
    float calm = length(flow); // 0 right at the axis, where the wind turns
    flow = calm > 0.01 ? flow / calm : ${vec3(E1)};
    vec3 side = cross(up, flow);

    // A number from 0 to 2 pi that's different for every plant.
    float seed = fract(sin(dot(foot, vec3(12.9898, 78.233, 37.719))) * 43758.5453) * 6.2832;
    float t = windTime * windShape.w;

    // Gusts: three bands of stronger wind rolling round the planet
    // with the breeze, their fronts wavering a little.
    float around = atan(dot(up, ${vec3(E2)}), dot(up, ${vec3(E1)}));
    float wave = sin(3.0 * around - windTime * 0.55 + 1.5 * sin(dot(up, ${vec3(AXIS)}) * 3.0 + windTime * 0.13));
    float gust = smoothstep(0.35, 1.0, wave);

    // A steady lean with the wind, a slow sway back and forth on
    // top, and a little side to side. All of it grows in a gust.
    float along = 0.35 + 0.65 * gust
      + (sin(t * 1.3 + seed) * 0.6 + sin(t * 2.1 + seed * 1.7) * 0.25) * (0.4 + 0.6 * gust);
    float across = sin(t * 1.1 + seed * 2.3) * 0.3 * (0.6 + 0.4 * gust);

    // Bend: nothing at the foot, the full reach at the top, growing
    // faster near the top, like a branch bending.
    float h = clamp(p.y / windShape.x, 0.0, 1.0);
    float bend = h * h;
    vec3 push = (flow * along + side * across) * windShape.y * bend * (0.6 + 0.4 * calm);

    // Leaves shiver: quick little ripples. Points in the same place
    // move the same, so the shape never tears.
    float ripple = sin(t * 5.0 + dot(p, vec3(2.3, 3.1, 1.7)) * 1.5 + seed);
    push += (flow * ripple + up * 0.5 * sin(t * 4.3 + dot(p, vec3(1.9, -2.7, 3.3)) + seed)) * windShape.z * h * (0.5 + gust);

    // Something leaning over dips a touch, so it bends, not stretches.
    push -= up * dot(push, push) / (2.0 * windShape.x);

    // Back into the shape's own frame, before it's turned and sized.
    // (Turning back is the transpose; the size cancels out here,
    // since the push is meant to grow with the plant.)
    return transpose(turn) * push / size;
  #else
    return vec3(0.0);
  #endif
}
`;

// Added near the end of the fragment shader: when you look toward
// the sun through the leaves, they glow warm, most at a crown's
// thin edges, like sunlight shining through leaves.
const GLOW_PARS = /* glsl */ `
uniform float leafGlow;
`;
const GLOW_FRAGMENT = /* glsl */ `
{
  vec3 toEye = normalize(vViewPosition);
  vec3 sunView = normalize((viewMatrix * vec4(${vec3(SUN_DIRECTION)}, 0.0)).xyz);
  // 1 looking straight into the sun, fading to 0 side-on.
  float into = pow(clamp(dot(-toEye, sunView), 0.0, 1.0), 2.0);
  // Faces at a crown's edge are seen side-on: they glow most.
  float edge = 1.0 - clamp(dot(normal, toEye), 0.0, 1.0);
  edge = 0.3 + 0.7 * edge * edge;
  // Light shines through faces turned away from the sun.
  float through = clamp(0.5 - dot(normal, sunView), 0.0, 1.0);
  // The leaves' own color, warmed toward gold and lifted.
  vec3 warm = diffuseColor.rgb * vec3(2.2, 1.9, 0.8) + vec3(0.07, 0.06, 0.01);
  outgoingLight += warm * into * edge * through * leafGlow;
}
`;

function shapeOf(sway: Sway) {
  return new Vector4(sway.height, sway.reach, sway.flutter ?? 0, sway.speed ?? 1);
}

/** Make a plant's material sway in the wind (and its leaves glow, if `glow`). */
export function addWind<M extends Material>(material: M, sway: Sway): M {
  const windShape = { value: shapeOf(sway) };
  const leafGlow = { value: sway.glow ?? 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = windTime;
    shader.uniforms.windShape = windShape;
    shader.uniforms.leafGlow = leafGlow;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${WIND_VERTEX}`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += windBend(transformed);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${GLOW_PARS}`)
      .replace("#include <opaque_fragment>", `${GLOW_FRAGMENT}\n#include <opaque_fragment>`);
  };
  // Every plant material shares the same shader program; only the
  // numbers above differ.
  material.customProgramCacheKey = () => "wind-leaf";
  return material;
}

/**
 * The shape a swaying plant casts into the sun's shadow map, bent
 * by the very same wind, so shadows sway with the leaves.
 */
export function windShadow(sway: Sway) {
  const material = new MeshDepthMaterial();
  const windShape = { value: shapeOf(sway) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = windTime;
    shader.uniforms.windShape = windShape;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${WIND_VERTEX}`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += windBend(transformed);");
  };
  material.customProgramCacheKey = () => "wind-depth";
  return material;
}
