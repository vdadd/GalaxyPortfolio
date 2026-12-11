import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3, type CatmullRomCurve3 } from "three";
import { PLANETS, type Planet } from "../data/planets";
import { useTravel } from "../store";
import { flightPath } from "../utils/flight";

const SPEED = 35; // average flying speed, in units per second
const MIN_SECONDS = 1.8; // short hops still get a proper swoop
const MAX_SECONDS = 3.5; // long trips don't drag
// Share of the flight spent turning to face the new planet:
const TURN = 0.35;
const REDUCE_MOTION = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

// The parts of OrbitControls this file uses. R3F types
// state.controls loosely, so we describe what we need ourselves.
type Controls = {
  target: Vector3;
  enabled: boolean;
  minDistance: number;
  maxDistance: number;
  update: () => void;
};

type Flight = {
  path: CatmullRomCurve3;
  seconds: number;
  fromTarget: Vector3;
  planet: Planet;
  t: number; // 0 = just left, 1 = arrived
};

// Gentle speed-up and slow-down. Top speed is about 1.6x the
// average, so the camera doesn't whip through the clouds.
const easeInOutSine = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;
// 0 at t = 0, 1 once t reaches `end`, an S-shaped ramp in between.
const ramp = (t: number, end: number) => {
  const x = Math.min(t / end, 1);
  return x * x * (3 - 2 * x);
};

export function CameraRig() {
  // get() reads R3F's latest state (camera, controls...) at the
  // moment you call it.
  const get = useThree((s) => s.get);
  // <OrbitControls makeDefault /> in App registers itself in R3F
  // state once it mounts.
  const controlsReady = useThree((s) => s.controls !== null);
  const currentPlanetId = useTravel((s) => s.currentPlanetId);
  // This changes during a flight, so it lives in a ref: updating a
  // ref doesn't re-render.
  const flight = useRef<Flight | null>(null);

  // When the current planet changes (and once the controls exist),
  // plan a flight there.
  useEffect(() => {
    const { camera } = get();
    const controls = get().controls as unknown as Controls | null;
    const planet = PLANETS.find((p) => p.id === currentPlanetId);
    if (!planet || !controls) return;
    const start = camera.position.clone();
    const path = flightPath(start, planet);
    const seconds = path.getLength() / SPEED;
    flight.current = {
      path,
      seconds: Math.min(Math.max(seconds, MIN_SECONDS), MAX_SECONDS),
      fromTarget: controls.target.clone(),
      planet,
      t: 0,
    };
    controls.enabled = false; // no dragging the camera mid-flight
  }, [currentPlanetId, controlsReady, get]);

  useFrame((state, delta) => {
    const f = flight.current;
    const controls = state.controls as unknown as Controls | null;
    if (!f || !controls) return;
    f.t = REDUCE_MOTION ? 1 : Math.min(f.t + delta / f.seconds, 1);

    // getPointAt measures along the curve, so equal steps of t
    // cover equal distance.
    state.camera.position.copy(f.path.getPointAt(easeInOutSine(f.t)));
    // Turn from the old planet to the new one early on, then keep
    // looking at it.
    const toTarget = new Vector3(...f.planet.position);
    const turned = ramp(f.t, TURN);
    controls.target.lerpVectors(f.fromTarget, toTarget, turned);
    state.camera.lookAt(controls.target);

    if (f.t === 1) {
      flight.current = null;
      // Zoom limits suit this planet's size: no closer than just
      // above its trees, no farther than 7 times its radius.
      controls.minDistance = f.planet.radius + 6;
      controls.maxDistance = f.planet.radius * 7;
      controls.enabled = true; // orbit around the new planet
      controls.update();
    }
  });

  return null; // moves the camera; draws nothing
}
