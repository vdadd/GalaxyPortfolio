import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { PointLight, Vector3 } from "three";
import { lampsFor } from "../data/lamps";
import { PLANETS } from "../data/planets";
import { LAMP } from "../data/solids";
import { player } from "../store";
import { sky, tickSky } from "../utils/dayNight";
import { standFacingView } from "../utils/placement";
import { LANTERN_GLASS } from "./Lamps";
import { GLASS as WINDOW_GLASS } from "./landmarks/materials";

// Where a lamp's lantern hangs, from the foot of its post (see Lamp
// in Lamps.tsx): out along the crook and near the top.
const LANTERN = new Vector3(0.54, 2.2, 0);

// At night the lanterns light up the street around them. A real light
// for every lamp in the galaxy would be far too slow, so a handful of
// lights move to whichever lanterns are nearest you.
const POOL = 4;
const REACH = 7; // how far a lantern's light carries
const BRIGHTNESS = 9;

/** Every lantern in the galaxy, in world space. */
function allLanterns() {
  const out: Vector3[] = [];
  for (const planet of PLANETS) {
    const centre = new Vector3(...planet.position);
    for (const lamp of lampsFor(planet)) {
      const spot = standFacingView(planet, lamp, LAMP.radius);
      out.push(LANTERN.clone().applyQuaternion(spot.quaternion).add(spot.position).add(centre));
    }
  }
  return out;
}

/**
 * Moves the time of day on, and lights the town for the night:
 * lanterns and windows glow brighter, and the lanterns near you
 * throw warm light on the cobbles.
 */
export function DayNight() {
  const lanterns = useMemo(() => allLanterns(), []);
  const lights = useRef<(PointLight | null)[]>([]);
  const order = useMemo(() => lanterns.map((_, i) => i), [lanterns]);

  useFrame((_, delta) => {
    tickSky(delta);
    const { night, dusk } = sky;
    // The lamps come on at dusk, and the windows glow as people light
    // their lamps indoors.
    LANTERN_GLASS.emissiveIntensity = 3.2 + 2.8 * night;
    WINDOW_GLASS.emissiveIntensity = 0.4 + 0.6 * dusk + 2.4 * night;

    const lit = Math.max(night, dusk * 0.4);
    // The nearest lanterns to you, nearest first.
    if (lit > 0.01) {
      const here = player.position;
      order.sort((a, b) => lanterns[a].distanceToSquared(here) - lanterns[b].distanceToSquared(here));
    }
    for (let i = 0; i < POOL; i++) {
      const light = lights.current[i];
      if (!light) continue;
      const lantern = lanterns[order[i]];
      if (lantern) light.position.copy(lantern);
      // Lights stay in the scene all day at no brightness: adding and
      // removing lights would make every material rebuild its shader.
      light.intensity = lantern ? BRIGHTNESS * lit : 0;
    }
  });

  return (
    <>
      {Array.from({ length: POOL }, (_, i) => (
        <pointLight
          key={i}
          ref={(light) => {
            lights.current[i] = light;
          }}
          color="#ffc46b"
          intensity={0}
          distance={REACH}
          decay={2}
        />
      ))}
    </>
  );
}
