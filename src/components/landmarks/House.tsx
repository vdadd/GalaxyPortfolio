import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import {
  DoubleSide,
  MeshStandardMaterial,
  type Group,
  type Mesh,
} from "three";
import type { Focus, Theme } from "../../data/town";
import { ElectricGuitar } from "../BandGear";
import { Dumbbell } from "../GymGear";
import { textTexture } from "../../utils/textTexture";
import {
  ArchedDoor,
  FlowerBox,
  GableRoof,
  RoundWindow,
  Smoke,
  SquareWindow,
} from "./parts";
import {
  GOLD,
  IRON,
  METAL,
  STONE,
  TIMBER,
  WOOD,
  paint,
} from "./materials";

type Vec3 = [number, number, number];

export type HouseProps = {
  theme: Theme;
  focus?: Focus; // which hobby, on a hobby road about just one
  // 0: a plain cottage. 1: a cottage with a touch of its theme.
  // 2: a building all about it.
  level: 0 | 1 | 2;
  variant: number; // picks colors and which kind of building
};

// A cottage's walls: WIDTH across, DEPTH front to back, HEIGHT tall,
// on a floor FLOOR up. Its front (+z) has the door.
const WIDTH = 2.6;
const DEPTH = 2.2;
const HEIGHT = 1.7;
const FLOOR = 0.2;
const TOP = FLOOR + HEIGHT;

const WALLS = ["#f8ecd4", "#f6d6c8", "#dfeccf", "#d8e6f2", "#f3e3b3", "#eed9f0"];
const ROOFS = ["#e0574a", "#4a7fc0", "#5a9e5a", "#c9783e", "#8e5ac0", "#d8a23a"];
const BRICK = paint("#b5573f");
const SLATE = paint("#55606e");
const TRIM = paint("#f4f1ea");
const WHITE = paint("#eef2f6");
const PANEL = paint("#26406e");
const BLACK = paint("#1e1e24");

const glows = new Map<string, MeshStandardMaterial>();

/** Glows on its own, like a lamp or a screen. Made once a color. */
function glow(color: string, strength = 1) {
  const key = `${color} ${strength}`;
  let material = glows.get(key);
  if (!material) {
    material = new MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: strength,
      flatShading: true,
    });
    glows.set(key, material);
  }
  return material;
}
const CYAN = glow("#5ff3ff", 0.9);
const RED_LIGHT = glow("#ff4d4d", 1.2);
const GREEN_LIGHT = glow("#6dff8a", 1.2);
const DOME = new MeshStandardMaterial({
  color: "#a9f2ff",
  emissive: "#5ad8ff",
  emissiveIntensity: 0.25,
  transparent: true,
  opacity: 0.45,
  flatShading: true,
  side: DoubleSide,
});

/**
 * A house in a town: plain near the square, and the farther out,
 * the more it takes after its road's theme (see town.ts).
 */
export function House({ theme, focus, level, variant }: HouseProps) {
  if (level === 2) {
    if (theme === "hobby") return <Shop shop={shopFor(focus, variant)} />;
    if (theme === "tech") {
      return variant % 2 ? <ServerTower /> : <Pod variant={variant} />;
    }
    if (theme === "campus") return <Hall variant={variant} />;
  }
  const brick = theme === "campus" && level === 1;
  const walls = brick ? BRICK : paint(WALLS[variant % WALLS.length]);
  const roof = brick ? SLATE : paint(ROOFS[(variant * 7) % ROOFS.length]);
  return (
    <group>
      <Cottage walls={walls} roof={roof} chimney={variant % 3 !== 1} />
      {level === 1 && theme === "tech" && <TechTouch variant={variant} />}
      {level === 1 && theme === "hobby" && (
        <HobbyTouch touch={touchFor(focus, variant)} />
      )}
      {brick && <Pennant />}
    </group>
  );
}

type CottageProps = {
  walls: MeshStandardMaterial;
  roof: MeshStandardMaterial;
  chimney: boolean;
};

/** Walls, a door, windows and a pitched roof. */
function Cottage({ walls, roof, chimney }: CottageProps) {
  const front = DEPTH / 2;
  return (
    <group>
      <Base width={WIDTH} depth={DEPTH} />
      <mesh material={walls} position-y={FLOOR + HEIGHT / 2}>
        <boxGeometry args={[WIDTH, HEIGHT, DEPTH]} />
      </mesh>
      <ArchedDoor position={[0, FLOOR, front + 0.01]} />
      <SquareWindow position={[-0.85, 1.15, front + 0.02]} />
      <SquareWindow position={[0.85, 1.15, front + 0.02]} />
      <FlowerBox position={[-0.85, 0.72, front + 0.12]} />
      {/* A window on each side, too. */}
      {[1, -1].map((side) => (
        <group key={side} rotation-y={(side * Math.PI) / 2}>
          <RoundWindow position={[0, 1.2, WIDTH / 2 + 0.02]} radius={0.26} />
        </group>
      ))}
      <GableRoof
        width={WIDTH}
        depth={DEPTH}
        rise={1}
        base={TOP}
        material={roof}
        gableMaterial={walls}
      />
      {chimney && (
        <group position={[0.75, 0, -0.45]}>
          <mesh material={STONE} position-y={TOP + 0.9}>
            <boxGeometry args={[0.36, 1.1, 0.36]} />
          </mesh>
          <Smoke position={[0, TOP + 1.5, 0]} />
        </group>
      )}
      <Step z={front + 0.25} />
    </group>
  );
}

/** A stone base reaching down past the slope under it. */
function Base({ width, depth }: { width: number; depth: number }) {
  return (
    <mesh material={STONE} position-y={FLOOR - 0.8}>
      <boxGeometry args={[width + 0.2, 1.6, depth + 0.2]} />
    </mesh>
  );
}

/** A wooden step up to the door. */
function Step({ z }: { z: number }) {
  return (
    <mesh material={WOOD} position={[0, 0.1, z]}>
      <boxGeometry args={[0.9, 0.2, 0.4]} />
    </mesh>
  );
}

/** A light that blinks on and off, `every` seconds. */
function Blink({ position, every = 1.2, green }: BlinkProps) {
  const light = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (light.current) {
      light.current.visible = clock.elapsedTime % every < every * 0.55;
    }
  });
  return (
    <mesh
      ref={light}
      material={green ? GREEN_LIGHT : RED_LIGHT}
      position={position}
    >
      <icosahedronGeometry args={[0.07, 0]} />
    </mesh>
  );
}
type BlinkProps = { position: Vec3; every?: number; green?: boolean };

/** Something that turns round and round, `speed` radians a second. */
function Spin({ children, speed, axis = "y", position }: SpinProps) {
  const group = useRef<Group>(null);
  useFrame((_, delta) => {
    if (group.current) group.current.rotation[axis] += speed * delta;
  });
  return (
    <group ref={group} position={position}>
      {children}
    </group>
  );
}
type SpinProps = {
  children: ReactNode;
  speed: number;
  axis?: "x" | "y" | "z";
  position?: Vec3;
};

// ---- Techy -------------------------------------------------------

/** Solar panels on the roof and an antenna: the techy end begins. */
function TechTouch({ variant }: { variant: number }) {
  // The back slope of the roof: down from the ridge at this tilt.
  const tilt = Math.atan2(1, DEPTH / 2);
  return (
    <group>
      <group position={[-0.3, TOP + 0.55, -0.6]} rotation-x={-tilt}>
        {[-0.45, 0.45].map((x) => (
          <mesh key={x} material={PANEL} position={[x, 0.15, 0]}>
            <boxGeometry args={[0.8, 0.05, 0.9]} />
          </mesh>
        ))}
      </group>
      <group position={[-1, TOP + 0.4, 0.3]}>
        <mesh material={METAL} position-y={0.6}>
          <cylinderGeometry args={[0.025, 0.025, 1.2, 5]} />
        </mesh>
        <Blink position={[0, 1.25, 0]} every={1 + (variant % 3) * 0.3} />
      </group>
      {variant % 2 === 0 && (
        <group position={[1.4, 1.5, 0.5]} rotation={[0.5, 0.6, 0]}>
          <mesh material={WHITE} rotation-x={Math.PI / 2}>
            <coneGeometry args={[0.3, 0.14, 10, 1, true]} />
          </mesh>
          <mesh material={IRON} position-z={0.12}>
            <cylinderGeometry args={[0.02, 0.02, 0.25, 4]} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/** A round white pod under a glass dome, a hologram floating over. */
function Pod({ variant }: { variant: number }) {
  const r = 1.35;
  return (
    <group>
      <mesh material={STONE} position-y={FLOOR - 0.8}>
        <cylinderGeometry args={[r + 0.15, r + 0.25, 1.6, 16]} />
      </mesh>
      <mesh material={WHITE} position-y={FLOOR + 0.8}>
        <cylinderGeometry args={[r, r, 1.6, 16]} />
      </mesh>
      {/* A glowing band round the middle, and one round the top. */}
      {[0.9, 1.75].map((y) => (
        <mesh key={y} material={CYAN} position-y={y} rotation-x={Math.PI / 2}>
          <torusGeometry args={[r + 0.02, 0.04, 4, 24]} />
        </mesh>
      ))}
      <mesh material={DOME} position-y={FLOOR + 1.6}>
        <sphereGeometry args={[r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      {/* A sliding door, lit round its edge. */}
      <mesh material={CYAN} position={[0, FLOOR + 0.65, r - 0.02]}>
        <boxGeometry args={[0.8, 1.3, 0.04]} />
      </mesh>
      <mesh material={IRON} position={[0, FLOOR + 0.65, r + 0.01]}>
        <boxGeometry args={[0.7, 1.2, 0.04]} />
      </mesh>
      {/* The hologram: a spinning, glowing crystal shape. */}
      <Spin speed={1.2} position={[0, FLOOR + 3.3, 0]}>
        <mesh material={CYAN}>
          {variant % 4 === 0 ? (
            <octahedronGeometry args={[0.4, 0]} />
          ) : (
            <icosahedronGeometry args={[0.35, 0]} />
          )}
        </mesh>
      </Spin>
      <mesh material={METAL} position-y={FLOOR + 2.65}>
        <cylinderGeometry args={[0.04, 0.08, 0.5, 6]} />
      </mesh>
      <Step z={r + 0.2} />
    </group>
  );
}

// Rows of lights down the front of a server tower.
const LEDS: Vec3[] = [0.6, 1.0, 1.4, 1.8, 2.2, 2.6].flatMap((y) =>
  [-0.45, -0.15, 0.15, 0.45].map((x): Vec3 => [x, y, 0]),
);

/** A tall dark tower of computers, its lights blinking away. */
function ServerTower() {
  const front = 0.85;
  return (
    <group>
      <Base width={2} depth={1.7} />
      <mesh material={BLACK} position-y={FLOOR + 1.5}>
        <boxGeometry args={[2, 3, 1.7]} />
      </mesh>
      <mesh material={CYAN} position-y={FLOOR + 3.02}>
        <boxGeometry args={[2.05, 0.06, 1.75]} />
      </mesh>
      {LEDS.map(([x, y], i) => (
        <Blink
          key={i}
          position={[x, y, front + 0.02]}
          every={0.6 + ((i * 7) % 5) * 0.25}
          green={i % 3 !== 0}
        />
      ))}
      {/* A dish on the roof, listening to the sky. */}
      <group position={[0.5, FLOOR + 3.3, 0]} rotation={[-0.7, 0.4, 0]}>
        <mesh material={WHITE}>
          <coneGeometry args={[0.45, 0.2, 12, 1, true]} />
        </mesh>
      </group>
      <mesh material={METAL} position={[-0.6, FLOOR + 3.6, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 1.2, 4]} />
      </mesh>
      <Blink position={[-0.6, FLOOR + 4.25, 0]} />
      <mesh material={IRON} position={[0, FLOOR + 0.6, front + 0.01]}>
        <boxGeometry args={[0.7, 1.2, 0.04]} />
      </mesh>
      <Step z={front + 0.2} />
    </group>
  );
}

// ---- Hobbies -----------------------------------------------------

type Touch = "record" | "football" | "dumbbells" | "note" | "pixels";
const TOUCHES: Record<Focus, Touch[]> = {
  music: ["record", "note"],
  games: ["pixels"],
  football: ["football"],
  fitness: ["dumbbells"],
};
const ALL_TOUCHES: Touch[] = ["record", "football", "pixels", "note"];

/** Which touch a cottage gets: one about its road's hobby, if any. */
function touchFor(focus: Focus | undefined, variant: number) {
  const list = focus ? TOUCHES[focus] : ALL_TOUCHES;
  return list[variant % list.length];
}

/** A touch of a hobby on a cottage. */
function HobbyTouch({ touch }: { touch: Touch }) {
  const front = DEPTH / 2;
  switch (touch) {
    case "record":
      // A record hung on the gable, like a shop sign.
      return (
        <group position={[0, TOP + 0.4, front + 0.05]}>
          <Record size={0.32} />
        </group>
      );
    case "football":
      // A football and a little goal out on the lawn.
      return (
        <group position={[1.7, 0, 1.2]}>
          <mesh material={paint("#8a4b25")} position-y={0.12} scale={[0.12, 0.12, 0.18]}>
            <icosahedronGeometry args={[1, 1]} />
          </mesh>
          <mesh material={paint("#f2d14a")} position={[0.3, 0.5, -0.6]}>
            <boxGeometry args={[0.06, 1, 0.06]} />
          </mesh>
        </group>
      );
    case "dumbbells":
      // A rack of dumbbells by the door.
      return (
        <group position={[1.65, 0, front - 0.2]}>
          <mesh material={IRON} position-y={0.3}>
            <boxGeometry args={[0.2, 0.6, 0.8]} />
          </mesh>
          {[-0.25, 0, 0.25].map((z) => (
            <group key={z} position={[0.1, 0.62, z]} rotation-y={Math.PI / 2}>
              <Dumbbell size={0.9} />
            </group>
          ))}
        </group>
      );
    case "pixels":
      // A heart made of square pixels, on the gable.
      return (
        <group position={[0, TOP + 0.4, front + 0.06]}>
          {HEART.map(([x, y], i) => (
            <mesh key={i} material={PIXEL} position={[x * 0.1, y * 0.1, 0]}>
              <boxGeometry args={[0.1, 0.1, 0.05]} />
            </mesh>
          ))}
        </group>
      );
    case "note":
      // A music note turning on the roof, like a weather vane.
      return (
        <Spin speed={0.8} position={[0, TOP + 1.3, 0]}>
          <Note />
        </Spin>
      );
  }
}

// A pixel heart, in pixels from its middle.
const HEART: [number, number][] = [
  [-2, 1], [-1, 2], [1, 2], [2, 1],
  [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0],
  [-1, 1], [0, 1], [1, 1],
  [-1, -1], [0, -1], [1, -1], [0, -2],
];
const PIXEL = glow("#ff5d8f", 0.5);

type ShopKind = "records" | "games" | "sports" | "gym" | "guitars";
const SHOPS: Record<ShopKind, { sign: string; walls: string; neon: string }> = {
  records: { sign: "RECORDS", walls: "#7a4fc2", neon: "#ff7ad9" },
  games: { sign: "GAMES", walls: "#3b6fd6", neon: "#7dff9c" },
  sports: { sign: "SPORTS", walls: "#2f8f5b", neon: "#ffe35c" },
  gym: { sign: "GYM", walls: "#d6573b", neon: "#ffffff" },
  guitars: { sign: "GUITARS", walls: "#c2803f", neon: "#ffd27a" },
};
const FOCUS_SHOPS: Record<Focus, ShopKind[]> = {
  music: ["records", "guitars"],
  games: ["games"],
  football: ["sports"],
  fitness: ["gym"],
};
// Where a road leads to every hobby, its shops show the two that
// stand out most from far off.
const ALL_SHOPS: ShopKind[] = ["records", "games"];

/** Which shop a building is: one about its road's hobby, if any. */
function shopFor(focus: Focus | undefined, variant: number) {
  const list = focus ? FOCUS_SHOPS[focus] : ALL_SHOPS;
  return list[variant % list.length];
}

/** A shop all about a hobby, something giant up on its roof. */
function Shop({ shop: kind }: { shop: ShopKind }) {
  const shop = SHOPS[kind];
  const front = DEPTH / 2;
  const walls = paint(shop.walls);
  return (
    <group>
      <Base width={WIDTH} depth={DEPTH} />
      <mesh material={walls} position-y={FLOOR + HEIGHT / 2}>
        <boxGeometry args={[WIDTH, HEIGHT, DEPTH]} />
      </mesh>
      {/* A flat roof with a low wall round it. */}
      <mesh material={TRIM} position-y={TOP + 0.1}>
        <boxGeometry args={[WIDTH + 0.2, 0.2, DEPTH + 0.2]} />
      </mesh>
      {/* A big shop window, and a door beside it. */}
      <mesh material={glow("#ffe9a8", 0.4)} position={[-0.5, 0.95, front + 0.02]}>
        <boxGeometry args={[1.1, 0.9, 0.05]} />
      </mesh>
      <mesh material={TIMBER} position={[0.75, FLOOR + 0.6, front + 0.02]}>
        <boxGeometry args={[0.6, 1.2, 0.06]} />
      </mesh>
      {/* A striped awning over them. */}
      {[-1, -0.6, -0.2, 0.2, 0.6, 1].map((x, i) => (
        <mesh
          key={x}
          material={i % 2 ? WHITE : paint(shop.neon === "#ffffff" ? "#d64b3f" : shop.neon)}
          position={[x, 1.6, front + 0.3]}
          rotation-x={0.5}
        >
          <boxGeometry args={[0.4, 0.04, 0.6]} />
        </mesh>
      ))}
      <Neon text={shop.sign} color={shop.neon} position={[0, 1.95, front + 0.06]} />
      <group position-y={TOP + 0.2}>
        <Giant shop={kind} />
      </group>
      <Step z={front + 0.25} />
    </group>
  );
}

/** The giant thing on a shop's roof. */
function Giant({ shop }: { shop: ShopKind }) {
  switch (shop) {
    case "records":
      return (
        <Spin speed={1} axis="z" position={[0, 1.05, 0]}>
          <Record size={0.95} />
        </Spin>
      );
    case "games":
      return (
        <group position={[0, 0.6, 0]} rotation-x={-0.3}>
          <Controller />
        </group>
      );
    case "sports":
      return (
        <Spin speed={0.6} position={[0, 0.75, 0]}>
          <mesh material={paint("#8a4b25")} scale={[0.55, 0.55, 0.85]} rotation-x={0.3}>
            <icosahedronGeometry args={[1, 1]} />
          </mesh>
        </Spin>
      );
    case "gym":
      return (
        <group position={[0, 0.55, 0]}>
          <Dumbbell size={7} />
        </group>
      );
    case "guitars":
      return (
        <group position={[-0.2, 1.3, 0]} rotation-z={1.2} scale={2.6}>
          <ElectricGuitar />
        </group>
      );
  }
}

/** A vinyl record, facing +z: black, with a colored label. */
function Record({ size }: { size: number }) {
  return (
    <group scale={size}>
      <mesh material={BLACK} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[1, 1, 0.06, 24]} />
      </mesh>
      <mesh material={paint("#e0574a")} position-z={0.035} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.35, 0.35, 0.01, 16]} />
      </mesh>
      <mesh material={GOLD} position-z={0.045} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.06, 0.06, 0.01, 8]} />
      </mesh>
    </group>
  );
}

/** A music note: a round head and a stem with a flag. */
function Note() {
  return (
    <group>
      <mesh material={BLACK} scale={[0.22, 0.16, 0.12]} position={[-0.12, 0, 0]}>
        <icosahedronGeometry args={[1, 1]} />
      </mesh>
      <mesh material={BLACK} position={[0.06, 0.4, 0]}>
        <boxGeometry args={[0.06, 0.8, 0.06]} />
      </mesh>
      <mesh material={BLACK} position={[0.2, 0.7, 0]} rotation-z={-0.6}>
        <boxGeometry args={[0.3, 0.08, 0.06]} />
      </mesh>
    </group>
  );
}

/** A game controller, facing +z. */
function Controller() {
  const body = paint("#3a3a48");
  return (
    <group>
      <mesh material={body}>
        <boxGeometry args={[1.6, 0.6, 0.4]} />
      </mesh>
      {[-0.75, 0.75].map((x) => (
        <mesh key={x} material={body} position={[x, -0.25, 0]} rotation-z={x * 0.5}>
          <cylinderGeometry args={[0.3, 0.25, 0.4, 8]} />
        </mesh>
      ))}
      {/* A cross pad on the left, four colored buttons on the right. */}
      <mesh material={BLACK} position={[-0.45, 0.02, 0.21]}>
        <boxGeometry args={[0.36, 0.12, 0.04]} />
      </mesh>
      <mesh material={BLACK} position={[-0.45, 0.02, 0.21]}>
        <boxGeometry args={[0.12, 0.36, 0.04]} />
      </mesh>
      {(
        [
          [0.45, 0.14, "#e0574a"],
          [0.45, -0.1, "#4a7fc0"],
          [0.33, 0.02, "#f2d14a"],
          [0.57, 0.02, "#5a9e5a"],
        ] as const
      ).map(([x, y, color]) => (
        <mesh key={color} material={paint(color)} position={[x, y, 0.21]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.06, 0.06, 0.05, 8]} />
        </mesh>
      ))}
    </group>
  );
}

type NeonProps = { text: string; color: string; position: Vec3 };

/** Words lit up in a colored glow on a dark board, facing +z. */
function Neon({ text, color, position }: NeonProps) {
  const texture = useMemo(() => {
    const made = textTexture([text], {
      width: 512,
      height: 128,
      background: "#221b33",
      ink: color,
    });
    return made;
  }, [text, color]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={position}>
      <boxGeometry args={[1.8, 0.45, 0.06]} />
      <meshStandardMaterial
        map={texture}
        emissiveMap={texture}
        emissive="#ffffff"
        emissiveIntensity={0.6}
      />
    </mesh>
  );
}

// ---- Campus ------------------------------------------------------

/** A little flag on the roof, like a college pennant. */
function Pennant() {
  return (
    <group position={[-0.9, TOP + 0.5, 0]}>
      <mesh material={TIMBER} position-y={0.5}>
        <cylinderGeometry args={[0.03, 0.03, 1, 5]} />
      </mesh>
      <mesh material={paint("#1f3a6e")} position={[0.28, 0.82, 0]} rotation-z={-0.08}>
        <boxGeometry args={[0.55, 0.3, 0.03]} />
      </mesh>
    </group>
  );
}

/**
 * A brick hall with white columns out front, under a pointed
 * front. One has a clock tower, the other a dome.
 */
function Hall({ variant }: { variant: number }) {
  const width = 3;
  const depth = 2;
  const front = depth / 2;
  const clock = variant % 2 === 0;
  return (
    <group position-z={-0.3}>
      <Base width={width} depth={depth + 1} />
      <mesh material={BRICK} position-y={FLOOR + 1}>
        <boxGeometry args={[width, 2, depth]} />
      </mesh>
      {/* The porch, its columns, and the pointed front over them. */}
      <mesh material={TRIM} position={[0, FLOOR - 0.05, front + 0.45]}>
        <boxGeometry args={[width, 0.1, 0.9]} />
      </mesh>
      {[-1.2, -0.4, 0.4, 1.2].map((x) => (
        <mesh key={x} material={TRIM} position={[x, FLOOR + 1, front + 0.75]}>
          <cylinderGeometry args={[0.12, 0.14, 2, 8]} />
        </mesh>
      ))}
      <mesh material={TRIM} position={[0, FLOOR + 2.1, front + 0.4]}>
        <boxGeometry args={[width + 0.2, 0.2, 1]} />
      </mesh>
      <group position={[0, FLOOR + 2.2, front + 0.85]} rotation-y={Math.PI / 2}>
        <mesh material={TRIM} scale={[0.1, 0.55, width / 2 + 0.1]}>
          <cylinderGeometry args={[1, 1, 1, 3, 1]} />
        </mesh>
      </group>
      <mesh material={SLATE} position-y={FLOOR + 2.15}>
        <boxGeometry args={[width + 0.1, 0.3, depth + 0.1]} />
      </mesh>
      {/* Tall windows, and a door. */}
      {[-0.95, 0.95].map((x) => (
        <mesh key={x} material={glow("#ffe9a8", 0.4)} position={[x, 1.2, front + 0.02]}>
          <boxGeometry args={[0.45, 1, 0.04]} />
        </mesh>
      ))}
      <mesh material={TIMBER} position={[0, FLOOR + 0.6, front + 0.02]}>
        <boxGeometry args={[0.6, 1.2, 0.05]} />
      </mesh>
      {clock ? <ClockTower y={FLOOR + 2.3} /> : <HallDome y={FLOOR + 2.3} />}
    </group>
  );
}

/** A square tower with a clock on each face, and a pointed top. */
function ClockTower({ y }: { y: number }) {
  return (
    <group position-y={y}>
      <mesh material={BRICK} position-y={0.6}>
        <boxGeometry args={[0.9, 1.2, 0.9]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <group key={i} rotation-y={(i * Math.PI) / 2}>
          <mesh material={TRIM} position={[0, 0.7, 0.46]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.3, 0.3, 0.03, 16]} />
          </mesh>
          <mesh material={BLACK} position={[0, 0.8, 0.48]}>
            <boxGeometry args={[0.03, 0.2, 0.02]} />
          </mesh>
          <mesh material={BLACK} position={[0.07, 0.7, 0.48]}>
            <boxGeometry args={[0.15, 0.03, 0.02]} />
          </mesh>
        </group>
      ))}
      <mesh material={SLATE} position-y={1.55} rotation-y={Math.PI / 4}>
        <coneGeometry args={[0.75, 0.7, 4]} />
      </mesh>
      <mesh material={GOLD} position-y={1.95}>
        <icosahedronGeometry args={[0.08, 0]} />
      </mesh>
    </group>
  );
}

/** A small green copper dome. */
function HallDome({ y }: { y: number }) {
  return (
    <group position-y={y}>
      <mesh material={TRIM} position-y={0.25}>
        <cylinderGeometry args={[0.65, 0.7, 0.5, 12]} />
      </mesh>
      <mesh material={paint("#5fae95")} position-y={0.5}>
        <sphereGeometry args={[0.65, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh material={GOLD} position-y={1.25}>
        <coneGeometry args={[0.06, 0.3, 5]} />
      </mesh>
    </group>
  );
}
