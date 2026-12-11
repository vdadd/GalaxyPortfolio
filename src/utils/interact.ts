import { useFrame } from "@react-three/fiber";
import { wasPressed } from "./keyboard";

// You might be in reach of two things at once, like a Launch Star
// and someone standing near it. Only the nearest shows its prompt
// and gets your E. Each frame, everything in reach calls inReach()
// with how far you are; the closest one wins, and finds out next
// frame. (Things update one after another, so nobody knows who won
// until everyone has had their say.)

let leader: string | null = null; // the closest so far this frame
let leaderDistance = Infinity;
let winner: string | null = null; // the closest last frame
let pressed = false; // was E pressed since last frame?

/**
 * Settles who won at the start of every frame, and reads E. Use it
 * in one component that's always there (the player).
 */
export function useInteractions() {
  // -1: run before every other frame update (they all use 0).
  useFrame(() => {
    winner = leader;
    leader = null;
    leaderDistance = Infinity;
    // Read E every frame, so a press with nothing in reach is used
    // up, not saved until you walk up to something.
    pressed = wasPressed("talk");
  }, -1);
}

/**
 * Call each frame while `id` is in reach and can be used, `distance`
 * from you. `chosen`: it's the nearest, so show its prompt. `used`:
 * and E was just pressed, so do the thing.
 */
export function inReach(id: string, distance: number) {
  if (distance < leaderDistance) {
    leader = id;
    leaderDistance = distance;
  }
  const chosen = winner === id;
  return { chosen, used: chosen && pressed };
}
