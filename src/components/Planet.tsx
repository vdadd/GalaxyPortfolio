import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { Vector3 } from "three";
import {
  PLANETS,
  starsOn,
  type Planet as PlanetData,
} from "../data/planets";
import { makeTerrainGeometry, seedFrom } from "../utils/terrain";
import { makeGroundMaterial } from "../utils/groundMaterial";
import { isCloseUp, useTravel } from "../store";
import { Decor } from "./Decor";
import { LaunchStar } from "./LaunchStar";
import { Landmarks } from "./Landmarks";
import { Lamps } from "./Lamps";
import { Npcs } from "./Npcs";
import { Water } from "./Water";
import { Atmosphere } from "./Atmosphere";
import { Wildlife } from "./Wildlife";
import { Courses } from "./Courses";

const LABEL_HEIGHT = 5; // above the planet's base radius, clear of the tallest trees
const SPHERES = PLANETS.map((p) => ({ center: new Vector3(...p.position), radius: p.radius }));

/** Does the straight line from a to b pass through the sphere at `center`? */
function lineHitsSphere(a: Vector3, b: Vector3, center: Vector3, radius: number) {
  const ab = b.clone().sub(a);
  // How far along a->b the point closest to the center is (0 = at a, 1 = at b).
  const t = Math.min(Math.max(center.clone().sub(a).dot(ab) / ab.lengthSq(), 0), 1);
  return a.clone().addScaledVector(ab, t).distanceTo(center) < radius;
}

export function Planet({ data }: { data: PlanetData }) {
  const [hovered, setHovered] = useState(false);
  const label = useRef<HTMLDivElement>(null);
  // Labels attach to the element that receives mouse events. Wait until R3F has
  // connected it, or <Html> rebuilds mid-render and a label can disappear.
  const eventsReady = useThree((state) => Boolean(state.events.connected));

  // Build the bumpy ground once, not on every render (hovering re-renders this component).
  const terrain = useMemo(
    () => makeTerrainGeometry(data.radius, seedFrom(data.id)),
    [data.radius, data.id],
  );
  // Free the geometry's GPU memory if this planet is ever removed.
  useEffect(() => () => terrain.dispose(), [terrain]);
  // The grass, with the paths drawn onto it.
  const ground = useMemo(() => makeGroundMaterial(data), [data]);
  useEffect(() => () => ground.dispose(), [ground]);

  // Where the label floats, in world space.
  const labelPoint = useMemo(
    () => new Vector3(...data.position).add(new Vector3(0, data.radius + LABEL_HEIGHT, 0)),
    [data.position, data.radius],
  );

  // Labels are HTML drawn on top of the 3D scene, so they'd show through planets.
  // Each frame, hide this one if any planet (this one included) is in the way.
  useFrame(({ camera }) => {
    const el = label.current;
    if (!el) return;
    const blocked = SPHERES.some((s) => lineHitsSphere(camera.position, labelPoint, s.center, s.radius));
    // Close behind you, the labels hide with the far-off planets,
    // and on the title screen they'd clutter the logo.
    const hide = blocked || isCloseUp() || !useTravel.getState().started;
    const opacity = hide ? "0" : "1";
    if (el.style.opacity !== opacity) el.style.opacity = opacity; // only touch the page when it changes
  });

  // Planets no longer spin: trees, landmarks and (in Phase 4) your character need
  // ground that holds still.
  return (
    <group position={data.position}>
      <mesh
        geometry={terrain}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
      >
        {/* A soft brighten when you hover the planet. */}
        <primitive
          object={ground}
          attach="material"
          emissiveIntensity={hovered ? 0.05 : 0}
        />
      </mesh>
      <Water planet={data} />
      <Decor planet={data} />
      {starsOn(data.id).map((_, i) => (
        <LaunchStar key={i} planet={data} index={i} />
      ))}
      <Landmarks planet={data} />
      <Lamps planet={data} />
      <Npcs planet={data} />
      <Wildlife planet={data} />
      <Courses planet={data} />
      <Atmosphere planet={data} />
      {/* zIndexRange keeps labels at z-index 0-100 (drei's default is ~16 million),
          so the travel menu (z-index 1000) can sit on top of them. */}
      {eventsReady && (
        <Html position={[0, data.radius + LABEL_HEIGHT, 0]} center zIndexRange={[100, 0]}>
          <div ref={label} className="planet-label" style={{ transition: "opacity 0.2s" }}>
            {data.name}
          </div>
        </Html>
      )}
    </group>
  );
}
