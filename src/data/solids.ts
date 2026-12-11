import type { DecorKind } from "../utils/scatter";
import type { Hobby, Landmark } from "./landmarks";

/**
 * A solid part of something, in that thing's own space: +y is up,
 * the ground is at y = 0, and `at` is its middle along the ground
 * (x, z). It's either round (a trunk, a post, a hut) or a box,
 * `half` its half-width (x) and half-depth (z), turned by `turn`
 * radians around +y. `top` is how high it reaches. You can't walk
 * through it, but you can step up onto it if its top is low
 * enough, or jump onto it.
 */
export type Shape = { at: [number, number]; top: number } & (
  | { radius: number }
  | { half: [number, number]; turn?: number }
);

// How wide (out from the middle) and tall each kind of plant or
// rock is, before its scale. Trees count out to their leaves,
// which hang lower than your chest. Flowers and grass tufts are
// left out: you walk right through those.
export const DECOR_SOLIDS: Partial<
  Record<DecorKind, { radius: number; top: number }>
> = {
  roundTree: { radius: 1, top: 2.25 },
  pineTree: { radius: 0.85, top: 2.5 },
  bush: { radius: 0.6, top: 0.75 },
  rock: { radius: 0.4, top: 0.55 },
};

/** The solid parts of a landmark, measured from its model. */
export function shapesOf(landmark: Landmark): Shape[] {
  switch (landmark.kind) {
    case "signpost":
      return [{ at: [0, 0], radius: 0.15, top: 2.8 }];
    case "hut": {
      const s = landmark.size ?? 1;
      const hut: Shape = { at: [0, 0], radius: 1.65 * s, top: 3.7 * s };
      if (!landmark.sign) return [hut];
      // The sign board out front, on its post.
      const board: Shape = {
        at: [1.75 * s, 1.75 * s],
        half: [0.85 * s, 0.12 * s],
        turn: -0.3,
        top: 2 * s,
      };
      return [hut, board];
    }
    case "cottage":
      return [{ at: [0, 0], half: [1.9, 1.6], top: 4.6 }];
    case "workshop":
      return [
        { at: [0, 0], half: [2.45, 1.75], top: 5.5 }, // the building
        { at: [0, 0.6], half: [2.8, 2.5], top: 0.3 }, // its stone yard
        // The anvil and the workbench, out in the yard.
        { at: [-1.7, 2.45], half: [0.45, 0.22], turn: 0.4, top: 0.96 },
        { at: [1.5, 2.5], half: [0.75, 0.3], top: 1.11 },
      ];
    case "den":
      return [...denShell(), ...rise(DEN_PROPS[landmark.hobby])];
  }
}

/**
 * A den: an open-fronted hut you walk right into. Its plank floor
 * is a low step up, with more steps down from the front, so you
 * can come in from lower ground too. The side walls are low, so
 * the camera can see in over them.
 */
export const DEN = {
  width: 4.4, // across the front (x)
  depth: 3.6, // front to back (z)
  wall: 2.5, // height of the beams the roof sits on
  peak: 1.3, // how far the roof's ridge rises above them
  floor: 0.15,
  rail: 1.15, // top of the low side walls
  // Enough steps to reach the ground in front: on a small planet
  // it curves away fast.
  steps: 5,
  stepDepth: 0.32,
  stepDrop: 0.25, // each step down is this much lower
};

/** A den's walls, floor and steps. */
function denShell(): Shape[] {
  const { width, depth, wall, peak, floor, rail } = DEN;
  const x = width / 2;
  const z = depth / 2;
  const shapes: Shape[] = [
    { at: [0, 0], half: [x, z], top: floor },
    { at: [0, 0.08 - z], half: [x, 0.1], top: wall + peak },
    { at: [0.07 - x, 0], half: [0.08, z], top: rail },
    { at: [x - 0.07, 0], half: [0.08, z], top: rail },
    // The posts either side of the way in.
    { at: [0.1 - x, z - 0.1], radius: 0.12, top: wall },
    { at: [x - 0.1, z - 0.1], radius: 0.12, top: wall },
  ];
  for (let i = 0; i < DEN.steps; i++) {
    shapes.push({
      at: [0, z + DEN.stepDepth * (i + 0.5)],
      half: [0.9, DEN.stepDepth / 2],
      top: floor - DEN.stepDrop * (i + 1),
    });
  }
  return shapes;
}

// What's inside each den, measured from its model. These tops are
// from the den's floor: rise() lifts them onto it.
const DEN_PROPS: Record<Hobby, Shape[]> = {
  music: [
    { at: [1.15, -1.15], radius: 0.3, top: 1.1 }, // guitar on a stand
    { at: [1.65, -0.3], half: [0.3, 0.2], turn: -0.5, top: 0.5 }, // amp
    { at: [-0.1, -1.4], half: [0.45, 0.22], top: 0.8 }, // records
  ],
  gym: [
    // The bench, under the bar on its rack.
    { at: [0.6, -0.45], half: [0.85, 0.65], top: 1.2 },
    // The pull-up bar's posts. The bar is over your head.
    { at: [-1.75, -1.35], radius: 0.1, top: 2.2 },
    { at: [-0.55, -1.35], radius: 0.1, top: 2.2 },
    { at: [1.75, 0.35], half: [0.22, 0.55], top: 0.7 }, // dumbbells
  ],
  football: [
    { at: [0.4, -1.4], half: [0.65, 0.22], top: 1.35 }, // TV on a stand
    { at: [1.65, 0.3], half: [0.38, 0.8], top: 0.75 }, // the couch
    { at: [-1.55, 1.15], radius: 0.2, top: 0.45 }, // ball on a tee
  ],
  games: [
    // The arcade cabinet, turned a little toward the middle.
    { at: [1.35, -1.15], half: [0.42, 0.45], turn: -0.35, top: 1.8 },
    { at: [-1.05, -1.35], half: [0.68, 0.3], top: 1.3 }, // desk
    { at: [-1.05, -0.7], radius: 0.3, top: 1.2 }, // its chair
    { at: [1.45, 0.75], radius: 0.42, top: 0.6 }, // a beanbag
  ],
};

/** Shapes measured from a den's floor, lifted onto it. */
function rise(shapes: Shape[]): Shape[] {
  return shapes.map((shape) => ({
    ...shape,
    top: shape.top + DEN.floor,
  }));
}

// The Launch Star's round stone pad. Its top is level, so on a
// slope it stands taller on the low side, like a little terrace:
// step up onto it from the high side, or jump up from the low one.
export const LAUNCH_PAD = { radius: 1, top: 0.3 };

// Someone you can talk to: about as wide as their shoulders, and a
// bit taller than you, hat and all.
export const NPC_BODY = { radius: 0.35, top: 1.9 };
