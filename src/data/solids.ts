import type { DecorKind } from "../utils/scatter";
import type { Landmark } from "./landmarks";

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
    case "music":
      return [
        { at: [0, 0], half: [1.6, 1.1], top: 0.15 }, // the stage
        { at: [-0.55, 0], radius: 0.45, top: 3.8 }, // guitar on a stand
        // The amp.
        { at: [0.9, -0.1], half: [0.6, 0.35], turn: -0.25, top: 1.2 },
      ];
    case "gym":
      return [
        { at: [0, 0], half: [1.8, 1.3], top: 0.21 }, // deck and mat
        { at: [-0.3, 0.25], half: [0.28, 0.85], top: 0.83 }, // bench
        { at: [-0.3, -0.6], half: [1.45, 0.42], top: 2.2 }, // barbell
        // The link sign.
        { at: [1.4, 0.6], half: [0.75, 0.12], turn: -0.35, top: 2.2 },
      ];
    case "goalpost":
      return [
        { at: [0, -0.5], radius: 0.15, top: 1.7 }, // the post
        // The crossbar is lower than your head, so it's a wall.
        { at: [0, 0], half: [1.45, 0.12], top: 1.8 },
        { at: [0, 1.4], radius: 0.25, top: 0.65 }, // ball on its tee
      ];
    case "arcade":
      return [{ at: [0, 0], half: [0.7, 0.65], top: 2.3 }];
  }
}

// The Launch Star's round stone pad. Its top is level, so on a
// slope it stands taller on the low side, like a little terrace:
// step up onto it from the high side, or jump up from the low one.
export const LAUNCH_PAD = { radius: 1, top: 0.3 };

// Someone you can talk to: about as wide as their shoulders, and a
// bit taller than you, hat and all.
export const NPC_BODY = { radius: 0.35, top: 1.9 };
