import { Vector3, type Group } from "three";
import {
  BAR_REACH,
  BASELINE,
  CATCH,
  COURT,
  PULLUP_BAR,
  type Activity,
} from "../data/venues";

/**
 * The moving parts of someone in Villager.tsx: the whole body, its
 * arms and legs (right, then left), the head, and anything held in
 * both hands (a barbell). Each turns at its joint.
 */
export type Parts = {
  root: Group;
  arms: Group[];
  legs: Group[];
  head: Group;
  bar?: Group | null;
};

// Where the shoulders are, and how far a hand hangs from one. As in
// Villager.tsx.
const SHOULDER = 0.86;
const REACH = 0.4;
// The top of a bench's pad, off the floor (see OutdoorGym.tsx).
export const BENCH_PAD = 0.5;
const SIDES = [-1, 1];
const DOWN = new Vector3(0, -1, 0);
const aim = new Vector3(); // reused

// Seated: legs straight out in front, from the hip.
const SIT = -Math.PI / 2;

/** One full back-and-forth on the court, in seconds. */
export const RALLY = 2.2;
/**
 * One full back-and-forth of a game of catch, in seconds: each
 * throw is in the air for FLIGHT, then held until the next.
 */
export const TOSS = 2.6;
const FLIGHT = 0.85;

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => k * k * (3 - 2 * k);

/**
 * Pose someone doing `activity` at time `t` (seconds). `offset`
 * keeps two people doing the same thing from moving in step; `end`
 * is which end of the court a player is at.
 */
export function pose(
  activity: Activity,
  t: number,
  parts: Parts,
  offset: number,
  end = -1,
) {
  const { root, arms, legs, head } = parts;
  const s = t + offset;
  // Start from standing still, arms hanging a little out.
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  head.rotation.set(0, 0, 0);
  arms.forEach((arm, i) => {
    arm.quaternion.identity();
    arm.rotation.z = SIDES[i] * 0.22;
    arm.scale.y = 1;
  });
  legs.forEach((leg) => leg.rotation.set(0, 0, 0));

  switch (activity) {
    case "type":
      legs.forEach((leg) => (leg.rotation.x = SIT));
      head.rotation.x = 0.2; // eyes on the screen
      // Hands out on the keys, tapping away.
      arms.forEach((arm, i) => {
        arm.rotation.x = -1.15 + Math.sin(s * 19 + i * 2) * 0.07;
        arm.rotation.z = SIDES[i] * 0.08;
      });
      break;

    case "write":
      legs.forEach((leg) => (leg.rotation.x = SIT));
      head.rotation.x = 0.3;
      // One hand holds the page; the other scribbles.
      arms[0].rotation.x = -1 + Math.sin(s * 7) * 0.06;
      arms[0].rotation.y = Math.sin(s * 3.1) * 0.12;
      arms[1].rotation.x = -0.9;
      // Now and then, a look up at the board.
      if (Math.sin(s * 0.6) > 0.75) head.rotation.x = -0.1;
      break;

    case "discuss": {
      legs.forEach((leg) => (leg.rotation.x = SIT));
      arms.forEach((arm) => (arm.rotation.x = -0.75));
      // Taking turns: when it's their turn, they nod and gesture.
      const speaking = Math.sin(s * 0.5) > 0.2;
      if (speaking) {
        arms[1].rotation.x = -1.2 + Math.sin(s * 3) * 0.3;
        head.rotation.x = Math.sin(s * 4.5) * 0.08;
      }
      head.rotation.y = Math.sin(s * 0.35) * 0.35;
      break;
    }

    case "clap": {
      legs.forEach((leg) => (leg.rotation.x = SIT));
      // Hands in the lap, and now and then a round of applause.
      const applause = Math.sin(s * 0.7) > 0.55;
      arms.forEach((arm, i) => {
        arm.rotation.x = applause ? -1.1 : -0.6;
        if (applause) {
          const open = 0.5 + 0.5 * Math.sin(s * 16);
          arm.rotation.z = SIDES[i] * (0.32 * open - 0.25);
        }
      });
      head.rotation.x = applause ? -0.1 : 0.05;
      break;
    }

    case "curl":
      // Left, then right: each dumbbell swings up to the shoulder.
      arms.forEach((arm, i) => {
        const lift = Math.max(0, Math.sin(s * 2.4 + i * Math.PI));
        arm.rotation.x = -(0.12 + 1.9 * lift);
        arm.rotation.z = SIDES[i] * 0.15;
      });
      root.position.y = Math.abs(Math.sin(s * 2.4)) * 0.015;
      break;

    case "pullup": {
      // Up until the chin clears the bar, then slowly back down.
      const up = 0.5 - 0.5 * Math.cos(s * 2.1);
      root.position.y = PULLUP_BAR - 1.35 + up * 0.3;
      // Hands stay on the bar, in front: each arm reaches from its
      // shoulder to its grip, stretching to fit.
      arms.forEach((arm, i) => {
        aim.set(
          SIDES[i] * 0.06,
          PULLUP_BAR - root.position.y - SHOULDER,
          BAR_REACH,
        );
        const length = aim.length();
        arm.quaternion.setFromUnitVectors(DOWN, aim.normalize());
        arm.scale.y = length / REACH;
      });
      // Legs hang, swinging a little.
      legs.forEach((leg, i) => {
        leg.rotation.x = 0.25 + Math.sin(s * 2.1 + i) * 0.08;
      });
      head.rotation.x = -0.15 * up;
      break;
    }

    case "bench": {
      // Lying face up along the bench, head toward -z, on its pad.
      root.rotation.x = -Math.PI / 2;
      root.position.y = BENCH_PAD + 0.18;
      // Arms up, lowering the bar to the chest and pressing it.
      const press = benchPress(s);
      arms.forEach((arm, i) => {
        arm.rotation.set(-Math.PI / 2, 0, SIDES[i] * 0.05);
        arm.scale.y = press;
      });
      // The bar sits in both hands (in the body's own space: arms
      // point along +z).
      parts.bar?.position.set(0, SHOULDER, REACH * press + 0.03);
      break;
    }

    case "rally": {
      // A little shuffle side to side, ready on the toes...
      const lean = Math.sin((t / RALLY) * Math.PI * 2);
      root.position.x = lean * 0.12 * end;
      root.position.y = Math.abs(Math.sin(t * 6)) * 0.03;
      // ...and a swing each time the ball comes to them. The near
      // end hits at the start of each rally, the far end halfway.
      const hit = end < 0 ? 0 : RALLY / 2;
      let since = (t - hit) % RALLY;
      if (since > RALLY / 2) since -= RALLY;
      const swing = Math.exp(-((since / 0.13) ** 2));
      const back = Math.exp(-(((since + 0.3) / 0.16) ** 2));
      arms[0].rotation.x = -1.5 * swing + 0.6 * back - 0.2;
      arms[0].rotation.z = -0.5;
      arms[1].rotation.z = 0.6; // the free arm out, for balance
      head.rotation.x = -0.1;
      break;
    }

    case "strum":
      // Bobbing to the beat: the right hand strums across the
      // strings, the left reaches up the neck.
      root.position.y = Math.abs(Math.sin(s * 4.2)) * 0.02;
      head.rotation.x = 0.12 + Math.sin(s * 8.4) * 0.08;
      arms[0].rotation.x = -0.55 + Math.sin(s * 14) * 0.18;
      arms[0].rotation.z = 0.55;
      arms[1].rotation.x = -1 + Math.sin(s * 0.9) * 0.08;
      arms[1].rotation.z = 0.7;
      break;

    case "drum": {
      legs.forEach((leg) => (leg.rotation.x = SIT));
      // Sticks coming down in turn, and now and then both at once,
      // a crash on the cymbals.
      const crash = Math.sin(s * 0.7) > 0.85;
      arms.forEach((arm, i) => {
        const beat = crash ? s * 4.5 : s * 9 + i * Math.PI;
        const up = Math.max(0, Math.sin(beat));
        arm.rotation.x = -0.8 - 0.55 * up;
        arm.rotation.z = SIDES[i] * (crash ? 0.45 : 0.15);
      });
      head.rotation.x = Math.sin(s * 9) * 0.06;
      break;
    }

    case "toss":
      toss(t, parts, end);
      break;

    case "cheer": {
      legs.forEach((leg) => (leg.rotation.x = SIT));
      // Hands in the lap, until a big play: then both arms up,
      // pumping, bouncing in the seat.
      const big = Math.sin(s * 0.8) > 0.3;
      arms.forEach((arm, i) => {
        arm.rotation.x = big ? -2.8 + Math.sin(s * 8 + i) * 0.2 : -0.6;
        arm.rotation.z = SIDES[i] * (big ? 0.4 : 0.15);
      });
      root.position.y = big ? Math.abs(Math.sin(s * 8)) * 0.04 : 0;
      head.rotation.x = big ? -0.2 : 0;
      break;
    }

    case "arcade": {
      // Hands on the controls: the right on the joystick, the left
      // mashing buttons, swaying with the game.
      arms.forEach((arm, i) => {
        arm.rotation.x = -1.4;
        arm.rotation.z = -SIDES[i] * 0.25;
      });
      arms[0].rotation.y = Math.sin(s * 7) * 0.15;
      arms[1].rotation.x = -1.4 + Math.abs(Math.sin(s * 18)) * 0.07;
      root.rotation.z = Math.sin(s * 1.3) * 0.05;
      // Now and then, a little hop: a high score!
      if (Math.sin(s * 0.4) > 0.94) {
        root.position.y = Math.abs(Math.sin(s * 10)) * 0.08;
        arms.forEach((arm) => (arm.rotation.x = -2.6));
      }
      break;
    }
  }
}

/**
 * Playing catch: the throw at the end of the field `end`, the
 * catch as it comes back, then a wind-up for the next throw.
 */
function toss(t: number, parts: Parts, end: number) {
  const { root, arms } = parts;
  // When this one throws, and how long after that it comes back.
  const throwAt = end < 0 ? 0 : TOSS / 2;
  const since = mod(t - throwAt, TOSS);
  const back = TOSS / 2 + FLIGHT;
  let right = -0.25;
  let left = -0.25;
  if (since < 0.35) {
    // The throw: the arm comes over the top and follows through.
    const k = since / 0.35;
    right = mix(-3.3, -0.5, k);
    left = mix(-1.5, -0.3, k);
    root.rotation.x = 0.12 * (1 - k);
  } else if (since > back - 0.35 && since < back) {
    // Hands up to catch it.
    right = left = mix(-0.25, -1.45, smooth((since - back + 0.35) / 0.35));
  } else if (since >= back) {
    // Holding it, then winding up behind the head.
    const k = (since - back) / (TOSS - back);
    left = k < 0.4 ? -1.2 : -1.5;
    right = k < 0.4 ? -1.2 : mix(-1.2, -3.3, smooth((k - 0.4) / 0.6));
  }
  arms[0].rotation.x = right;
  arms[1].rotation.x = left;
  arms.forEach((arm, i) => (arm.rotation.z = SIDES[i] * 0.15));
}

/** `a` wrapped into 0 up to `n`. */
const mod = (a: number, n: number) => ((a % n) + n) % n;

/**
 * Where the football is at time `t`, in the field's space (its
 * floor at y = 0): in the air from one player to the other, or in
 * the hands of the one about to throw it back.
 */
export function footballAt(t: number, into: Vector3) {
  const u = mod(t, TOSS);
  // The far end (-1) throws first, then the near end.
  const from = u < TOSS / 2 ? -1 : 1;
  const k = mod(u, TOSS / 2) / FLIGHT;
  const z = (e: number) => CATCH.z + e * CATCH.reach;
  if (k >= 1) {
    // Caught: held at the chest, out in front.
    return into.set(CATCH.x, 1.05, z(-from) + from * 0.3);
  }
  const z0 = z(from) - from * 0.25;
  const z1 = z(-from) + from * 0.3;
  const y = mix(1.55, 1.05, k) + 1.2 * 4 * k * (1 - k);
  return into.set(CATCH.x, y, mix(z0, z1, k));
}

/** How far the arms reach (1 is all the way) at time `s`. */
export function benchPress(s: number) {
  return 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(s * 1.6));
}

/**
 * Where the pickleball is at time `t`, in the court's space (its
 * middle at x = COURT.x): from the near player's paddle over the net
 * to the far one's, and back.
 */
export function ballAt(t: number, into: Vector3) {
  const u = (((t % RALLY) + RALLY) % RALLY) / RALLY;
  // The first half goes out (near end to far), the second comes
  // back.
  const out = u < 0.5;
  const k = out ? u * 2 : (u - 0.5) * 2;
  const from = out ? -1 : 1;
  // From in front of one player to in front of the other.
  const z = from * (BASELINE - 0.45) * (1 - 2 * k);
  // Their paddles are on their right: x flips with the end.
  const x = COURT.x + from * 0.32 * (1 - 2 * k);
  const y = 0.75 + 1.1 * 4 * k * (1 - k);
  return into.set(x, y, z);
}
