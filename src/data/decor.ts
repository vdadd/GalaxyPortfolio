import { Vector3 } from "three";
import { landingsOn } from "../utils/placement";
import { scatterDecor, type DecorItem } from "../utils/scatter";
import { aroundPond, pondsFor, seedFrom } from "../utils/terrain";
import { clearingsFor } from "./landmarks";
import { NPCS, spotOf } from "./npcs";
import { pathsFor } from "./paths";
import type { Planet } from "./planets";
import { DECOR_SOLIDS } from "./solids";
import { TOWNS } from "./town";
import { COURSE_ROOM, coursesFor } from "./courses";

// The camera follows you from behind where you land. No tree, bush
// or rock stands within ROOM units of the spot ROOM_PAST units
// behind any landing spot, so none gets between you and the camera
// when you arrive. (Flowers and grass can stay.)
const ROOM = 5;
const ROOM_PAST = 3.5;
// Nor within NPC_ROOM units of anyone you can talk to.
const NPC_ROOM = 2.5;
// Nothing grows on a path, nor in a pond. Trees, bushes and rocks
// also keep BANK_ROOM units back from the water.
const BANK_ROOM = 1;

const cache = new Map<string, DecorItem[]>();

/**
 * A planet's trees, bushes, rocks, flowers and grass, laid out the
 * first time anyone asks and kept. Decor draws them and the player
 * bumps into them, so both must get the very same layout.
 */
export function decorFor(planet: Planet) {
  let items = cache.get(planet.id);
  if (!items) {
    const seed = seedFrom(planet.id);
    const keepClear = clearingsFor(planet.id);
    const all = scatterDecor(planet.radius, seed, keepClear);
    // Taken out after the layout is made, not kept out while it's
    // made, so the rest of the planet keeps the very same layout.
    // (People inside a venue are kept clear by its clearing.)
    const npcs = NPCS.filter((npc) => npc.planet === planet.id);
    const rooms = [
      // Open ground round each climbing course, to run up and land.
      ...coursesFor(planet).map((course) => ({
        middle: course.direction.clone(),
        reach: COURSE_ROOM,
      })),
      ...landingsOn(planet, ROOM_PAST).map(({ behind }) => ({
        middle: new Vector3(...behind),
        reach: ROOM,
      })),
      ...npcs.flatMap((npc) => {
        if ("venue" in npc || "wander" in npc) return [];
        const middle =
          "direction" in npc
            ? new Vector3(...npc.direction)
            : spotOf(npc).position.clone();
        return [{ middle, reach: NPC_ROOM }];
      }),
    ];
    const paths = pathsFor(planet);
    const ponds = pondsFor(planet.radius, seed);
    const town = TOWNS[planet.id];
    const square = town && new Vector3(...town.plaza).normalize();
    const spot = new Vector3();
    items = all.filter((item) => {
      spot.set(...item.direction);
      const solid = DECOR_SOLIDS[item.kind];
      // How far out it reaches, past its middle.
      const reach = solid ? solid.radius * item.scale : 0.1;
      const onPath = paths.some((path) => {
        // Too near any point down the middle of the path? Compared
        // as cosines of angles, which skips the slow angle math: a
        // nearer point has a bigger cosine.
        const room = path.width / 2 + reach;
        const near = Math.cos(room / planet.radius);
        return path.points.some((p) => p.dot(spot) > near);
      });
      if (onPath) return false;
      // Nor on a town's square.
      if (square) {
        const away = square.angleTo(spot) * planet.radius;
        if (away < town.size + reach) return false;
      }
      const wet = ponds.some((pond) => {
        const { out, shore } = aroundPond(pond, spot, planet.radius);
        return out < shore + (solid ? BANK_ROOM + reach : 0.5);
      });
      if (wet) return false;
      if (!solid) return true;
      return rooms.every((room) => {
        // Along the ground: the angle between, times the radius.
        const away = room.middle.angleTo(spot) * planet.radius;
        return away >= room.reach;
      });
    });
    cache.set(planet.id, items);
  }
  return items;
}
