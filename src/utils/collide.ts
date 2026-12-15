import { Quaternion, Vector3 } from "three";
import { coursesFor } from "../data/courses";
import { decorFor } from "../data/decor";
import { lampsFor } from "../data/lamps";
import { LANDMARKS, landmarkSpot } from "../data/landmarks";
import { NPCS, spotOf } from "../data/npcs";
import { starsOn, type Planet } from "../data/planets";
import {
  DECOR_SOLIDS,
  LAMP,
  LAUNCH_PAD,
  NPC_BODY,
  shapesOf,
  type Shape,
} from "../data/solids";
import { standFacingView } from "./placement";
import { placeOnSurface } from "./surface";

// Anything whose top is at most this far above your feet is a
// step: you walk up onto it instead of bumping into it.
const STEP = 0.4;

/** One solid shape, standing somewhere on its planet. */
type Solid = {
  shape: Shape;
  position: Vector3; // its ground point, from the planet's center
  up: Vector3; // its +y, from the planet's center
  quaternion: Quaternion; // turns its directions into the planet's
  inverse: Quaternion; // and back
  reach: number; // how far any of it gets from `position`
};

const cache = new Map<string, Solid[]>();

/** Everything solid on a planet: plants, rocks and landmarks. */
export function solidsFor(planet: Planet) {
  const known = cache.get(planet.id);
  if (known) return known;
  const solids: Solid[] = [];
  const add = (
    shape: Shape,
    position: Vector3,
    quaternion: Quaternion,
  ) => {
    const size =
      "radius" in shape ? shape.radius : Math.hypot(...shape.half);
    solids.push({
      shape,
      position,
      up: new Vector3(0, 1, 0).applyQuaternion(quaternion),
      quaternion,
      inverse: quaternion.clone().invert(),
      // Out along the ground, and up to its top.
      reach: Math.hypot(Math.hypot(...shape.at) + size, shape.top),
    });
  };

  for (const item of decorFor(planet)) {
    const solid = DECOR_SOLIDS[item.kind];
    if (!solid) continue; // flowers and grass
    const { position, quaternion } = placeOnSurface(
      item.direction,
      item.ground,
    );
    const radius = solid.radius * item.scale;
    const top = solid.top * item.scale;
    add({ at: [0, 0], radius, top }, position, quaternion);
  }
  for (const landmark of LANDMARKS[planet.id] ?? []) {
    const spot = landmarkSpot(planet, landmark);
    for (const shape of shapesOf(landmark)) {
      add(shape, spot.position, spot.quaternion);
    }
  }
  // The climbing courses' pillars and tables.
  for (const course of coursesFor(planet)) {
    for (const shape of course.shapes) add(shape, course.position, course.quaternion);
  }
  // Each Launch Star stands on a stone pad.
  for (const star of starsOn(planet.id)) {
    const pad = standFacingView(
      planet,
      star.direction,
      LAUNCH_PAD.radius,
    );
    add({ at: [0, 0], ...LAUNCH_PAD }, pad.position, pad.quaternion);
  }
  // Street lamps in town.
  for (const lamp of lampsFor(planet)) {
    const spot = standFacingView(planet, lamp, LAMP.radius);
    add({ at: [0, 0], ...LAMP }, spot.position, spot.quaternion);
  }
  // And people stand in the way, too. (People out walking move,
  // so the player keeps clear of them another way.)
  for (const npc of NPCS) {
    if (npc.planet !== planet.id || "wander" in npc) continue;
    const spot = spotOf(npc);
    add({ at: [0, 0], ...NPC_BODY }, spot.position, spot.quaternion);
  }
  cache.set(planet.id, solids);
  return solids;
}

// Reused by every check, so nothing makes garbage.
const local = new Vector3();
const upLine = new Vector3();
const middle = new Vector3();
const start = new Vector3();
const end = new Vector3();
const push = new Vector3();

/**
 * Where a point is, along the ground, measured in a shape's own
 * box space: `u` across it and `v` along it, from its middle. For
 * a round shape it's just the offset from the middle.
 */
function toShape(shape: Shape, x: number, z: number) {
  const dx = x - shape.at[0];
  const dz = z - shape.at[1];
  if ("radius" in shape || !shape.turn) return { u: dx, v: dz };
  const cos = Math.cos(shape.turn);
  const sin = Math.sin(shape.turn);
  return { u: dx * cos - dz * sin, v: dx * sin + dz * cos };
}

/** The other way: a (u, v) in the shape's space, back to (x, z). */
function fromShape(shape: Shape, u: number, v: number) {
  if ("radius" in shape || !shape.turn) return { x: u, z: v };
  const cos = Math.cos(shape.turn);
  const sin = Math.sin(shape.turn);
  return { x: u * cos + v * sin, z: -u * sin + v * cos };
}

/** Is (x, z) on the ground at most `margin` outside the shape? */
function near(shape: Shape, x: number, z: number, margin: number) {
  const { u, v } = toShape(shape, x, z);
  if ("radius" in shape) {
    return Math.hypot(u, v) <= shape.radius + margin;
  }
  const eu = Math.max(Math.abs(u) - shape.half[0], 0);
  const ev = Math.max(Math.abs(v) - shape.half[1], 0);
  return Math.hypot(eu, ev) <= margin;
}

/**
 * How far to move the point (x, z) so it ends up `gap` away from
 * the shape's edge, or null if it's already that far.
 */
function escape(shape: Shape, x: number, z: number, gap: number) {
  const { u, v } = toShape(shape, x, z);
  let du = 0;
  let dv = 0;
  if ("radius" in shape) {
    const d = Math.hypot(u, v);
    if (d >= shape.radius + gap) return null;
    // Dead center: any way out will do.
    if (d < 1e-6) return fromShape(shape, shape.radius + gap, 0);
    const out = (shape.radius + gap - d) / d;
    du = u * out;
    dv = v * out;
  } else {
    const [hu, hv] = shape.half;
    // The nearest point of the box, and how far that is.
    const eu = u - Math.max(-hu, Math.min(hu, u));
    const ev = v - Math.max(-hv, Math.min(hv, v));
    const d = Math.hypot(eu, ev);
    if (d >= gap) return null;
    if (d > 1e-6) {
      du = (eu / d) * (gap - d);
      dv = (ev / d) * (gap - d);
    } else if (hu - Math.abs(u) < hv - Math.abs(v)) {
      // Inside: out through the nearest side.
      du = Math.sign(u || 1) * (hu - Math.abs(u) + gap);
    } else {
      dv = Math.sign(v || 1) * (hv - Math.abs(v) + gap);
    }
  }
  return fromShape(shape, du, dv);
}

/** Is `solid` too far from `point` to matter? A quick first test. */
function farFrom(solid: Solid, point: Vector3, margin: number) {
  const r = solid.reach + margin;
  return point.distanceToSquared(solid.position) > r * r;
}

/**
 * Which way, and how far, `solid` pushes a body `radius` wide
 * standing at `position`, or null if it doesn't touch it. Things
 * low enough to step onto, or that the feet are already above,
 * don't push: floorUnder is for those.
 */
function shove(solid: Solid, position: Vector3, radius: number) {
  if (farFrom(solid, position, radius)) return null;
  local.subVectors(position, solid.position);
  local.applyQuaternion(solid.inverse);
  if (local.y >= solid.shape.top - STEP) return null;
  const move = escape(solid.shape, local.x, local.z, radius);
  if (!move) return null;
  // Back from the shape's space to the planet's.
  return push.set(move.x, 0, move.z).applyQuaternion(solid.quaternion);
}

/**
 * Slide a body `radius` wide out of anything solid it has walked
 * into. `position` is its feet, from the planet's center; it's
 * changed in place. Returns false if it's squeezed between two
 * things with no room for it, so it should go back where it was.
 */
export function pushOut(
  solids: Solid[],
  position: Vector3,
  radius: number,
) {
  // Twice, so a corner between two things settles properly.
  for (let pass = 0; pass < 2; pass++) {
    for (const solid of solids) {
      const move = shove(solid, position, radius);
      if (move) position.add(move);
    }
  }
  // Pushed out of one thing but still in another? No room here.
  return solids.every((solid) => {
    const move = shove(solid, position, radius);
    return !move || move.length() < 0.01;
  });
}

/**
 * The highest thing a body `radius` wide is over and can step up
 * onto, as a distance from the planet's center along its up, or 0
 * if there's nothing. Any part of the body over it counts, the
 * same as for bumping into it, so the two never disagree.
 */
export function floorUnder(
  solids: Solid[],
  position: Vector3,
  radius: number,
) {
  let floor = 0;
  const up = upLine.copy(position).normalize();
  for (const solid of solids) {
    if (farFrom(solid, position, radius)) continue;
    local.subVectors(position, solid.position);
    local.applyQuaternion(solid.inverse);
    const { top } = solid.shape;
    if (local.y < top - STEP) continue;
    if (!near(solid.shape, local.x, local.z, radius)) continue;
    // Where your up line crosses the height of its top.
    const lean = up.dot(solid.up);
    const height = (top + solid.position.dot(solid.up)) / lean;
    floor = Math.max(floor, height);
  }
  return floor;
}

/**
 * How far along the line from `from` to `to` (0 at `from`, 1 at
 * `to`) the first solid thing gets in the way, or 1 if nothing
 * does. Both points are from the planet's center.
 */
export function clearSight(
  solids: Solid[],
  from: Vector3,
  to: Vector3,
) {
  let first = 1;
  const half = from.distanceTo(to) / 2;
  middle.lerpVectors(from, to, 0.5);
  for (const solid of solids) {
    // Too far from the line's middle to touch it? Skip it.
    if (farFrom(solid, middle, half)) continue;
    start.subVectors(from, solid.position);
    end.subVectors(to, solid.position);
    start.applyQuaternion(solid.inverse);
    end.applyQuaternion(solid.inverse);
    const t = hitAlong(solid.shape, start, end);
    if (t !== null && t < first) first = t;
  }
  return first;
}

type Stretch = [number, number] | null;
const ALWAYS: Stretch = [-Infinity, Infinity];

/**
 * The stretch of a line that's between `low` and `high` along one
 * direction, as shares of the way along it (0 at its start, 1 at
 * its end). The line starts at `from` and moves `step` in all.
 */
function slab(from: number, step: number, low: number, high: number) {
  if (Math.abs(step) < 1e-9) {
    // Level with the slab: always between, or never.
    return from >= low && from <= high ? ALWAYS : null;
  }
  const t1 = (low - from) / step;
  const t2 = (high - from) / step;
  const stretch: Stretch = t1 < t2 ? [t1, t2] : [t2, t1];
  return stretch;
}

/** The stretch of a line inside a circle `r` around the middle. */
function circle(
  u: number,
  v: number,
  du: number,
  dv: number,
  r: number,
) {
  // Solve |(u, v) + t * (du, dv)| = r for t.
  const aa = du * du + dv * dv;
  const bb = 2 * (u * du + v * dv);
  const cc = u * u + v * v - r * r;
  if (aa < 1e-9) return cc <= 0 ? ALWAYS : null; // straight up
  const disc = bb * bb - 4 * aa * cc;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const stretch: Stretch = [
    (-bb - root) / (2 * aa),
    (-bb + root) / (2 * aa),
  ];
  return stretch;
}

/**
 * Where the line from `a` to `b` (both in the shape's space) first
 * enters the shape, as a share of the way (0 to 1), or null if it
 * misses. A line that starts inside doesn't count.
 */
function hitAlong(shape: Shape, a: Vector3, b: Vector3) {
  const p = toShape(shape, a.x, a.z);
  const q = toShape(shape, b.x, b.z);
  const du = q.u - p.u;
  const dv = q.v - p.v;
  // The shape is where its parts overlap: between the ground and
  // its top, and inside its circle, or inside both its box sides.
  const parts = [slab(a.y, b.y - a.y, 0, shape.top)];
  if ("radius" in shape) {
    parts.push(circle(p.u, p.v, du, dv, shape.radius));
  } else {
    parts.push(slab(p.u, du, -shape.half[0], shape.half[0]));
    parts.push(slab(p.v, dv, -shape.half[1], shape.half[1]));
  }
  // So the line is in the shape once it's in every part, and out
  // again as soon as it leaves any one of them.
  let enter = -Infinity;
  let leave = Infinity;
  for (const part of parts) {
    if (!part) return null;
    enter = Math.max(enter, part[0]);
    leave = Math.min(leave, part[1]);
  }
  if (enter > leave || enter <= 0 || enter > 1) return null;
  return enter;
}
