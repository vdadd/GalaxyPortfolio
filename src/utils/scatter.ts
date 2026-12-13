import { Vector3 } from "three";
import { fbm, makeRandom, noiseField } from "./noise";
import { forestDepth } from "./forest";
import { terrainHeight } from "./terrain";

export type DecorKind =
  | "roundTree"
  | "pineTree"
  | "spruceTree"
  | "birchTree"
  | "poplarTree"
  | "oakTree"
  | "canopyTree"
  | "bush"
  | "rock"
  | "flower"
  | "tuft";

export type DecorItem = {
  kind: DecorKind;
  // From the planet's center toward the item:
  direction: [number, number, number];
  // Distance from the planet's center to the ground at that spot:
  ground: number;
  // Turn around its own up axis, so copies don't all face one way:
  yaw: number;
  scale: number;
  variant: number; // 0 to 1, used to pick a color
};

/** Ground to keep open: a direction, and how far out from it. */
export type Clearing = {
  direction: [number, number, number];
  reach: number; // in units
};

/** A random direction, spread evenly over a sphere (no bunching). */
function randomDirection(random: () => number) {
  const y = random() * 2 - 1;
  const angle = random() * Math.PI * 2;
  // Radius of the circle around the sphere at height y:
  const ring = Math.sqrt(1 - y * y);
  return new Vector3(ring * Math.cos(angle), y, ring * Math.sin(angle));
}

/** 0 below `from`, 1 above `to`, a smooth S-shaped ramp between. */
function smoothstep(from: number, to: number, x: number) {
  const t = Math.min(Math.max((x - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
}

// Ground each kind needs to itself, in units (times its scale). Big
// things keep apart; flowers and grass tufts are small enough to
// skip the check.
// Canopy trees grow this deep into old-growth woods and further.
const CANOPY_FROM = 0.55;
// A canopy tree's crown keeps this far past the edge of a clearing.
const CROWN_MARGIN = 3.5;

// Trees keep this much more between them, room to walk through.
const WALK_ROOM = 0.8;

const FOOTPRINT: Record<DecorKind, number> = {
  roundTree: 1.0,
  pineTree: 0.8,
  spruceTree: 0.9,
  birchTree: 0.6,
  poplarTree: 0.6,
  oakTree: 1.6,
  // Only its trunk: crowns meet overhead.
  canopyTree: 1.1,
  bush: 0.55,
  rock: 0.45,
  flower: 0,
  tuft: 0,
};

/**
 * Lay out one planet's plants and rocks. Fractal noise "maps" over
 * the surface say where forests, flower meadows and rocky spots
 * are, so each grows in natural patches with wandering edges and
 * open meadows between. Then lots of random spots are tried, each
 * kept with the chance its map gives there, and skipped if it would
 * crowd something already placed or land in a clearing.
 */
export function scatterDecor(
  radius: number,
  seed: number,
  keepClear: Clearing[],
) {
  const random = makeRandom(seed);
  const area = 4 * Math.PI * radius * radius; // a sphere's surface
  const clearings = keepClear.map((c) => ({
    dir: new Vector3(...c.direction).normalize(),
    reach: c.reach,
  }));
  const items: DecorItem[] = [];
  // Placed items that need room:
  const big: { dir: Vector3; reach: number }[] = [];

  /**
   * Read a noise map at `dir`. `layer` gives each map its own noise
   * (so forests and flowers don't line up) and `size` is roughly how
   * many units across a patch is.
   */
  function map(
    layer: number,
    size: number,
    dir: Vector3,
    octaves: number,
  ) {
    const s = radius / size;
    const field = noiseField(seed + layer * 1000);
    return fbm(field, dir.x * s, dir.y * s, dir.z * s, octaves);
  }
  const forest = (dir: Vector3) => forestDepth(dir, radius, seed);
  // How deep into old-growth woods: part of each forest, by a map
  // of its own.
  const oldGrowth = (dir: Vector3) =>
    forest(dir) * smoothstep(-0.02, 0.1, map(7, 10, dir, 2));

  /**
   * Try to put one item at `dir`. Returns false (and places nothing)
   * if the spot is taken.
   */
  function place(
    kind: DecorKind,
    dir: Vector3,
    scale: number,
    variant: number,
  ) {
    const reach = FOOTPRINT[kind] * scale;
    // Distance between two spots on the sphere is about (angle
    // between them) x radius. Big things stay 2 units farther from
    // a clearing, since tall trees would reach over its edge.
    // A canopy tree's crown spreads wider still, out over a house.
    const margin =
      kind === "canopyTree" ? CROWN_MARGIN : reach > 0 ? 2 : 0;
    const blocked = clearings.some(
      (c) => c.dir.angleTo(dir) * radius < c.reach + margin,
    );
    if (blocked) return false;
    if (reach > 0) {
      // Trees keep WALK_ROOM between them, so you can walk through
      // a wood.
      const room = kind.endsWith("Tree") ? WALK_ROOM : 0;
      const crowded = big.some(
        (b) => b.dir.angleTo(dir) * radius < b.reach + reach + room,
      );
      if (crowded) return false;
      big.push({ dir, reach });
    }
    items.push({
      kind,
      direction: [dir.x, dir.y, dir.z],
      // Sink a hair, so nothing floats.
      ground: radius + terrainHeight(dir, radius, seed) - 0.05,
      yaw: random() * Math.PI * 2,
      scale,
      variant,
    });
    return true;
  }

  /**
   * Try `perArea` random spots per square unit of surface. Each spot
   * is kept with the chance (0 to 1) that `chance` gives for it, then
   * handed to `add`.
   */
  function sprinkle(
    perArea: number,
    chance: (dir: Vector3) => number,
    add: (dir: Vector3, strength: number) => void,
  ) {
    for (let i = 0; i < Math.round(area * perArea); i++) {
      const dir = randomDirection(random);
      const c = chance(dir);
      if (random() < c) add(dir, c);
    }
  }

  // Forests. A second, broader map splits them into pine stands and
  // leafy woods, and trees grow bigger toward a forest's middle.
  // In old-growth woods first, the big canopy trees: trunks a few
  // strides apart, their crowns meeting overhead. The rest of the
  // forest grows up under and round them.
  sprinkle(
    0.5,
    (dir) => smoothstep(CANOPY_FROM, 0.85, oldGrowth(dir)),
    (dir) => place("canopyTree", dir, 0.9 + 0.25 * random(), random()),
  );

  // Pine stands are part tall spruces, more of them deeper in.
  // Leafy woods mix round trees, the odd poplar and, further in,
  // big oaks, with birch groves where their own map says.
  sprinkle(1.2, forest, (dir, depth) => {
    const roll = random();
    let kind: DecorKind;
    if (oldGrowth(dir) > CANOPY_FROM) {
      // Under the canopy, only small trees fit.
      kind = roll < 0.6 ? "roundTree" : "pineTree";
    } else if (map(2, 18, dir, 2) > 0.08) {
      kind = roll < 0.25 + 0.35 * depth ? "spruceTree" : "pineTree";
    } else if (map(6, 6, dir, 2) > 0.1) {
      kind = roll < 0.75 ? "birchTree" : "roundTree";
    } else if (depth > 0.3 && roll < 0.3) {
      kind = "oakTree";
    } else {
      kind = roll < 0.85 ? "roundTree" : "poplarTree";
    }
    place(kind, dir, 0.75 + 0.35 * depth + 0.15 * random(), random());
  });

  // And now and then a tree on its own, out in the meadows.
  sprinkle(0.012, () => 1, (dir) => {
    const roll = random();
    const kind: DecorKind =
      roll < 0.3
        ? "oakTree"
        : roll < 0.55
          ? "poplarTree"
          : roll < 0.8
            ? "roundTree"
            : "pineTree";
    place(kind, dir, 0.9 + 0.3 * random(), random());
  });

  // Bushes: thickest along forest edges (they fill gaps between
  // trees), plus a few dotted around the meadows.
  sprinkle(
    0.06,
    (dir) => 0.1 + 0.9 * smoothstep(-0.12, 0.05, map(1, 7, dir, 3)),
    (dir) => place("bush", dir, 0.7 + random() * 0.6, random()),
  );

  // Rocky spots: bigger boulders where the rock map is strongest.
  sprinkle(
    0.06,
    (dir) => smoothstep(0.18, 0.32, map(3, 7, dir, 2)),
    (dir, strength) =>
      place("rock", dir, 0.5 + 1.3 * strength * random(), random()),
  );

  // Flower meadows: their own map, but never under trees. A slowly
  // changing color map makes each meadow mostly one color, shading
  // into the next.
  sprinkle(
    0.9,
    (dir) =>
      smoothstep(0.05, 0.18, map(4, 5, dir, 2)) * (1 - forest(dir)),
    (dir) => {
      const shade = 0.5 + map(5, 8, dir, 1);
      const color = Math.min(Math.max(shade, 0), 0.999);
      const scale = 0.9 + random() * 0.3;
      // Mostly the meadow's color, now and then any color.
      place("flower", dir, scale, random() < 0.8 ? color : random());
    },
  );

  // Grass tufts everywhere, so open ground has texture up close.
  sprinkle(
    0.25,
    () => 1,
    (dir) => place("tuft", dir, 0.8 + random() * 0.5, random()),
  );

  return items;
}
