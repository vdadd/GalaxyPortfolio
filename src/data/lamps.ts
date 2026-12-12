import { Vector3 } from "three";
import { aroundPond, pondsFor, seedFrom } from "../utils/terrain";
import { decorFor } from "./decor";
import { HOUSE_SLOTS, LANDMARKS, footprintOf } from "./landmarks";
import { NPCS, spotOf } from "./npcs";
import { pathsFor } from "./paths";
import { starsOn, type Planet } from "./planets";
import { DECOR_SOLIDS, LAUNCH_PAD } from "./solids";
import { ROAD_WIDTH, TOWNS, besideRoad, roadsOn } from "./town";

type Vec3 = [number, number, number];

// Street lamps stand along a town's roads, OUT from the middle of
// the road, across from each house (houses take turns side to side,
// so the lamps do too), and stop short of the Launch Star at the
// end. A bare road, with no houses, gets one every EVERY units.
const EVERY = 5;
const OUT = ROAD_WIDTH / 2 + 0.55;
const END_ROOM = 3;
// And round the square, AROUND of them, just past its edge, except
// where a road comes in.
const AROUND = 8;
const SQUARE_OUT = 0.6;
// Lamps keep this far from each other, and this far clear of
// anything else (past its own reach).
const APART = 4.5;
const CLEAR = 0.45;

const cache = new Map<string, Vec3[]>();

/**
 * Where a town's street lamps stand: directions from the planet's
 * middle. Worked out once. None on another path, in the water, in
 * a tree, or in front of anyone's door.
 */
export function lampsFor(planet: Planet): Vec3[] {
  const known = cache.get(planet.id);
  if (known) return known;
  const town = TOWNS[planet.id];
  const lamps: Vec3[] = [];
  cache.set(planet.id, lamps);
  if (!town) return lamps;
  const { radius } = planet;
  const apart = (a: Vector3, b: Vector3) => a.angleTo(b) * radius;
  const square = new Vector3(...town.plaza).normalize();

  // Where they might go.
  const wanted: Vector3[] = [];
  roadsOn(planet).forEach((road) => {
    const slots: [number, number][] = road.bare
      ? Array.from({ length: 6 }, (_, k) => [
          town.size + 2 + k * EVERY,
          k % 2 === 0 ? 1 : -1,
        ])
      : HOUSE_SLOTS.map(([along, side]) => [along, -side]);
    for (const [along, side] of slots) {
      if (along > road.length - END_ROOM) continue;
      wanted.push(besideRoad(planet, road, along, side * OUT).beside);
    }
  });
  const east = new Vector3(1, 0, 0);
  if (Math.abs(square.x) > 0.9) east.set(0, 0, 1);
  east.addScaledVector(square, -east.dot(square)).normalize();
  const north = new Vector3().crossVectors(square, east);
  const out = (town.size + SQUARE_OUT) / radius;
  for (let k = 0; k < AROUND; k++) {
    const a = ((k + 0.5) / AROUND) * Math.PI * 2;
    wanted.push(
      square
        .clone()
        .multiplyScalar(Math.cos(out))
        .addScaledVector(east, Math.sin(out) * Math.cos(a))
        .addScaledVector(north, Math.sin(out) * Math.sin(a))
        .normalize(),
    );
  }

  // What they must keep clear of: how far, and where.
  const keep: { at: Vector3; room: number }[] = [];
  for (const path of pathsFor(planet)) {
    for (const at of path.points) keep.push({ at, room: path.width / 2 });
  }
  for (const landmark of LANDMARKS[planet.id] ?? []) {
    const at = new Vector3(...landmark.direction).normalize();
    keep.push({ at, room: footprintOf(landmark) });
  }
  for (const item of decorFor(planet)) {
    const solid = DECOR_SOLIDS[item.kind];
    if (!solid) continue;
    const at = new Vector3(...item.direction).normalize();
    keep.push({ at, room: solid.radius * item.scale });
  }
  for (const star of starsOn(planet.id)) {
    const at = new Vector3(...star.direction).normalize();
    keep.push({ at, room: LAUNCH_PAD.radius + 1 });
  }
  for (const npc of NPCS) {
    if (npc.planet !== planet.id || "wander" in npc) continue;
    const at = spotOf(npc).position.clone().normalize();
    keep.push({ at, room: 0.8 });
  }
  const ponds = pondsFor(radius, seedFrom(planet.id));

  for (const spot of wanted) {
    if (keep.some((k) => apart(k.at, spot) < k.room + CLEAR)) continue;
    if (lamps.some((l) => apart(new Vector3(...l), spot) < APART)) continue;
    const wet = ponds.some((pond) => {
      const { out: o, shore } = aroundPond(pond, spot, radius);
      return o < shore + 0.6;
    });
    if (wet) continue;
    lamps.push(spot.toArray() as Vec3);
  }
  return lamps;
}
