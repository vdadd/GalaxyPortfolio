import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { isCloseUp } from "../store";

// How far the camera swings, in radians, per pixel you drag.
const TURN_PER_PIXEL = 0.006;
const TILT_PER_PIXEL = 0.004;
// How far down and up from its usual height the camera can tilt.
const LOWEST = -0.3; // nearly level with you
const HIGHEST = 0.8; // looking down on you from above
// After you let go: how many seconds the camera stays put, and how
// fast it then drifts back behind you. Bigger is faster.
const WAIT = 1;
const DRIFT = 2.5;

/**
 * Drag on the scene to swing the follow camera around you. Returns
 * a ref to how far it's turned (around you) and tilted (up or down)
 * from its usual spot behind you. A second after you let go, both
 * drift back to 0.
 */
export function useDragLook() {
  const canvas = useThree((s) => s.gl.domElement);
  const look = useRef({ turn: 0, tilt: 0, held: false, idle: 0 });

  useEffect(() => {
    // Where the pointer was last, while a drag is going on.
    let last: { x: number; y: number } | null = null;

    const down = (event: PointerEvent) => {
      // The main button only, and only while following you: in the
      // free view, OrbitControls does the dragging.
      if (event.button !== 0 || !isCloseUp()) return;
      last = { x: event.clientX, y: event.clientY };
      look.current.held = true;
      // Keep getting moves even if the pointer leaves the canvas.
      canvas.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (!last) return;
      const l = look.current;
      l.turn -= (event.clientX - last.x) * TURN_PER_PIXEL;
      const tilt = l.tilt + (event.clientY - last.y) * TILT_PER_PIXEL;
      l.tilt = Math.min(Math.max(tilt, LOWEST), HIGHEST);
      last = { x: event.clientX, y: event.clientY };
    };
    const up = (event: PointerEvent) => {
      if (!last) return;
      last = null;
      look.current.held = false;
      look.current.idle = 0;
      if (canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
    };

    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
    };
  }, [canvas]);

  useFrame((_, delta) => {
    const l = look.current;
    if (l.held) return;
    l.idle += delta;
    if (l.idle < WAIT) return;
    const blend = 1 - Math.exp(-DRIFT * Math.min(delta, 0.1));
    // Go back the short way: first wrap the turn into -pi to pi.
    l.turn = Math.atan2(Math.sin(l.turn), Math.cos(l.turn));
    l.turn -= l.turn * blend;
    l.tilt -= l.tilt * blend;
  });

  return look;
}
