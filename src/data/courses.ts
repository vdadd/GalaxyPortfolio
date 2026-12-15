import { Quaternion, Vector3 } from "three";
import { landingsOn, standFacingView } from "../utils/placement";
import { aroundPond, groundRadius, pondsFor, seedFrom } from "../utils/terrain";
import { LANDMARKS, footprintOf, landmarkSpot } from "./landmarks";
import { NPCS, spotOf } from "./npcs";
import { pathsFor } from "./paths";
import { PLANETS, starsOn, type Planet } from "./planets";
import type { Shape } from "./solids";
import { TOWNS } from "./town";

/**
 * Little climbing challenges out in the open, one of each kind on
 * every planet, each with a star shard at the top for whoever gets
 * there. They're how you put the moves to use:
 *
 *  - spire: two tall stone pillars side by side, too high to jump.
 *    Jump between them and kick off one wall to the other, back and
 *    forth, up to the top (wall jumps).
 *  - mesa: a round stone table too tall for an ordinary jump, with
 *    open ground all round it to get a run up. Jump, jump, jump in
 *    a row as you land, and the third clears its rim (a triple jump).
 *  - steps: a ring of pillars, each a little taller than the last.
 *    Hop from one to the next, round and up.
 */
export type CourseKind = "spire" | "mesa" | "steps";
export const COURSE_KINDS: CourseKind[] = ["spire", "mesa", "steps"];

export type Course = {
  id: string; // unique across the galaxy, e.g. "welcome-spire"
  kind: CourseKind;
  planet: string;
  direction: Vector3; // its middle, from the planet's center (1 long)
  position: Vector3; // its ground point, from the planet's center
  quaternion: Quaternion; // its own space, turned onto the planet
  shapes: Shape[]; // its solid parts, in its own space
  shard: Vector3; // where its star shard floats, in its own space
};

// How much open ground each needs around its middle (it reaches
// about half this; the rest is room to run up and land).
const ROOM = 5.5;
// How uneven the ground under it may be, in units.
const LEVEL = 1.1;
// And how far from the nearest path: close enough to spot from it,
// but off it.
const PATH_GAP = 3.4;

// The spire's pillars: each this wide (half-widths) and tall, with
// a gap of SPIRE_GAP between their inner faces.
const SPIRE_HALF: [number, number] = [0.55, 0.9];
const SPIRE_TOP = 6.2;
const SPIRE_GAP = 1.6;
const SPIRE_X = SPIRE_GAP / 2 + SPIRE_HALF[0];
// The mesa: too tall for a jump or a second jump, low enough for a
// third.
const MESA = { radius: 1.5, top: 3.4 };
// The steps: STEP_COUNT pillars round a ring, the first STEP_FIRST
// tall, each STEP_RISE taller than the last.
const STEP_COUNT = 5;
const STEP_FIRST = 1;
const STEP_RISE = 0.9;
const STEP_RING = 2.3;
const STEP_RADIUS = 0.55;
// A shard floats this far above the top it sits on.
const SHARD_LIFT = 0.9;

/** Each kind's solid parts, and where its shard floats. */
function partsOf(kind: CourseKind): { shapes: Shape[]; shard: Vector3 } {
  switch (kind) {
    case "spire":
      return {
        shapes: [-1, 1].map((side) => ({
          at: [side * SPIRE_X, 0] as [number, number],
          half: SPIRE_HALF,
          top: SPIRE_TOP,
        })),
        shard: new Vector3(SPIRE_X, SPIRE_TOP + SHARD_LIFT, 0),
      };
    case "mesa":
      return {
        shapes: [{ at: [0, 0], ...MESA }],
        shard: new Vector3(0, MESA.top + SHARD_LIFT, 0),
      };
    case "steps": {
      const shapes: Shape[] = [];
      let last = new Vector3();
      for (let i = 0; i < STEP_COUNT; i++) {
        const angle = (i / STEP_COUNT) * Math.PI * 1.7;
        const x = Math.cos(angle) * STEP_RING;
        const z = Math.sin(angle) * STEP_RING;
        const top = STEP_FIRST + i * STEP_RISE;
        shapes.push({ at: [x, z], radius: STEP_RADIUS, top });
        last = new Vector3(x, top + SHARD_LIFT, z);
      }
      return { shapes, shard: last };
    }
  }
}

/** Directions spread evenly over a sphere (a Fibonacci spiral). */
function spread(count: number) {
  const out: Vector3[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count;
    const r = Math.sqrt(1 - y * y);
    out.push(new Vector3(Math.cos(golden * i) * r, y, Math.sin(golden * i) * r));
  }
  return out;
}

/** Distance along the ground between two directions, in units. */
const apart = (a: Vector3, b: Vector3, radius: number) => a.angleTo(b) * radius;

const cache = new Map<string, Course[]>();

/**
 * A planet's courses: found the first time anyone asks, then kept,
 * so the drawing, the bumping and the decor all agree. Each goes on
 * open, fairly level ground, clear of buildings, people, stars,
 * ponds, the town and the paths, but near a path so you can find it.
 */
export function coursesFor(planet: Planet): Course[] {
  const known = cache.get(planet.id);
  if (known) return known;
  const seed = seedFrom(planet.id);
  const r = planet.radius;
  const keep: { at: Vector3; room: number }[] = [];
  for (const landmark of LANDMARKS[planet.id] ?? []) {
    const spot = landmarkSpot(planet, landmark);
    keep.push({ at: spot.position.clone().normalize(), room: footprintOf(landmark) + ROOM });
  }
  for (const star of starsOn(planet.id)) {
    keep.push({ at: new Vector3(...star.direction).normalize(), room: ROOM + 2 });
  }
  for (const npc of NPCS) {
    if (npc.planet !== planet.id || "wander" in npc) continue;
    keep.push({ at: spotOf(npc).position.clone().normalize(), room: ROOM });
  }
  for (const { at, behind } of landingsOn(planet, 3.5)) {
    keep.push({ at: new Vector3(...at).normalize(), room: ROOM + 2 });
    keep.push({ at: new Vector3(...behind).normalize(), room: ROOM + 1 });
  }
  const town = TOWNS[planet.id];
  if (town) keep.push({ at: new Vector3(...town.plaza).normalize(), room: town.size + ROOM });
  const paths = pathsFor(planet);
  const ponds = pondsFor(r, seed);

  // Every open spot that passes, with how far it is from a path.
  const options: { at: Vector3; toPath: number }[] = [];
  for (const at of spread(900)) {
    if (keep.some((k) => apart(k.at, at, r) < k.room)) continue;
    let toPath = Infinity;
    for (const path of paths) {
      for (const p of path.points) {
        const d = apart(p, at, r) - path.width / 2;
        if (d < toPath) toPath = d;
      }
    }
    if (toPath < PATH_GAP + ROOM / 2) continue;
    const wet = ponds.some((pond) => {
      const { out, shore } = aroundPond(pond, at, r);
      return out < shore + ROOM;
    });
    if (wet) continue;
    // Fairly level: the ground round it doesn't rise or fall much.
    const tilt = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), at);
    let low = Infinity;
    let high = -Infinity;
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      for (const out of [0, 2, 4]) {
        const p = new Vector3(Math.cos(angle) * out, 0, Math.sin(angle) * out)
          .applyQuaternion(tilt)
          .addScaledVector(at, r);
        const g = groundRadius(p.normalize().toArray(), r, seed);
        low = Math.min(low, g);
        high = Math.max(high, g);
      }
    }
    if (high - low > LEVEL) continue;
    options.push({ at, toPath });
  }
  // Nearest a path first, and no two courses close together.
  options.sort((a, b) => a.toPath - b.toPath);
  const chosen: Vector3[] = [];
  for (const option of options) {
    if (chosen.length === COURSE_KINDS.length) break;
    if (chosen.some((c) => apart(c, option.at, r) < ROOM * 2 + 2)) continue;
    chosen.push(option.at);
  }

  const courses = chosen.map((direction, i) => {
    const kind = COURSE_KINDS[i];
    const { position, quaternion } = standFacingView(planet, direction.toArray(), 3);
    return {
      id: `${planet.id}-${kind}`,
      kind,
      planet: planet.id,
      direction,
      position,
      quaternion,
      ...partsOf(kind),
    };
  });
  cache.set(planet.id, courses);
  return courses;
}

/** Every course in the galaxy. */
export function allCourses() {
  return PLANETS.flatMap((planet) => coursesFor(planet));
}

/** How far a course reaches from its middle, for keeping trees back. */
export const COURSE_ROOM = ROOM;
