import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Object3D, Vector3, type InstancedMesh } from "three";
import { player } from "../store";

const PUFFS = 12; // in the ring
const LIFE = 0.7; // seconds a puff lasts
const OUT = 2.6; // how fast they burst outward, units a second
const RISE = 0.5; // and up
const SIZE = 0.32; // how big one gets at most

type Puff = { from: Vector3; out: Vector3; up: Vector3; spin: number };

const place = new Object3D();
const across = new Vector3();
const ahead = new Vector3();

/**
 * When you land with a thud, a ring of dust puffs bursts out from
 * your feet along the ground, swells, and shrinks away.
 */
export function LandingDust() {
  const mesh = useRef<InstancedMesh>(null);
  const puffs = useRef<Puff[]>([]);
  const seen = useRef(-Infinity); // the thud they're for

  useFrame(() => {
    const instanced = mesh.current;
    if (!instanced) return;
    // A new thud: start a new ring round your feet.
    if (player.thudAt !== seen.current) {
      seen.current = player.thudAt;
      const up = player.up.clone();
      // Two directions along the ground.
      across.set(1, 0, 0);
      if (Math.abs(across.dot(up)) > 0.9) across.set(0, 0, 1);
      across.addScaledVector(up, -across.dot(up)).normalize();
      ahead.crossVectors(up, across);
      puffs.current = Array.from({ length: PUFFS }, (_, k) => {
        const a = (k / PUFFS) * Math.PI * 2 + (k % 2) * 0.2;
        const out = across
          .clone()
          .multiplyScalar(Math.cos(a))
          .addScaledVector(ahead, Math.sin(a));
        return {
          from: player.position.clone().addScaledVector(up, 0.12),
          out,
          up,
          spin: k * 1.7,
        };
      });
    }

    const age = performance.now() / 1000 - player.thudAt;
    const alive = age < LIFE;
    instanced.visible = alive;
    if (!alive) return;
    const x = age / LIFE;
    // Burst out fast, then slow down; swell, then shrink away.
    const far = OUT * LIFE * (1 - (1 - x) ** 3) * 0.6;
    const size = SIZE * Math.sin(Math.PI * Math.min(x * 1.4, 1)) * (1 - x * 0.3);
    puffs.current.forEach((p, k) => {
      place.position
        .copy(p.from)
        .addScaledVector(p.out, far)
        .addScaledVector(p.up, RISE * x);
      place.rotation.set(p.spin + x * 3, p.spin, 0);
      place.scale.setScalar(Math.max(size, 0.0001));
      place.updateMatrix();
      instanced.setMatrixAt(k, place.matrix);
    });
    instanced.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, PUFFS]}
      visible={false}
      frustumCulled={false}
    >
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#efe6d4" flatShading roughness={1} />
    </instancedMesh>
  );
}
