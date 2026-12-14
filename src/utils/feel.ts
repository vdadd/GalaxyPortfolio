import { player } from "../store";

// Little touches that make the controls feel good in the hand.

// Coyote time: run off an edge and for this many seconds you can
// still jump, as if the ground were still there. (Like the coyote in
// the cartoons, who doesn't fall until he looks down.) Without it a
// jump pressed a hair late does nothing, and feels like the game
// ignored you.
export const COYOTE = 0.11;

// Jump buffering: press jump up to this many seconds before your
// feet touch down and the jump still happens, the moment you land.
export const JUMP_BUFFER = 0.13;

// Hit stop: landing on a planet with a thud, your body holds still
// in its squashed pose for this many seconds before springing back,
// so the impact reads as heavy. The camera keeps shaking meanwhile.
export const HIT_STOP = 0.075;

/** Seconds, on the same clock as player.thudAt. */
const now = () => performance.now() / 1000;

/** Is your body held still by a thud's hit stop right now? */
export function frozen() {
  const since = now() - player.thudAt;
  return since >= 0 && since < HIT_STOP;
}

/**
 * Shake a connected gamepad, if it can: a strong, short rumble for
 * a hard landing. Does nothing (and never complains) without one.
 */
export function rumble(strong = 0.9, weak = 0.6, ms = 200) {
  try {
    const pads = navigator.getGamepads?.() ?? [];
    for (const pad of pads) {
      const motor = pad?.vibrationActuator;
      if (!motor?.playEffect) continue;
      motor
        .playEffect("dual-rumble", {
          startDelay: 0,
          duration: ms,
          strongMagnitude: strong,
          weakMagnitude: weak,
        })
        .catch(() => {});
    }
  } catch {
    // No gamepads, or the browser won't let us: no rumble.
  }
}
