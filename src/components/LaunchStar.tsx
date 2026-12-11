import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { ExtrudeGeometry, Shape, type Group } from "three";
import type { Planet as PlanetData } from "../data/planets";
import { useTravel } from "../store";

// Trace a 5-point star outline by alternating between an outer and inner radius.
function makeStarShape(points = 5, outer = 1, inner = 0.45) {
  const shape = new Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = Math.PI / 2 + (i * Math.PI) / points; // start pointing straight up
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  return shape;
}

// Built once at load and shared by every Launch Star. center() puts its middle at 0,0,0.
const STAR_GEOMETRY = new ExtrudeGeometry(makeStarShape(), {
  depth: 0.3,
  bevelEnabled: true,
  bevelThickness: 0.12,
  bevelSize: 0.1,
  bevelSegments: 1,
}).center();

export function LaunchStar({ planet }: { planet: PlanetData }) {
  const spinner = useRef<Group>(null);
  const [hovered, setHovered] = useState(false);
  // Only the star on the planet you're currently on can be used.
  const isHere = useTravel((s) => s.currentPlanetId === planet.id);
  const openMenu = useTravel((s) => s.openMenu);
  const active = isHere && hovered;

  useFrame((_, delta) => {
    if (spinner.current) spinner.current.rotation.y += delta * 1.5;
  });

  // Float just off the surface, up and to the right of the planet's center.
  const d = planet.radius + 1.5;
  const position: [number, number, number] = [d * 0.6, d * 0.6, d * 0.5];

  return (
    <group position={position} scale={active ? 1.25 : 1}>
      <group ref={spinner}>
        <mesh
          geometry={STAR_GEOMETRY}
          onClick={(e) => {
            if (!isHere) return;
            e.stopPropagation(); // don't let the planet behind it get the click too
            openMenu();
          }}
          onPointerOver={(e) => {
            if (!isHere) return;
            e.stopPropagation();
            setHovered(true);
            document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            setHovered(false);
            document.body.style.cursor = "auto";
          }}
        >
          <meshStandardMaterial
            color="#c9f3ff"
            emissive="#4fd2ff"
            emissiveIntensity={isHere ? (active ? 1.4 : 0.7) : 0.1}
            flatShading
            roughness={0.3}
          />
        </mesh>
      </group>
    </group>
  );
}
