import { Quaternion, Vector3 } from "three";

const Y_AXIS = new Vector3(0, 1, 0);

/**
 * Where to put something on a planet's surface, and how to tilt it so it stands
 * upright there. `direction` points from the planet's center toward the spot;
 * `lift` raises it off the ground. Spread the result onto a <group>:
 *   <group {...placeOnSurface([1, 1, 0], 4)}> ... </group>
 */
export function placeOnSurface(direction: [number, number, number], radius: number, lift = 0) {
  // "Up" on a sphere is straight out from the center, so it changes everywhere you stand.
  const up = new Vector3(...direction).normalize();
  return {
    position: up.clone().multiplyScalar(radius + lift),
    // The rotation that turns the object's own +Y (its head) to point along `up`.
    quaternion: new Quaternion().setFromUnitVectors(Y_AXIS, up),
  };
}
