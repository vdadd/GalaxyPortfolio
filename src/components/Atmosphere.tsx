import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Color,
  BackSide,
  type Mesh,
  ShaderMaterial,
  SphereGeometry,
  UniformsLib,
  UniformsUtils,
  Vector3,
} from "three";
import type { Planet } from "../data/planets";
import { sky } from "../utils/dayNight";
import { tickGround } from "../utils/groundMaterial";

// The air reaches this far out, as a share of the planet's radius:
// well past the tallest trees, so the glow sits round the whole
// planet, trees and all.
const SHELL = 1.55;
// The glow is brightest out to LIFT past the planet's round (the
// hills hide anything closer), then fades outward, halving about
// every THIN. Both as a share of the radius.
const LIFT = 0.12;
const THIN = 0.13;
// The sun's way, as in SunnySky.tsx.
const SUN = new Vector3(0.5, 0.8, 0.6).normalize();
// Near the planet the air glows almost white, lit up by the sun;
// farther out it turns a deeper blue than the sky behind, as air
// seen edge-on does (what scientists call Rayleigh scattering).
// The sky round the planets is itself a pale blue, so the glow
// needs both ends to stand out against it.
const INNER = new Color("#f2fbff");
const OUTER = new Color("#3a8cf0");
// At sunset and sunrise the air glows warm: peach near the ground,
// pink farther out.
const DUSK_INNER = new Color("#ffe1c4");
const DUSK_OUTER = new Color("#ff7fa8");
// At night the planets glow like magic against the stars: bright
// teal-cyan near the ground, fading out into violet.
const NIGHT_INNER = new Color("#7fe8f6");
const NIGHT_OUTER = new Color("#8a4dff");
// How much stronger the glow is at full night.
const NIGHT_BOOST = 0.25;
// The camera starts to lose the glow this many radii from the
// middle, and it's gone by FADE_IN: down by the ground, the air
// shouldn't haze over what you're looking at.
const FADE_OUT = 3.0;
const FADE_IN = 1.75;

// One ball for every planet's air: scaled to fit each planet.
const BALL = new SphereGeometry(1, 64, 32);

/**
 * The air around a planet: a soft blue glow round its edge, brighter
 * on the side the sun shines on, like the thin blue line round the
 * Earth in photos from space. Seen from far off (the title screen,
 * the flights between planets); it fades away as the camera comes
 * down to the ground.
 *
 * It changes with the time of day (see dayNight.ts): warm pink and
 * peach at sunset, a stronger, even teal and violet glow at night.
 *
 * It also ticks the clock that moves the cloud shadows across the
 * ground (see groundMaterial.ts).
 */
export function Atmosphere({ planet }: { planet: Planet }) {
  const mesh = useRef<Mesh>(null);
  const material = useMemo(() => makeAirMaterial(planet.radius), [planet.radius]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ clock, camera }) => {
    tickGround(clock.elapsedTime);
    followTimeOfDay(material);
    const ball = mesh.current;
    if (!ball) return;
    const middle: Vector3 = material.uniforms.middle.value;
    ball.getWorldPosition(middle);
    // Skip drawing the ball once the glow has faded right out, so
    // it costs nothing while you walk about.
    ball.visible = camera.position.distanceTo(middle) > material.uniforms.fadeIn.value;
  });

  return (
    <mesh
      ref={mesh}
      geometry={BALL}
      material={material}
      scale={planet.radius * SHELL}
      userData={{ noShadow: true }}
      // Drawn after the other see-through things (the sun's halo far
      // behind it), so the glow lies over them, not under.
      renderOrder={1}
    />
  );
}

/** Colour the air for the time of day: from day toward dusk, then night. */
function followTimeOfDay(material: ShaderMaterial) {
  const u = material.uniforms;
  u.inner.value.copy(INNER).lerp(DUSK_INNER, sky.dusk).lerp(NIGHT_INNER, sky.night);
  u.outer.value.copy(OUTER).lerp(DUSK_OUTER, sky.dusk).lerp(NIGHT_OUTER, sky.night);
  u.night.value = sky.night;
}

function makeAirMaterial(radius: number) {
  return new ShaderMaterial({
    uniforms: UniformsUtils.merge([
      UniformsLib.fog,
      {
        middle: { value: new Vector3() },
        radius: { value: radius },
        shell: { value: radius * SHELL },
        lift: { value: radius * LIFT },
        thin: { value: radius * THIN },
        sun: { value: SUN },
        // Copies: each planet's air sets its own each frame.
        inner: { value: INNER.clone() },
        outer: { value: OUTER.clone() },
        night: { value: 0 },
        fadeOut: { value: radius * FADE_OUT },
        fadeIn: { value: radius * FADE_IN },
      },
    ]),
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    // The ball's far side: it lies behind the planet, so the ground
    // and the trees hide it, and the glow only shows round the edge
    // and between the trees, never as a film over them.
    side: BackSide,
    fog: true,
  });
}

const VERTEX = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FRAGMENT = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform vec3 middle;
uniform float radius;
uniform float shell;
uniform float lift;
uniform float thin;
uniform vec3 sun;
uniform vec3 inner;
uniform vec3 outer;
uniform float night; // 0 by day, 1 at night
uniform float fadeOut;
uniform float fadeIn;
varying vec3 vWorld;

void main() {
  // The line of sight through this point of the ball, and the
  // point on it nearest the planet's middle.
  vec3 look = normalize(vWorld - cameraPosition);
  vec3 toMiddle = middle - cameraPosition;
  vec3 nearest = cameraPosition + look * dot(toMiddle, look);
  vec3 outward = nearest - middle;
  float miss = length(outward); // how close the line passes
  // How high above the ground the line passes: below 0 where the
  // planet itself is in the way.
  float height = miss - radius;

  // Thick air down by the ground, thinning out (halving every
  // ~thin units). Nothing at the ball's own edge, so no line shows
  // where it ends.
  float glow = exp2(-max(height - lift, 0.0) / thin);
  glow *= 1.0 - smoothstep(0.7, 1.0, miss / shell);

  // Lit by the sun: bright on its side, fading round the night
  // side but never quite gone, as the sky scatters light round.
  vec3 up = miss > 0.0001 ? outward / miss : vec3(0.0, 1.0, 0.0);
  float day = smoothstep(-0.55, 0.75, dot(up, sun));
  // At night the glow is the planet's own magic, not sunlight, so
  // it wraps most of the way round.
  glow *= mix(0.25 + 0.75 * day, 0.6 + 0.4 * day, night);

  // A little brighter where you look toward the sun through it.
  float toSun = max(dot(look, sun), 0.0);
  glow *= 1.0 + 0.5 * toSun * toSun * toSun;

  // Pale near the planet, deeper blue farther out.
  vec3 colour = mix(outer, inner, exp2(-max(height - lift, 0.0) / (thin * 0.45)));
  // Brighter at night: a little over white near the ground, so the
  // bloom gives it a soft halo. Against the dark sky it stands out
  // far more than by day anyway, so it's a touch thinner, to keep
  // the trees at the planet's edge from washing out.
  colour *= 1.0 + ${NIGHT_BOOST.toFixed(2)} * night;
  glow *= 1.0 - 0.15 * night;

  // Fade away as the camera comes in close.
  float far = length(toMiddle);
  glow *= smoothstep(fadeIn, fadeOut, far);

  float alpha = clamp(glow * 0.95, 0.0, 0.92);
  gl_FragColor = vec4(colour, alpha);

  // Haze takes the glow away with the planet behind it: thin the
  // glow out instead of tinting it, so far planets don't get a
  // halo of fog colour.
  #if defined(USE_FOG) && !defined(FOG_EXP2)
    gl_FragColor.a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
