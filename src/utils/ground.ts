import { Mesh, Raycaster, Vector3 } from "three";
import type { Planet } from "../data/planets";
import { makeTerrainGeometry, seedFrom } from "./terrain";

/**
 * Measures a planet's ground exactly where it's drawn.
 *
 * groundRadius() reads the smooth hill formula, but the planet is
 * drawn with flat triangles about 1.4 units wide, which sit up to
 * 0.2 units above or below that formula. Feet should touch the
 * triangles you can see, so this keeps an invisible copy of them
 * and shoots a ray straight down at them.
 *
 * The copy is never drawn, so it uses no graphics memory.
 */
export function groundProbe(planet: Planet) {
  const seed = seedFrom(planet.id);
  const mesh = new Mesh(makeTerrainGeometry(planet.radius, seed));
  const ray = new Raycaster();
  // Start the ray well above the tallest hill.
  const high = planet.radius + 10;
  const start = new Vector3();
  const down = new Vector3();

  /** From the planet's center out to the ground along `up`. */
  return function groundAt(up: Vector3) {
    start.copy(up).multiplyScalar(high);
    down.copy(up).negate();
    ray.set(start, down);
    const hit = ray.intersectObject(mesh)[0];
    // The ray runs toward the center, so the ground is `high`
    // minus however far the ray went before it hit.
    return hit ? high - hit.distance : planet.radius;
  };
}
