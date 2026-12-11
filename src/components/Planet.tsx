import { useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import type { Mesh } from "three";
import type { Planet as PlanetData } from "../data/planets";
import { LaunchStar } from "./LaunchStar";

export function Planet({ data }: { data: PlanetData }) {
  const mesh = useRef<Mesh>(null);
  const [hovered, setHovered] = useState(false);
  // Labels attach to the element that receives mouse events. Wait until R3F has
  // connected it, or <Html> rebuilds mid-render and a label can disappear.
  const eventsReady = useThree((state) => Boolean(state.events.connected));

  // Runs every frame (~60x/sec). delta = seconds since last frame.
  useFrame((_, delta) => {
    if (mesh.current) mesh.current.rotation.y += delta * 0.4;
  });

  return (
    <group position={data.position}>
      <mesh
        ref={mesh}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
      >
        <icosahedronGeometry args={[data.radius, 2]} />
        <meshStandardMaterial
          color={data.color}
          flatShading
          roughness={0.8}
          emissive={data.color}
          emissiveIntensity={hovered ? 0.4 : 0}
        />
      </mesh>
      <LaunchStar planet={data} />
      {eventsReady && (
        <Html position={[0, data.radius + 1, 0]} center>
          <div className="planet-label">{data.name}</div>
        </Html>
      )}
    </group>
  );
}
