import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, Object3D, Vector3, type InstancedMesh } from "three";
import type { Planet } from "../data/planets";
import { pathsFor } from "../data/paths";
import { TOWNS } from "../data/town";
import { player } from "../store";
import { takeBurst } from "../utils/dust";

const COUNT = 140; // bits in the pool, reused round and round
const FAST = 6; // you kick up dirt from this speed (a run is 8)
const RATE = 45; // bits a second at a full run
const LIFE = 0.55; // seconds each one lasts
const SIZE = 0.09; // how big a new one is
const KICK = 2.4; // how hard they're kicked back and up
const PULL = 9; // how hard they fall back down

// What gets kicked up: dirt and bits of grass off the grass and the
// trails, and pale dust off paving.
const DIRT = [new Color("#7a5534"), new Color("#8d6640"), new Color("#6b4a2c")];
const GRASS = new Color("#5f9e3a");
const DUST = [new Color("#d9d1c1"), new Color("#c8bfae")];

type Bit = { position: Vector3; velocity: Vector3; up: Vector3; age: number };

const place = new Object3D();
const back = new Vector3();
const side = new Vector3();

/**
 * Dirt (or dust, on paving) that sprays up behind your feet as you
 * run, and bursts out when you land a long jump. Each bit flies
 * back and up, falls, and shrinks away.
 */
export function SprintDust({ planet }: { planet: Planet }) {
  const mesh = useRef<InstancedMesh>(null);
  const bits = useRef<Bit[]>(
    Array.from({ length: COUNT }, () => ({
      position: new Vector3(),
      velocity: new Vector3(),
      up: new Vector3(),
      age: LIFE,
    })),
  );
  const next = useRef(0);
  const owed = useRef(0);
  const center = useMemo(() => new Vector3(...planet.position), [planet]);
  // The paved ground: roads and the town square.
  const paving = useMemo(() => {
    const roads = pathsFor(planet).filter((p) => p.paved);
    const town = TOWNS[planet.id];
    return { roads, town };
  }, [planet]);

  /** Is the ground under `dir` (from the planet's middle) paved? */
  const paved = (dir: Vector3) => {
    const { roads, town } = paving;
    if (town) {
      const square = new Vector3(...town.plaza).normalize();
      if (square.angleTo(dir) * planet.radius < town.size) return true;
    }
    return roads.some((road) => {
      const near = Math.cos(road.width / 2 / planet.radius);
      return road.points.some((p) => p.dot(dir) > near);
    });
  };

  // Give every bit a colour before the first frame, so the mesh is
  // built with room for colours.
  useLayoutEffect(() => {
    const instanced = mesh.current;
    if (!instanced) return;
    for (let k = 0; k < COUNT; k++) instanced.setColorAt(k, DIRT[0]);
    place.scale.setScalar(0);
    place.updateMatrix();
    for (let k = 0; k < COUNT; k++) instanced.setMatrixAt(k, place.matrix);
  }, []);

  useFrame((_, delta) => {
    const instanced = mesh.current;
    if (!instanced) return;
    const dt = Math.min(delta, 0.05);

    const speed = Math.abs(player.speed);
    const running = player.onGround && !player.route && speed > FAST;
    if (running) owed.current += RATE * Math.min((speed - FAST) / 2, 1) * dt;
    const kicked = Math.floor(owed.current);
    owed.current -= kicked;
    const burst = takeBurst();
    const made = kicked + burst;
    const bursting = burst > 0;
    if (made > 0) {
      const dir = player.position.clone().sub(center).normalize();
      const stone = paved(dir);
      back.copy(player.facing).multiplyScalar(-Math.sign(player.speed) || -1);
      side.crossVectors(player.up, back);
      for (let k = 0; k < made; k++) {
        const slot = next.current;
        next.current = (slot + 1) % COUNT;
        const b = bits.current[slot];
        const r = Math.random;
        b.age = 0;
        b.up.copy(player.up);
        b.position
          .copy(player.position)
          .addScaledVector(side, (r() - 0.5) * 0.35)
          .addScaledVector(player.up, 0.05);
        if (bursting) {
          // Out every way along the ground, and up.
          const a = r() * Math.PI * 2;
          b.velocity
            .copy(back)
            .multiplyScalar(Math.cos(a) * KICK)
            .addScaledVector(side, Math.sin(a) * KICK)
            .addScaledVector(player.up, KICK * (0.5 + r() * 0.6));
        } else {
          // Back from your heels, and up.
          b.velocity
            .copy(back)
            .multiplyScalar(KICK * (0.5 + r() * 0.7))
            .addScaledVector(side, (r() - 0.5) * 1.6)
            .addScaledVector(player.up, KICK * (0.6 + r() * 0.6));
        }
        const colour = stone
          ? DUST[k % DUST.length]
          : r() < 0.25
            ? GRASS
            : DIRT[k % DIRT.length];
        instanced.setColorAt(slot, colour);
      }
      if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
    }

    for (let k = 0; k < COUNT; k++) {
      const b = bits.current[k];
      b.age += dt;
      const left = 1 - b.age / LIFE;
      if (left <= 0) {
        place.scale.setScalar(0);
      } else {
        b.velocity.addScaledVector(b.up, -PULL * dt);
        b.position.addScaledVector(b.velocity, dt);
        place.position.copy(b.position);
        place.rotation.set(b.age * 9 + k, k, b.age * 5);
        place.scale.setScalar(SIZE * left);
      }
      place.updateMatrix();
      instanced.setMatrixAt(k, place.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} frustumCulled={false}>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial flatShading roughness={1} />
    </instancedMesh>
  );
}
