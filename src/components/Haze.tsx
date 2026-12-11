import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Fog } from "three";
import { isCloseUp } from "../store";

// While the camera follows you, the sky's fog moves in to these
// distances: things start to fade at `near` units away and are
// gone by `far`. The other planets fade out of view. The rest of
// the time, the fog keeps the far-off distances SunnySky set.
const CLOSE = { near: 16, far: 45 };

/** Pulls the fog in while the camera follows you, and back out. */
export function Haze() {
  const open = useRef<{ near: number; far: number } | null>(null);

  useFrame(({ scene }, delta) => {
    const fog = scene.fog;
    if (!(fog instanceof Fog)) return;
    // The first time through, remember SunnySky's distances.
    open.current ??= { near: fog.near, far: fog.far };
    const want = isCloseUp() ? CLOSE : open.current;
    // Go part of the way there each frame, for a smooth change.
    const blend = 1 - Math.exp(-2 * Math.min(delta, 0.1));
    fog.near += (want.near - fog.near) * blend;
    fog.far += (want.far - fog.far) * blend;
  });

  return null; // changes the fog; draws nothing
}
