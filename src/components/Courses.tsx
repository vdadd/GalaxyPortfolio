import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  Color,
  Group,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  SphereGeometry,
  Vector3,
} from "three";
import { allCourses, coursesFor, type Course, type CourseKind } from "../data/courses";
import type { Planet } from "../data/planets";
import type { Shape } from "../data/solids";
import { player, useTravel } from "../store";
import { useShards } from "../utils/shards";
import { fanfare, shardChime } from "../utils/sfx";
import { Prompt, type PromptAction } from "./Prompt";

// Every piece reaches this far down into the ground, so it never
// floats where the ground dips away from its middle.
const BURY = 2;

// Each kind of course has its own stone and trim.
const STONE: Record<CourseKind, MeshStandardMaterial> = {
  spire: new MeshStandardMaterial({ color: "#a59cc8", flatShading: true, roughness: 0.9 }),
  mesa: new MeshStandardMaterial({ color: "#d9b07a", flatShading: true, roughness: 0.95 }),
  steps: new MeshStandardMaterial({ color: "#9fb4c8", flatShading: true, roughness: 0.9 }),
};
const GOLD = new MeshStandardMaterial({ color: "#f2c14e", flatShading: true, metalness: 0.3, roughness: 0.45 });
const GRASS = new MeshStandardMaterial({ color: "#6cbf4a", flatShading: true, roughness: 1 });
// Glowing marks on the spire's inner faces: the walls to kick off.
const RUNE = new MeshStandardMaterial({
  color: "#bff3ff",
  emissive: "#5fe2ff",
  emissiveIntensity: 2.2,
  toneMapped: false,
});

// How close you must get to a shard to pick it up, and to a course
// to see its tip.
const REACH = 1.1;
const TIP_RANGE = 6.5;

const TIPS: Record<CourseKind, PromptAction[]> = {
  spire: [
    { key: "Space", label: "Jump between the pillars" },
    { key: "Space ", label: "Touching a wall in the air: kick off it" },
  ],
  mesa: [
    { key: "Space ×3", label: "On the run, jump again as you land: triple jump" },
  ],
  steps: [{ key: "Space", label: "Hop up the steps to the top" }],
};

/** A planet's climbing courses and the star shards on top of them. */
export function Courses({ planet }: { planet: Planet }) {
  const courses = useMemo(() => coursesFor(planet), [planet]);
  return (
    <>
      {courses.map((course) => (
        <CourseModel key={course.id} course={course} planet={planet} />
      ))}
    </>
  );
}

function Piece({ shape, kind }: { shape: Shape; kind: CourseKind }) {
  const height = shape.top + BURY;
  const middleY = shape.top - height / 2;
  if ("radius" in shape) {
    return (
      <group position={[shape.at[0], 0, shape.at[1]]}>
        <mesh material={STONE[kind]} position-y={middleY}>
          <cylinderGeometry args={[shape.radius, shape.radius * 1.08, height, kind === "mesa" ? 14 : 8]} />
        </mesh>
        {/* A cap on top: grass on the mesa, gold on the steps. */}
        <mesh material={kind === "mesa" ? GRASS : GOLD} position-y={shape.top + 0.04}>
          <cylinderGeometry args={[shape.radius * 1.04, shape.radius * 1.04, 0.1, kind === "mesa" ? 14 : 8]} />
        </mesh>
        {kind === "mesa" && (
          <mesh material={GOLD} position-y={shape.top - 0.12}>
            <torusGeometry args={[shape.radius * 1.03, 0.07, 5, 18]} />
          </mesh>
        )}
      </group>
    );
  }
  const [hx, hz] = shape.half;
  const inward = -Math.sign(shape.at[0]); // the spire's inner face
  return (
    <group position={[shape.at[0], 0, shape.at[1]]} rotation-y={shape.turn ?? 0}>
      <mesh material={STONE[kind]} position-y={middleY}>
        <boxGeometry args={[hx * 2, height, hz * 2]} />
      </mesh>
      <mesh material={GOLD} position-y={shape.top + 0.06}>
        <boxGeometry args={[hx * 2 + 0.12, 0.12, hz * 2 + 0.12]} />
      </mesh>
      {/* Glowing marks up the inner face, every so often. */}
      {kind === "spire" &&
        Array.from({ length: 5 }, (_, i) => (
          <mesh
            key={i}
            material={RUNE}
            position={[inward * (hx + 0.01), 0.9 + i * 1.1, 0]}
            rotation-y={Math.PI / 2}
          >
            <planeGeometry args={[0.5, 0.18]} />
          </mesh>
        ))}
    </group>
  );
}

const GEM = new OctahedronGeometry(0.3, 0);
const HALO = new SphereGeometry(0.6, 16, 10);
const SPARK = new SphereGeometry(0.06, 6, 4);
const SPARKS = 14;

// Reused every frame.
const centre = new Vector3();

function CourseModel({ course, planet }: { course: Course; planet: Planet }) {
  const found = useShards((s) => s.found.includes(course.id));
  const collect = useShards((s) => s.collect);
  const [near, setNear] = useState(false);
  // Where the course's middle and its shard are, in the world.
  const { middle, shardAt } = useMemo(() => {
    const offset = new Vector3(...planet.position);
    return {
      middle: course.position.clone().add(offset),
      shardAt: course.shard.clone().applyQuaternion(course.quaternion).add(course.position).add(offset),
    };
  }, [course, planet]);
  const gem = useRef<Group>(null);
  const burst = useRef<Group>(null);
  const burstAt = useRef(-1);
  const sparkWays = useMemo(
    () =>
      Array.from({ length: SPARKS }, (_, i) => {
        const y = 1 - (2 * (i + 0.5)) / SPARKS;
        const r = Math.sqrt(1 - y * y);
        const a = i * 2.4;
        return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      }),
    [],
  );
  // Each shard its own colour, round the rainbow.
  const tint = useMemo(() => {
    const index = allCourses().findIndex((c) => c.id === course.id);
    return new Color().setHSL((index * 0.13) % 1, 0.85, 0.62);
  }, [course.id]);
  const gemMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        color: tint,
        emissive: tint,
        emissiveIntensity: 1.8,
        flatShading: true,
        toneMapped: false,
      }),
    [tint],
  );
  const haloMaterial = useMemo(
    () =>
      new MeshBasicMaterial({
        color: tint,
        transparent: true,
        opacity: 0.18,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [tint],
  );
  const sparkMaterial = useMemo(
    () => new MeshBasicMaterial({ color: tint.clone().multiplyScalar(2.5), toneMapped: false }),
    [tint],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const spin = gem.current;
    if (spin) {
      spin.rotation.y = t * 1.6;
      spin.position.y = course.shard.y + Math.sin(t * 2 + course.shard.x) * 0.12;
    }
    // The burst of sparks when you pick it up: out, then gone.
    const sparks = burst.current;
    if (sparks) {
      const age = burstAt.current < 0 ? -1 : t - burstAt.current;
      sparks.visible = age >= 0 && age < 0.9;
      if (sparks.visible) {
        sparks.children.forEach((child, i) => {
          const out = 2.4 * (1 - Math.exp(-age * 5));
          child.position.copy(sparkWays[i]).multiplyScalar(out);
          child.scale.setScalar(1 - age / 0.9);
        });
      }
    }
    const here = useTravel.getState().currentPlanetId === planet.id;
    if (!here) return;
    // Your middle, not your feet.
    centre.copy(player.up).multiplyScalar(0.8).add(player.position);
    if (!found && centre.distanceTo(shardAt) < REACH) {
      collect(course.id);
      burstAt.current = t;
      const count = useShards.getState().found.length;
      if (count === allCourses().length) fanfare();
      else shardChime(count);
    }
    // The tip shows when you're near and haven't got it yet.
    const close = !found && player.position.distanceTo(middle) < TIP_RANGE;
    if (close !== near) setNear(close);
  });

  return (
    <group position={course.position} quaternion={course.quaternion}>
      {course.shapes.map((shape, i) => (
        <Piece key={i} shape={shape} kind={course.kind} />
      ))}
      <group ref={gem} position={[course.shard.x, course.shard.y, course.shard.z]} visible={!found}>
        <mesh geometry={GEM} material={gemMaterial} scale={[1, 1.5, 1]} />
        <mesh geometry={HALO} material={haloMaterial} userData={{ noShadow: true }} />
      </group>
      <group ref={burst} position={[course.shard.x, course.shard.y, course.shard.z]} visible={false}>
        {sparkWays.map((_, i) => (
          <mesh key={i} geometry={SPARK} material={sparkMaterial} />
        ))}
      </group>
      <Prompt
        actions={TIPS[course.kind]}
        shown={near}
        position={[0, course.kind === "mesa" ? 4.2 : course.kind === "spire" ? 3 : 2.5, 0]}
      />
    </group>
  );
}
