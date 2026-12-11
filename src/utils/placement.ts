import { Quaternion, Vector3 } from "three";
import { LAUNCH_STAR_DIRECTION, type Planet } from "../data/planets";
import { viewPoint } from "./flight";
import { groundRadius, seedFrom } from "./terrain";

type Vec3 = [number, number, number];

const Y_AXIS = new Vector3(0, 1, 0);

export type Placement = { position: Vector3; quaternion: Quaternion };

/**
 * The direction from the center of `planet` to its ground `along`
 * units from its Launch Star, toward the side the camera sees.
 */
export function fromStar(planet: Planet, along: number): Vec3 {
  const star = new Vector3(...LAUNCH_STAR_DIRECTION).normalize();
  const center = new Vector3(...planet.position);
  const view = viewPoint(planet).sub(center).normalize();
  // Swing the direction of the star toward the camera. On a
  // sphere, walking a distance d turns you by d / radius radians.
  const axis = new Vector3().crossVectors(star, view).normalize();
  const angle = along / planet.radius;
  const swing = new Quaternion().setFromAxisAngle(axis, angle);
  const [x, y, z] = star.applyQuaternion(swing).toArray();
  return [x, y, z];
}

/**
 * Stand a landmark on a planet with its front (+z) turned toward the
 * spot where the camera parks, or toward `toward` if given (a
 * direction from the center). Returns a position and rotation in
 * the planet's own space, ready to hand to a <group>.
 *
 * Hills make the ground uneven, so this checks the ground in rings
 * out to `footprint` units and stands the landmark on the highest
 * point: no corner ends up buried. Each landmark has a stone base
 * reaching down past the lowest point, so none look like they float.
 */
export function standFacingView(
  planet: Planet,
  direction: Vec3,
  footprint: number,
  toward?: Vec3,
): Placement {
  const seed = seedFrom(planet.id);
  const up = new Vector3(...direction).normalize();
  // Stand upright: turn the landmark's +y to point along `up`.
  const tilt = new Quaternion().setFromUnitVectors(Y_AXIS, up);
  // Two directions along the ground here, square to each other.
  const east = new Vector3(1, 0, 0).applyQuaternion(tilt);
  const north = new Vector3(0, 0, 1).applyQuaternion(tilt);

  let ground = groundRadius(direction, planet.radius, seed);
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    for (const out of [footprint / 2, footprint]) {
      const spot = up
        .clone()
        .multiplyScalar(planet.radius)
        .addScaledVector(east, Math.cos(angle) * out)
        .addScaledVector(north, Math.sin(angle) * out);
      const here = groundRadius(spot.toArray(), planet.radius, seed);
      ground = Math.max(ground, here);
    }
  }
  const position = up.clone().multiplyScalar(ground);

  // Which way is the camera (or `toward`), along the ground? (Leave
  // out the part that points up or down.)
  const center = new Vector3(...planet.position);
  const target = toward
    ? new Vector3(...toward).normalize().multiplyScalar(planet.radius)
    : viewPoint(planet).sub(center);
  const ahead = target.sub(position);
  ahead.addScaledVector(up, -ahead.dot(up));
  // Turn around `up` until the front faces that way.
  const yaw = Math.atan2(ahead.dot(east), ahead.dot(north));
  const turn = new Quaternion().setFromAxisAngle(Y_AXIS, yaw);
  return { position, quaternion: tilt.multiply(turn) };
}
