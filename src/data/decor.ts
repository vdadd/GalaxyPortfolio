import { Vector3 } from "three";
import { fromStar } from "../utils/placement";
import { scatterDecor, type DecorItem } from "../utils/scatter";
import { seedFrom } from "../utils/terrain";
import { clearingsFor } from "./landmarks";
import { NPCS } from "./npcs";
import { LANDING_FROM_STAR, type Planet } from "./planets";
import { DECOR_SOLIDS } from "./solids";

// The camera follows you from behind where you land. No tree, bush
// or rock stands within ROOM units of the spot ROOM_PAST units on
// past the landing spot, so none gets between you and the camera
// when you arrive. (Flowers and grass can stay.)
const ROOM = 5;
const ROOM_PAST = 3.5;
// Nor within NPC_ROOM units of anyone you can talk to.
const NPC_ROOM = 2.5;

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
    const along = LANDING_FROM_STAR + ROOM_PAST;
    const npcs = NPCS.filter((npc) => npc.planet === planet.id);
    const rooms = [
      { middle: new Vector3(...fromStar(planet, along)), reach: ROOM },
      ...npcs.map((npc) => ({
        middle: new Vector3(...npc.direction),
        reach: NPC_ROOM,
      })),
    ];
    const spot = new Vector3();
    items = all.filter((item) => {
      if (!DECOR_SOLIDS[item.kind]) return true;
      spot.set(...item.direction);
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
