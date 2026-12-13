import { Quaternion, Vector3 } from "three";
import {
  LANDING_FROM_STAR,
  PLANETS,
  starsOn,
  type Planet,
} from "../data/planets";
import { LANDMARKS, footprintOf } from "../data/landmarks";
import { NPCS, spotOf } from "../data/npcs";
import { pathsFor } from "../data/paths";
import { NPC_BODY } from "../data/solids";
import { TOWNS, besideRoad, roadsOn } from "../data/town";
import { viewPoint } from "./flight";
import { groundRadius, seedFrom } from "./terrain";

type Vec3 = [number, number, number];

const Y_AXIS = new Vector3(0, 1, 0);

export type Placement = { position: Vector3; quaternion: Quaternion };

// In a town you land this far down the road from the star, so the
// star isn't in the way of the camera behind you.
const LANDING_IN_TOWN = 8;
// Off a town, you land at least this far past the edge of anything
// standing there.
const LANDING_ROOM = 2;
// How far round the planet (radians) to the spot you face then.
const LOOK_AHEAD = 0.5;

/**
 * The direction from the center of `planet` to its ground `along`
 * units from the Launch Star at `star`, toward `toward` (a
 * direction from the center), or toward the side the camera sees.
 */
export function fromStar(
  planet: Planet,
  star: Vec3,
  along: number,
  toward?: Vec3,
): Vec3 {
  const from = new Vector3(...star).normalize();
  const center = new Vector3(...planet.position);
  const to = toward
    ? new Vector3(...toward).normalize()
    : viewPoint(planet).sub(center).normalize();
  // Swing the direction of the star toward it. On a sphere,
  // walking a distance d turns you by d / radius radians.
  const axis = new Vector3().crossVectors(from, to).normalize();
  const angle = along / planet.radius;
  const swing = new Quaternion().setFromAxisAngle(axis, angle);
  const [x, y, z] = from.applyQuaternion(swing).toArray();
  return [x, y, z];
}

/**
 * Where you land on `planet` coming from planet `from` (null at the
 * very start), and the spot you face. Beside the star that goes
 * back where you came from, facing it, with the camera's side of
 * the planet behind you. In a town, down the road from it, facing
 * into town. And at the very start, where the town says.
 */
export function landingOn(planet: Planet, from: string | null) {
  const town = TOWNS[planet.id];
  if (!from && town?.arrive) return town.arrive;
  const stars = starsOn(planet.id);
  const matched = stars.find((s) => s.to === from);
  const star = matched ?? stars[0];
  // A town with no Launch Star from where you came: land down
  // whichever road heads out toward that planet, facing the square,
  // so you fly straight in over the road instead of looping round
  // the planet to come in behind a star on the far side.
  const source = PLANETS.find((p) => p.id === from);
  if (town && !matched && source) {
    const toward = new Vector3(...source.position)
      .sub(new Vector3(...planet.position))
      .normalize();
    let best: Vec3 | null = null;
    let bestScore = -Infinity;
    for (const road of roadsOn(planet)) {
      const along = Math.min(LANDING_IN_TOWN, road.length - 1);
      const { beside } = besideRoad(planet, road, along, 0);
      const score = beside.dot(toward);
      if (score > bestScore) {
        bestScore = score;
        best = beside.toArray() as Vec3;
      }
    }
    if (best) return { at: best, face: town.plaza };
  }
  if (town) {
    const at = fromStar(
      planet,
      star.direction,
      LANDING_IN_TOWN,
      town.plaza,
    );
    return { at, face: town.plaza };
  }
  // Elsewhere, land on a path on the side of the planet facing
  // where you came from, facing on the way you were flying, so you
  // fly straight in instead of round the planet to wherever the
  // star is. Not by the star's pad, and not up against anything or
  // anyone standing there.
  if (source) {
    const toward = new Vector3(...source.position)
      .sub(new Vector3(...planet.position))
      .normalize();
    const starAt = new Vector3(...star.direction).normalize();
    const things = [
      ...(LANDMARKS[planet.id] ?? []).map((landmark) => ({
        at: new Vector3(...landmark.direction).normalize(),
        room: footprintOf(landmark) + LANDING_ROOM,
      })),
      ...NPCS.filter(
        (npc) => npc.planet === planet.id && !("wander" in npc),
      ).map((npc) => ({
        at: spotOf(npc).position.clone().normalize(),
        room: NPC_BODY.radius + LANDING_ROOM,
      })),
    ];
    const apart = (a: Vector3, b: Vector3) => a.angleTo(b) * planet.radius;
    let best: Vector3 | null = null;
    for (const path of pathsFor(planet)) {
      for (const point of path.points) {
        if (best && point.dot(toward) <= best.dot(toward)) continue;
        if (apart(point, starAt) < LANDING_FROM_STAR) continue;
        if (things.some((t) => apart(point, t.at) < t.room)) continue;
        best = point;
      }
    }
    if (best) {
      // Ahead: further round the planet, away from where you came.
      const ahead = best
        .clone()
        .multiplyScalar(best.dot(toward))
        .sub(toward)
        .normalize();
      const face = best
        .clone()
        .multiplyScalar(Math.cos(LOOK_AHEAD))
        .addScaledVector(ahead, Math.sin(LOOK_AHEAD));
      return { at: best.toArray() as Vec3, face: face.toArray() as Vec3 };
    }
  }
  // Land on the side of the star facing where you came from, facing
  // the star, so you fly straight in to it.
  const side = source
    ? (new Vector3(...source.position)
        .sub(new Vector3(...planet.position))
        .normalize()
        .toArray() as Vec3)
    : undefined;
  const at = fromStar(planet, star.direction, LANDING_FROM_STAR, side);
  return { at, face: star.direction };
}

/**
 * Every spot you might land on `planet`, each with the ground
 * `past` units on behind it (away from the way you face), where
 * the camera starts out.
 */
export function landingsOn(planet: Planet, past: number) {
  const froms = [null, ...PLANETS.map((p) => p.id)];
  const seen = new Set<string>();
  return froms.flatMap((from) => {
    const { at, face } = landingOn(planet, from);
    const key = at.join();
    if (seen.has(key) || from === planet.id) return [];
    seen.add(key);
    const away = new Vector3(...at).angleTo(new Vector3(...face));
    const behind = fromStar(planet, face, away * planet.radius + past, at);
    return [{ at, behind }];
  });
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
