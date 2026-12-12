import { useState } from "react";
import type { Material } from "three";
import type { Planet } from "../../data/planets";
import { STEPS, VENUES, type VenueId } from "../../data/venues";
import { useTravel } from "../../store";
import { Board } from "../landmarks/parts";
import { STONE, TIMBER } from "../landmarks/materials";
import { Villager, type Mood } from "../Villager";

// Every venue stands on a stone base this deep, reaching down past
// any slope's low side.
const BASE = 1.8;

type DeckProps = {
  half: [number, number]; // half its width (x) and depth (z)
  floor: number;
  top: Material; // what you walk on
  x?: number;
};

/** A flat floor on a stone base, its front toward +z. */
export function Deck({ half, floor, top, x = 0 }: DeckProps) {
  const [w, d] = [half[0] * 2, half[1] * 2];
  return (
    <group position-x={x}>
      <mesh material={STONE} position-y={floor - 0.1 - BASE / 2}>
        <boxGeometry args={[w + 0.1, BASE, d + 0.1]} />
      </mesh>
      <mesh material={top} position-y={floor - 0.05}>
        <boxGeometry args={[w - 0.1, 0.1, d - 0.1]} />
      </mesh>
    </group>
  );
}

type RoundDeckProps = {
  radius: number;
  floor: number;
  top: Material;
  sides?: number; // 8 for an octagon; round if not given
  x?: number;
};

/** A round (or eight-sided) floor on a stone base. */
export function RoundDeck({ radius, floor, top, sides = 24, x = 0 }: RoundDeckProps) {
  // Eight sides: corners at 22.5 degrees off +z, like the posts.
  const start = sides === 8 ? Math.PI / 8 : 0;
  return (
    <group position-x={x}>
      <mesh material={STONE} position-y={floor - 0.1 - BASE / 2}>
        <cylinderGeometry
          args={[radius + 0.05, radius + 0.05, BASE, sides, 1, false, start]}
        />
      </mesh>
      <mesh material={top} position-y={floor - 0.05}>
        <cylinderGeometry
          args={[radius - 0.05, radius - 0.05, 0.1, sides, 1, false, start]}
        />
      </mesh>
    </group>
  );
}

type StepsProps = { x?: number; z: number; floor: number; width?: number };

/** Stone steps down from a floor's front edge at `z`. */
export function Steps({ x = 0, z, floor, width = 1.8 }: StepsProps) {
  return (
    <group position-x={x}>
      {Array.from({ length: STEPS.count }, (_, i) => {
        const top = floor - STEPS.drop * (i + 1);
        return (
          <mesh
            key={i}
            material={STONE}
            position={[0, (top - BASE) / 2, z + STEPS.depth * (i + 0.5)]}
          >
            <boxGeometry args={[width, top + BASE, STEPS.depth]} />
          </mesh>
        );
      })}
    </group>
  );
}

type SignProps = {
  planet: Planet;
  at: [number, number];
  lines: string[];
  link?: string; // clicking the board opens this
};

/** A board on two posts out front, saying what goes on here. */
export function VenueSign({ planet, at, lines, link }: SignProps) {
  const isHere = useTravel((s) => s.currentPlanetId === planet.id);
  const [hovered, setHovered] = useState(false);
  return (
    <group position={[at[0], 0, at[1]]} rotation-y={-0.5}>
      {[-0.6, 0.6].map((x) => (
        <mesh key={x} material={TIMBER} position={[x, 0.8, 0]}>
          <boxGeometry args={[0.12, 2.4, 0.12]} />
        </mesh>
      ))}
      <Board
        lines={lines}
        width={1.6}
        height={0.85}
        position={[0, 1.55, 0.08]}
        glow={!!link && isHere && hovered}
        onClick={(e) => {
          if (!link || !isHere) return;
          e.stopPropagation(); // the planet behind shouldn't get it
          window.open(link, "_blank", "noopener,noreferrer");
        }}
        onPointerOver={(e) => {
          if (!link || !isHere) return;
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          if (!link) return;
          setHovered(false);
          document.body.style.cursor = "auto";
        }}
      />
    </group>
  );
}

// No one in the background waves or talks.
const STILL = { current: { hello: 0, talking: false } as Mood };

/** The people busy in the background at a venue. */
export function Crew({ venue }: { venue: VenueId }) {
  const { crew, floor } = VENUES[venue];
  return (
    <>
      {crew.map((c, i) => (
        <group
          key={i}
          position={[c.at[0], c.ground ?? floor, c.at[1]]}
          rotation-y={c.turn}
        >
          <Villager
            look={c.look}
            mood={STILL}
            activity={c.activity}
            offset={i * 1.7}
            end={c.end}
          />
        </group>
      ))}
    </>
  );
}
