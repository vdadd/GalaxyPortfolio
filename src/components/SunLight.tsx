import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Color,
  DirectionalLight,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Vector3,
  type Material,
} from "three";
import { isCloseUp, player, useTravel } from "../store";
import { sky } from "../utils/dayNight";

// The sun's direction, from the ground toward the sun. It matches
// the sun painted in the sky (SUN_POSITION in SunnySky.tsx).
const SUN_DIRECTION = new Vector3(0.5, 0.8, 0.6).normalize();

// Shadows are drawn into a square picture taken from the sun's side,
// SHADOW_MAP pixels across, covering a box around whatever you're
// looking at. Close behind you the box is small, so shadows are sharp;
// from far away it covers the whole planet in view.
const SHADOW_MAP = 2048;
const NEAR_BOX = 20; // half the width of the box while following you
const FAR_BOX = 30; // half the width of the box from far away
// The sun's camera sits this far back from the middle of the box, and
// sees twice as far: enough to take in the whole planet, but not the
// planets next door, which would throw an eclipse over everything.
const SUN_BACK = 40;

// How dark shadows get, from 0 (none) to 1 (pitch black). Storybook
// shadows are soft and see-through, so the colours under them still
// show.
const SHADOW_STRENGTH = 0.62;

// A pale blue light from the opposite side of the sun, low and weak:
// it picks out the edges of things that face away from the sun, so
// they don't melt into the shade (the "rim" in three-point lighting).
const RIM_DIRECTION = new Vector3(-0.6, 0.25, -0.75).normalize();

const SUNLIGHT = new Color("#fff3d6");
const GOLDEN = new Color("#ffad6b");
const MOONLIGHT = new Color("#a9bcff");
const RIM = new Color("#bcd8ff");
const RIM_NIGHT = new Color("#6fd8ff");

/**
 * The sun: warm light from one side, casting soft shadows near you.
 * Also turns shadows on for every solid thing in the scene.
 */
export function SunLight() {
  const sun = useRef<DirectionalLight>(null);
  const rim = useRef<DirectionalLight>(null);
  const middle = useRef(new Vector3());
  const box = useRef(NEAR_BOX);
  const scene = useThree((s) => s.scene);

  // The light aims at its target, which has to be in the scene.
  useEffect(() => {
    const light = sun.current;
    if (!light) return;
    scene.add(light.target);
    return () => {
      scene.remove(light.target);
    };
  }, [scene]);

  useFrame(({ camera, controls }, delta) => {
    const light = sun.current;
    if (!light) return;
    // By day, warm sunlight; golden and lower at sunset; at night,
    // cool silver moonlight from the same side, dimmer, with fainter
    // shadows. The rim light turns a magical blue at night.
    const { night, dusk } = sky;
    light.color.copy(SUNLIGHT).lerp(GOLDEN, dusk).lerp(MOONLIGHT, night);
    light.intensity = 2.6 - 0.6 * dusk - 1.55 * night;
    light.shadow.intensity = SHADOW_STRENGTH - 0.2 * night;
    if (rim.current) {
      rim.current.color.copy(RIM).lerp(RIM_NIGHT, night);
      rim.current.intensity = 0.45 + 0.5 * night;
    }
    // What the shadows should centre on: you, once you're on a
    // planet; otherwise wherever the camera is looking.
    const target = (controls as unknown as { target?: Vector3 } | null)?.target;
    const want = useTravel.getState().started ? player.position : (target ?? camera.position);
    middle.current.copy(want);

    // Close behind you, a small sharp box; from afar, a wide one.
    const wantBox = isCloseUp() ? NEAR_BOX : FAR_BOX;
    box.current += (wantBox - box.current) * (1 - Math.exp(-3 * Math.min(delta, 0.1)));
    const half = box.current;
    const cam = light.shadow.camera;
    if (cam.right !== half) {
      cam.left = -half;
      cam.right = half;
      cam.top = half;
      cam.bottom = -half;
      cam.updateProjectionMatrix();
    }

    // Snap the middle to whole shadow pixels, seen from the sun, so
    // the edges of shadows hold still as you walk instead of
    // crawling and shimmering.
    const texel = (half * 2) / SHADOW_MAP;
    snapToTexels(middle.current, texel);

    light.target.position.copy(middle.current);
    light.position.copy(middle.current).addScaledVector(SUN_DIRECTION, SUN_BACK);
    light.target.updateMatrixWorld();
  });

  return (
    <>
      <directionalLight
        ref={sun}
        color="#fff3d6"
        intensity={2.6}
        castShadow
        shadow-mapSize={[SHADOW_MAP, SHADOW_MAP]}
        shadow-camera-near={1}
        shadow-camera-far={SUN_BACK * 2}
        shadow-bias={-0.0004}
        shadow-normalBias={0.035}
        shadow-radius={3}
        shadow-intensity={SHADOW_STRENGTH}
      />
      <directionalLight ref={rim} position={RIM_DIRECTION.clone().multiplyScalar(100)} color="#bcd8ff" intensity={0.45} />
      <ShadowCasters />
    </>
  );
}

// The sun's view, as a rotation: its right, up and forward.
const SUN_VIEW = new Matrix4().lookAt(SUN_DIRECTION, new Vector3(), new Vector3(0, 1, 0));
const SUN_VIEW_INVERSE = SUN_VIEW.clone().invert();

/** Move `point` (in place) to the nearest whole shadow pixel, as the sun sees it. */
function snapToTexels(point: Vector3, texel: number) {
  point.applyMatrix4(SUN_VIEW_INVERSE);
  point.x = Math.round(point.x / texel) * texel;
  point.y = Math.round(point.y / texel) * texel;
  point.applyMatrix4(SUN_VIEW);
}

// How often to look for new things to give shadows, in seconds.
// People and things come and go (a new planet's town, a flight's
// trail), so a quick look twice a second keeps up.
const RECHECK = 0.5;

/** Can this material show or throw a shadow? */
function lit(material: Material | Material[]) {
  const first = Array.isArray(material) ? material[0] : material;
  // Unlit materials (the sky, the sun, glowing bits, painted text)
  // ignore light, so they neither cast nor catch shadows.
  return !(first instanceof MeshBasicMaterial);
}

function solid(material: Material | Material[]) {
  const first = Array.isArray(material) ? material[0] : material;
  // See-through things (dust, glows, water) cast no shadow.
  return !first.transparent && first.depthWrite;
}

/**
 * Turns on shadows for everything solid in the scene. Anything can
 * opt out with `userData.noShadow = true` (glows, particles, water).
 */
function ShadowCasters() {
  const since = useRef(RECHECK);
  useFrame(({ scene }, delta) => {
    since.current += delta;
    if (since.current < RECHECK) return;
    since.current = 0;
    scene.traverse((object: Object3D) => {
      if (!(object instanceof Mesh)) return;
      const skip = object.userData.noShadow === true;
      const cast = !skip && lit(object.material) && solid(object.material);
      const receive = !skip && lit(object.material);
      if (object.castShadow !== cast) object.castShadow = cast;
      if (object.receiveShadow !== receive) object.receiveShadow = receive;
    });
  });
  return null;
}
