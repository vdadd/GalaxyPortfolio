import { Vector3, type Group } from "three";
import {
  BAR_REACH,
  BASELINE,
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
  }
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
