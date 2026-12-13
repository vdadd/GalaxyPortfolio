import { CatmullRomCurve3, Vector3 } from "three";
import { PLANETS, type Planet } from "../data/planets";

const UP = new Vector3(0, 1, 0);
// View planets from the front, a little above.
const VIEW_DIR = new Vector3(0, 0.35, 1).normalize();

// Trees and hills reach about 9 units above a planet's base radius
// (a canopy tree on a hill). The flying camera stays at least this
// far above it:
const CAMERA_CLEARANCE = 11;
// And so does every puff of a cloud bank:
const BANK_CLEARANCE = 9.5;
// How far a cloud bank's puffs can spread from its center:
export const BANK_REACH = 9;
// How high a flight arcs above the straight line, as a share of
// the distance flown: a gentle hop, not a detour.
const ARC = 0.12;

const centerOf = (p: Planet) => new Vector3(...p.position);

/** Where the camera parks to look at a planet. */
export function viewPoint(p: Planet) {
  return centerOf(p).addScaledVector(VIEW_DIR, p.radius * 3.2);
}

/** Is `point` at least `clearance` above every planet's ground? */
function isClear(point: Vector3, clearance: number) {
  return PLANETS.every(
    (p) => point.distanceTo(centerOf(p)) >= p.radius + clearance,
  );
}

/** Distance from `point` to the closest spot on the line a -> b. */
function distanceToSegment(point: Vector3, a: Vector3, b: Vector3) {
  const ab = b.clone().sub(a);
  // How far along a -> b the closest spot is (0 = at a, 1 = at b).
  const along = point.clone().sub(a).dot(ab) / ab.lengthSq();
  const t = Math.min(Math.max(along, 0), 1);
  return a.clone().addScaledVector(ab, t).distanceTo(point);
}

/** Would a cloud bank here hide a planet from a parked camera? */
function blocksAView(point: Vector3) {
  return PLANETS.some((viewed) =>
    PLANETS.some(
      (p) =>
        distanceToSegment(point, viewPoint(viewed), centerOf(p)) <
        BANK_REACH,
    ),
  );
}

/**
 * If `point` is inside a planet's safety bubble, slide it sideways
 * (square to the direction of travel) onto the bubble's edge, so the
 * route curves around the planet instead of through it.
 */
export function pushClear(point: Vector3, heading: Vector3) {
  for (const p of PLANETS) {
    const center = centerOf(p);
    const safe = p.radius + CAMERA_CLEARANCE;
    const offset = point.clone().sub(center);
    if (offset.length() >= safe) continue;
    // How far past the planet's center the point is, along the route.
    const ahead = offset.dot(heading);
    // Take that part away, and what's left is the sideways part.
    const side = offset.addScaledVector(heading, -ahead);
    // Heading straight at the center? Then go over the top.
    if (side.lengthSq() < 1e-6) side.copy(UP);
    side.setLength(Math.sqrt(safe * safe - ahead * ahead));
    point.copy(center).addScaledVector(heading, ahead).add(side);
  }
}

/**
 * The camera's route from `start` to the view of planet `to`: a
 * gentle arc, drawn as a Catmull-Rom spline through the start, a
 * point a little above halfway, and the end. Then points every 3
 * units along it are slid around any planet in the way, and a new
 * spline joins them up.
 */
export function flightPath(start: Vector3, to: Planet) {
  const end = viewPoint(to);
  const lift = start.distanceTo(end) * ARC;
  const middle = start.clone().lerp(end, 0.5).addScaledVector(UP, lift);
  const stops = [start, middle, end];
  let path = new CatmullRomCurve3(stops, false, "centripetal");

  // Twice: the new spline rounds off the corners of the slid points,
  // and once in a while that rounding cuts back into a planet's
  // bubble. A second pass fixes it.
  for (let pass = 0; pass < 2; pass++) {
    const count = Math.max(2, Math.ceil(path.getLength() / 3));
    const points: Vector3[] = [];
    for (let i = 0; i <= count; i++) {
      const point = path.getPointAt(i / count);
      // Leave the start alone: the camera is there right now.
      if (i > 0) pushClear(point, path.getTangentAt(i / count));
      points.push(point);
    }
    path = new CatmullRomCurve3(points, false, "centripetal");
  }
  return path;
}

export type CloudBank = {
  center: Vector3;
  heading: Vector3; // direction of the route through it
};

/**
 * A cloud bank on the route between planets a and b, so flying from
 * one planet's view to the other's passes through it with no detour.
 * Halfway if there's room there; if a planet sits too close, or the
 * bank would hide a planet from a parked camera, try spots a bit
 * nearer either end. No room anywhere: no bank on this route.
 */
function bankOnRoute(a: Planet, b: Planet): CloudBank[] {
  const route = flightPath(viewPoint(a), b);
  for (const t of [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65]) {
    const center = route.getPointAt(t);
    const roomy = isClear(center, BANK_CLEARANCE + BANK_REACH);
    if (roomy && !blocksAView(center)) {
      return [{ center, heading: route.getTangentAt(t) }];
    }
  }
  return [];
}

/** Cloud banks on the routes between pairs of planets. */
export const BANKS: CloudBank[] = PLANETS.flatMap((a, i) =>
  PLANETS.slice(i + 1).flatMap((b) => bankOnRoute(a, b)),
);
