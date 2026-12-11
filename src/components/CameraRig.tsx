import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import { PLANETS } from "../data/planets";
import { useTravel } from "../store";

const FLIGHT_SECONDS = 1.6;
const ARC_HEIGHT = 6; // how far the camera rises mid-flight, so it swoops instead of sliding
const VIEW_DIR = new Vector3(0, 0.35, 1).normalize(); // view planets from the front, a bit above
const REDUCE_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// The parts of OrbitControls this file uses. R3F types state.controls loosely,
// so we describe what we need ourselves.
type Controls = { target: Vector3; enabled: boolean; update: () => void };

type Flight = {
  fromPos: Vector3;
  toPos: Vector3;
  fromTarget: Vector3;
  toTarget: Vector3;
  t: number; // 0 = just left, 1 = arrived
};

// Smooth start and stop instead of constant speed.
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export function CameraRig() {
  // get() reads R3F's latest state (camera, controls...) at the moment you call it.
  const get = useThree((s) => s.get);
  // <OrbitControls makeDefault /> in App registers itself in R3F state once it mounts.
  const controlsReady = useThree((s) => s.controls !== null);
  const currentPlanetId = useTravel((s) => s.currentPlanetId);
  // Changes every frame, so it lives in a ref: updating a ref doesn't re-render.
  const flight = useRef<Flight | null>(null);

  // When the current planet changes (and once the controls exist), plan a flight there.
  useEffect(() => {
    const { camera } = get();
    const controls = get().controls as unknown as Controls | null;
    const planet = PLANETS.find((p) => p.id === currentPlanetId);
    if (!planet || !controls) return;
    const toTarget = new Vector3(...planet.position);
    flight.current = {
      fromPos: camera.position.clone(),
      toPos: toTarget.clone().addScaledVector(VIEW_DIR, planet.radius * 3.2),
      fromTarget: controls.target.clone(),
      toTarget,
      t: 0,
    };
    controls.enabled = false; // no dragging the camera mid-flight
  }, [currentPlanetId, controlsReady, get]);

  useFrame((state, delta) => {
    const f = flight.current;
    const controls = state.controls as unknown as Controls | null;
    if (!f || !controls) return;
    f.t = REDUCE_MOTION ? 1 : Math.min(f.t + delta / FLIGHT_SECONDS, 1);
    const e = easeInOutCubic(f.t);
    state.camera.position.lerpVectors(f.fromPos, f.toPos, e);
    state.camera.position.y += Math.sin(Math.PI * f.t) * ARC_HEIGHT;
    controls.target.lerpVectors(f.fromTarget, f.toTarget, e);
    controls.update(); // re-aim the camera at the new target
    if (f.t === 1) {
      flight.current = null;
      controls.enabled = true; // orbit around the new planet
    }
  });

  return null; // moves the camera; draws nothing
}
