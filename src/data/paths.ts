import { Vector3 } from "three";
import { makeRandom } from "../utils/noise";
import { seedFrom } from "../utils/terrain";
import { LANDMARKS, doorOf, footprintOf, hasDoorway } from "./landmarks";
import { NPCS } from "./npcs";
import { starsOn, type Planet } from "./planets";
import { PONDS } from "./ponds";
import { LAUNCH_PAD } from "./solids";
import { ROAD_WIDTH, TOWNS, roadsOn } from "./town";

/**
 * A dirt path: the middle of it, as directions from the planet's
 * center about STEP units apart along the ground, and how wide it
 * is. A loop's last point joins back up with its first. A town's
 * roads, and the walks up to its doors, are `paved` with cobbles.
 */
export type Path = {
  points: Vector3[];
  width: number;
  loop: boolean;
  paved?: boolean;
};

const STEP = 0.4;
const TRAIL_WIDTH = 0.95;
const LOOP_WIDTH = 1.15;
// Trails wander from side to side by up to this share of their
// length, at most WANDER_MOST units. The loop wanders LOOP_WANDER.
const WANDER = 0.12;
const WANDER_MOST = 1.2;
const LOOP_WANDER = 1.4;
// Paths keep at least this far from anything they only pass by.
const GAP = 0.6;
// The trail to a doorway stops this far out from its step, then
// runs straight in, right under it.
const PORCH = 1.6;
const UNDER = 0.3;

/** Somewhere a path goes to, or must keep clear of. */
type Spot = { dir: Vector3; room: number };

const cache = new Map<string, Path[]>();

/**
 * A planet's paths: trails that branch out from the Launch Star
 * (or from a town's roads) to every landmark and person, and one
 * loop all the way round.
 * Worked out once, then kept. Paths run right up to the middle of
 * what they lead to, and buildings stand over their ends. But dens,
 * and huts with someone at the door, have doorways: their trails go
 * round to the front, up to the steps.
 */
export function pathsFor(planet: Planet) {
  const known = cache.get(planet.id);
  if (known) return known;
  const random = makeRandom(seedFrom(planet.id) + 77);
  const { radius } = planet;

  // Where trails go: the star first, then landmarks and people
  // out in the open. (A trail to a doorway reaches the people at
  // it.)
  const landmarks = LANDMARKS[planet.id] ?? [];
  const doorways = landmarks.filter(hasDoorway);
  const stars = starsOn(planet.id).map((star) =>
    spot(star.direction, LAUNCH_PAD.radius),
  );
  // The stops out front of doors: in a town, the walks to them are
  // cobbled.
  const doorSteps = new Set<Spot>();
  const stops: Spot[] = [
    ...stars,
    ...landmarks.map((landmark) => {
      if (!hasDoorway(landmark)) {
        return spot(landmark.direction, footprintOf(landmark) * 0.8);
      }
      const step = { dir: doorOf(planet, landmark, PORCH), room: 0.5 };
      doorSteps.add(step);
      return step;
    }),
    ...NPCS.flatMap((npc) =>
      npc.planet === planet.id &&
      "direction" in npc &&
      !npc.secret
        ? [spot(npc.direction, 0.6)]
        : [],
    ),
  ];
  // Paths never cross a pond: they bend round, just past its shore
  // (which reaches out to about 1.34 times its size). Nor past a
  // doorway: they must come round to the front.
  const blocked = [
    ...(PONDS[planet.id] ?? []).map((pond) =>
      spot(pond.direction, pond.size * 1.34 + 0.5),
    ),
    ...doorways.map((home) =>
      spot(home.direction, footprintOf(home)),
    ),
  ];

  const paths: Path[] = [];
  // A town's roads come first. The square, its roads and the stars
  // at their ends count as reached, so trails branch off them.
  const town = TOWNS[planet.id];
  const reached: Spot[] = [];
  if (town) {
    for (const road of roadsOn(planet)) {
      paths.push({
        points: road.points,
        width: ROAD_WIDTH,
        loop: false,
        paved: true,
      });
      reached.push(...road.points.map((dir) => ({ dir, room: 0 })));
    }
    // Anything standing on the square needs no trail.
    const middle = new Vector3(...town.plaza).normalize();
    const onSquare = (s: Spot) =>
      s.dir.angleTo(middle) * radius < town.size;
    reached.push(...stars, ...stops.filter(onSquare));
  } else {
    reached.push(stops[0]);
  }
  // Join the stops the shortest way that reaches them all: keep
  // linking the stop nearest to any stop already reached (Prim's
  // minimum spanning tree).
  const waiting = stops.filter((s) => !reached.includes(s));
  while (waiting.length > 0) {
    let best = { from: reached[0], to: 0, angle: Infinity };
    for (const from of reached) {
      waiting.forEach((to, i) => {
        const angle = from.dir.angleTo(to.dir);
        if (angle < best.angle) best = { from, to: i, angle };
      });
    }
    const [to] = waiting.splice(best.to, 1);
    reached.push(to);
    const others = [...stops, ...blocked].filter(
      (s) => s !== best.from && s !== to,
    );
    const points = trail(best.from.dir, to.dir, radius, random);
    keepClear(points, others, radius, TRAIL_WIDTH, false);
    const walk = Boolean(town) && doorSteps.has(to);
    paths.push({ points, width: TRAIL_WIDTH, loop: false, paved: walk });
  }

  // The loop: a wobbly ring round the whole planet, turned to
  // pass as far as it can from every stop and pond (and the town
  // square, if any).
  const square = town ? [spot(town.plaza, town.size)] : [];
  const axis = ringAxis([...stops, ...blocked, ...square], radius);
  const ring = loop(axis, radius, random);
  keepClear(
    ring,
    [...stops, ...blocked, ...square],
    radius,
    LOOP_WIDTH,
    true,
  );
  paths.push({ points: ring, width: LOOP_WIDTH, loop: true });

  // And a trail from the nearest stop out to the loop, unless the
  // loop already passes close by.
  let link = { stop: stops[0], at: ring[0], angle: Infinity };
  for (const stop of stops) {
    for (const at of ring) {
      const angle = stop.dir.angleTo(at);
      if (angle < link.angle) link = { stop, at, angle };
    }
  }
  if (link.angle * radius > link.stop.room + LOOP_WIDTH * 2) {
    const others = [...stops, ...blocked].filter(
      (s) => s !== link.stop,
    );
    const points = trail(link.stop.dir, link.at, radius, random);
    keepClear(points, others, radius, TRAIL_WIDTH, false);
    paths.push({ points, width: TRAIL_WIDTH, loop: false });
  }

  // Last, the trail to each doorway runs straight in from its stop.
  for (const home of doorways) {
    const from = doorOf(planet, home, PORCH);
    const to = doorOf(planet, home, -UNDER);
    const points = straight(from, to, radius);
    paths.push({
      points,
      width: TRAIL_WIDTH,
      loop: false,
      paved: Boolean(town),
    });
  }

  cache.set(planet.id, paths);
  return paths;
}

function spot(direction: [number, number, number], room: number) {
  return { dir: new Vector3(...direction).normalize(), room };
}

/** From `a` to `b` along the ground, without wandering. */
function straight(a: Vector3, b: Vector3, radius: number) {
  const count = Math.max(2, Math.ceil((a.angleTo(b) * radius) / STEP));
  const points: Vector3[] = [];
  for (let i = 0; i <= count; i++) {
    points.push(a.clone().lerp(b, i / count).normalize());
  }
  return points;
}

/** Two gentle waves added up: a smooth, wandering -1 to 1. */
function waver(random: () => number) {
  const f1 = 0.6 + random() * 0.6;
  const f2 = 1.7 + random() * 1.2;
  const p1 = random() * Math.PI * 2;
  const p2 = random() * Math.PI * 2;
  return (t: number) =>
    0.65 * Math.sin(Math.PI * 2 * f1 * t + p1) +
    0.35 * Math.sin(Math.PI * 2 * f2 * t + p2);
}

/**
 * A trail from `a` to `b` along the ground: the shortest way round
 * the sphere, wandering from side to side, but never at its ends.
 */
function trail(
  a: Vector3,
  b: Vector3,
  radius: number,
  random: () => number,
) {
  const angle = a.angleTo(b);
  const length = angle * radius;
  const count = Math.max(2, Math.ceil(length / STEP));
  // Square to the way from a to b, along the ground.
  const side = new Vector3().crossVectors(a, b).normalize();
  const most = Math.min(WANDER_MOST, length * WANDER) / radius;
  const wave = waver(random);
  const points: Vector3[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    // Turn a toward b by that share of the angle between them.
    const dir = a.clone().applyAxisAngle(side, angle * t);
    const off = most * Math.sin(Math.PI * t) * wave(t);
    points.push(dir.addScaledVector(side, off).normalize());
  }
  return points;
}

/**
 * Which way the loop's ring faces: of many even spread choices,
 * the one whose ring passes farthest from the nearest stop.
 */
function ringAxis(stops: Spot[], radius: number) {
  let best = { axis: new Vector3(0, 1, 0), room: -Infinity };
  const count = 600;
  for (let i = 0; i < count; i++) {
    // Even spread over half a sphere: a ring and its flip match.
    const y = 1 - (i + 0.5) / count;
    const around = i * 2.39996; // the golden angle
    const r = Math.sqrt(1 - y * y);
    const x = r * Math.cos(around);
    const axis = new Vector3(x, y, r * Math.sin(around));
    // How far a stop is from the ring: the angle off its plane.
    const room = Math.min(
      ...stops.map(
        (s) => Math.abs(Math.asin(axis.dot(s.dir))) * radius - s.room,
      ),
    );
    if (room > best.room) best = { axis, room };
  }
  return best.axis;
}

/** A wobbly ring all the way round, square to `axis`. */
function loop(axis: Vector3, radius: number, random: () => number) {
  const count = Math.ceil((Math.PI * 2 * radius) / STEP);
  // Two directions along the ring's plane, square to each other.
  const e1 = new Vector3(1, 0, 0);
  if (Math.abs(axis.x) > 0.9) e1.set(0, 0, 1);
  e1.addScaledVector(axis, -e1.dot(axis)).normalize();
  const e2 = new Vector3().crossVectors(axis, e1);
  const p1 = random() * Math.PI * 2;
  const p2 = random() * Math.PI * 2;
  const most = LOOP_WANDER / radius;
  const points: Vector3[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const off =
      most * (0.6 * Math.sin(2 * a + p1) + 0.4 * Math.sin(3 * a + p2));
    const dir = e1
      .clone()
      .multiplyScalar(Math.cos(a))
      .addScaledVector(e2, Math.sin(a))
      .addScaledVector(axis, off);
    points.push(dir.normalize());
  }
  return points;
}

/**
 * Bend a path around `spots` it would run over, then smooth out
 * the bends. Its end points stay put. `loop`: the last point joins
 * the first.
 */
function keepClear(
  points: Vector3[],
  spots: Spot[],
  radius: number,
  width: number,
  loop: boolean,
) {
  const first = loop ? 0 : 1;
  const last = loop ? points.length : points.length - 1;
  const away = new Vector3();
  const n = points.length;
  for (let pass = 0; pass < 8; pass++) {
    // Smooth: each point moves toward the middle of its neighbors.
    // (Not on the first pass, so a path that needs no bending
    // keeps its own wander.)
    if (pass > 0) {
      const was = points.map((p) => p.clone());
      for (let i = first; i < last; i++) {
        const before = was[(i - 1 + n) % n];
        const after = was[(i + 1) % n];
        points[i].multiplyScalar(2).add(before).add(after).normalize();
      }
    }
    for (let i = first; i < last; i++) {
      const p = points[i];
      for (const s of spots) {
        // As an angle: the room it needs, half the path, and a gap.
        const need = (s.room + width / 2 + GAP) / radius;
        if (s.dir.angleTo(p) >= need) continue;
        // Out along the ground, straight away from its middle.
        away.copy(p).addScaledVector(s.dir, -p.dot(s.dir));
        if (away.lengthSq() < 1e-12) away.set(1, 0, 0);
        away.normalize();
        p.copy(s.dir)
          .multiplyScalar(Math.cos(need))
          .addScaledVector(away, Math.sin(need));
      }
    }
  }
}
