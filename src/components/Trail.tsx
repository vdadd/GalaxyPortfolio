import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Object3D, Vector3, type InstancedMesh } from "three";
import { player } from "../store";

const COUNT = 90; // sparkles in the pool, reused round and round
const RATE = 75; // sparkles made each second while you fly
const LIFE = 0.8; // seconds each one lasts
const SIZE = 0.16; // how big a new one is
const DRIFT = 0.9; // fastest they drift apart, in units a second
// Farther than this from one frame to the next, you didn't travel
// there: you were put there.
const JUMP = 5;

type Sparkle = { position: Vector3; drift: Vector3; age: number };

// Reused every frame, to build each sparkle's place and size.
const place = new Object3D();

/** COUNT sparkles, all used up: nothing shows until you fly. */
function makeSparkles(): Sparkle[] {
  return Array.from({ length: COUNT }, () => ({
    position: new Vector3(),
    drift: new Vector3(),
    age: LIFE,
  }));
}

/**
 * A trail of sparkles that streams out behind you while you fly
 * between planets. They drift apart, spin, and shrink away.
 *
 * All of them are one InstancedMesh: the same little shape drawn
 * COUNT times in one go, each copy with its own place and size,
 * which is far cheaper than COUNT separate meshes.
 */
export function Trail() {
  const mesh = useRef<InstancedMesh>(null);
  const sparkles = useRef(makeSparkles());
  const next = useRef(0); // which sparkle to reuse next
  const owed = useRef(0); // sparkles due but not made yet
  const last = useRef(new Vector3()); // where you were last frame

  useFrame((_, delta) => {
    const instanced = mesh.current;
    if (!instanced) return;
    const dt = Math.min(delta, 0.05);

    // While you fly, make RATE a second. Spread each frame's new
    // ones along the way you came, so they don't bunch up.
    if (player.route) owed.current += RATE * dt;
    // A jump (the very start, or a new trip) isn't a way you came.
    if (last.current.distanceTo(player.position) > JUMP) {
      last.current.copy(player.position);
    }
    const made = Math.floor(owed.current);
    owed.current -= made;
    for (let k = 0; k < made; k++) {
      const s = sparkles.current[next.current];
      next.current = (next.current + 1) % COUNT;
      s.position.lerpVectors(last.current, player.position, k / made);
      s.drift.randomDirection().multiplyScalar(DRIFT * Math.random());
      s.age = 0;
    }
    last.current.copy(player.position);

    sparkles.current.forEach((s, i) => {
      s.age += dt;
      s.position.addScaledVector(s.drift, dt);
      const left = Math.max(1 - s.age / LIFE, 0); // 1 new, 0 gone
      place.position.copy(s.position);
      place.rotation.set(s.age * 5, s.age * 4, 0);
      place.scale.setScalar(SIZE * left);
      place.updateMatrix();
      instanced.setMatrixAt(i, place.matrix);
    });
    instanced.instanceMatrix.needsUpdate = true;
  });

  // frustumCulled off: three.js would judge whether to draw it all
  // from the shape's own size at the origin, not where the copies
  // are, and might skip it while it's on screen.
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, COUNT]}
      frustumCulled={false}
    >
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#fffbe8" />
    </instancedMesh>
  );
}
