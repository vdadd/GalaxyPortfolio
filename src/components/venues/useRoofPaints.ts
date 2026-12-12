import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { FrontSide, MeshStandardMaterial, Vector3, type Side } from "three";
import type { Planet } from "../../data/planets";
import { player, useTravel } from "../../store";
import type { Placement } from "../../utils/placement";

// While you're inside, a roof fades to SEE_THROUGH, so the camera
// can see you through it. FADE is how fast. Bigger is faster.
const SEE_THROUGH = 0.15;
const FADE = 6;
const local = new Vector3(); // reused

type Inside = (x: number, y: number, z: number) => boolean;

/**
 * Paints for a roof that fades while you're under it.
 * `inside` says whether a point (in the venue's own space) is
 * under it. `side` is which side of each face shows.
 */
export function useRoofPaints(
  planet: Planet,
  spot: Placement,
  colors: string[],
  inside: Inside,
  side: Side = FrontSide,
) {
  const isHere = useTravel((s) => s.currentPlanetId === planet.id);
  const key = colors.join(",");
  const paints = useMemo(
    () =>
      key.split(",").map(
        (color) =>
          new MeshStandardMaterial({
            color,
            flatShading: true,
            roughness: 0.85,
            side,
          }),
      ),
    [key, side],
  );
  useEffect(() => () => paints.forEach((p) => p.dispose()), [paints]);
  const origin = useMemo(
    () => new Vector3(...planet.position).add(spot.position),
    [planet, spot],
  );
  const inverse = useMemo(() => spot.quaternion.clone().invert(), [spot]);
  const shown = useRef(1);

  useFrame((_, delta) => {
    local.copy(player.position).sub(origin).applyQuaternion(inverse);
    const under = isHere && inside(local.x, local.y, local.z);
    const want = under ? SEE_THROUGH : 1;
    shown.current += (want - shown.current) * (1 - Math.exp(-FADE * delta));
    fade(paints, shown.current);
  });
  return paints;
}

/** Show `paints` this much (0 to 1): see-through below 1. */
function fade(paints: MeshStandardMaterial[], shown: number) {
  const clear = shown < 0.99;
  for (const paint of paints) {
    // Only see-through while it fades, so it sorts and shades like
    // everything else the rest of the time.
    if (paint.transparent !== clear) {
      paint.transparent = clear;
      paint.depthWrite = !clear;
      paint.needsUpdate = true;
    }
    paint.opacity = shown;
  }
}
