import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { player } from "../store";
import { frozen } from "./feel";
import { footstep } from "./footsteps";

const RUN_SPEED = 8; // the speed where the run looks its fullest
// How far into its swing a leg gets per unit you travel. Bigger
// steps at speed: the cadence grows slower than the speed does.
const CADENCE = 4.4;
const ARMS_DOWN = 0.22; // how far the arms hang out from the body
const LONG_TIP = 1.15; // how far you tip forward in a long jump
const LONG_MIDDLE = 0.6; // and round what height
const CROUCH_DOWN = 0.3; // how far you squash down to spring
// Slower than this share of a run and your feet barely lift: no
// footstep sounds.
const STEP_PACE = 0.12;

/** Keep `x` between 0 and 1. */
const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
/** Blend from `a` (t = 0) to `b` (t = 1). */
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Go part of the way from `from` to `to`; bigger `rate` is faster. */
const ease = (from: number, to: number, rate: number, dt: number) =>
  mix(from, to, 1 - Math.exp(-rate * dt));

/**
 * Moves the whole body to match what the player is doing: legs and
 * arms swing in time with your steps, you bob and lean into speed
 * and turns, tuck up in the air, and squash a little on landing.
 * It reads how you move from `player`, which Player writes.
 *
 * Hand the refs it returns to the character's groups: `body` to
 * all of it (it turns at the feet), `upper` to everything above
 * the hips, `head`, and `legs` and `arms`, right side first, each
 * placed at its hip or shoulder.
 */
export function useBodyMotion() {
  const body = useRef<Group>(null);
  const upper = useRef<Group>(null);
  const head = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const state = useRef({
    stride: 0, // how far through the walk cycle, in radians
    lean: 0, // forward (+) or back (-), smoothed
    air: 0, // 0 on the ground, 1 in the air, smoothed
    lastSpeed: 0,
    lastClimb: 0,
    wasOnGround: true,
    squash: 0, // + is squashed down, - is stretched tall
    squashSpeed: 0,
    long: 0, // 0 to 1: how far into the long jump pose
    crouch: 0, // 0 to 1: how far down into the crouch before it
  });

  useFrame(({ clock }, delta) => {
    const s = state.current;
    // A heavy landing's hit stop: hold the pose you hit the ground
    // in, for a moment, before anything moves on.
    if (frozen()) return;
    const dt = Math.min(delta, 0.05);
    const { speed, turning, climb, onGround } = player;
    // A long jump: stretched out flat, arms reaching ahead, legs
    // trailing, like diving for a ball. Tips you over round your
    // middle (LONG_MIDDLE up), not your feet.
    s.long = ease(s.long, player.long ? 1 : 0, player.long ? 14 : 18, dt);
    const tip = s.long * LONG_TIP;
    // Before it, a quick crouch: down low and leaning in, arms
    // swung back, then up and out of it in a flash.
    s.crouch = ease(s.crouch, player.crouching ? 1 : 0, player.crouching ? 45 : 25, dt);
    const pace = clamp01(Math.abs(speed) / RUN_SPEED); // 0 to 1
    const running = clamp01(pace * 2 - 1); // from half speed up

    // Landing squashes you, taking off stretches you, and a spring
    // brings you back with a little wobble.
    if (onGround && !s.wasOnGround) {
      s.squashSpeed += clamp01(-s.lastClimb / 14) * 6;
    }
    if (!onGround && s.wasOnGround && climb > 0) {
      // Springing out of a crouch stretches you further.
      s.squashSpeed -= player.long ? 6 : 3;
    }
    s.squashSpeed += (-160 * s.squash - 14 * s.squashSpeed) * dt;
    const squash = s.squash + s.squashSpeed * dt;
    s.squash = Math.min(Math.max(squash, -0.2), 0.3);

    // Step forward through the walk cycle (backward when backing up).
    const before = s.stride;
    s.stride += (speed * CADENCE * dt) / (1 + Math.abs(speed) * 0.08);
    // A foot comes down when the legs are farthest apart (where
    // sin(stride) is 1 or -1, at a quarter turn plus a half turn
    // each step). Passing one of those, on the ground, is a step.
    const foot = (x: number) => Math.floor((x - Math.PI / 2) / Math.PI);
    if (foot(s.stride) !== foot(before) && onGround && pace > STEP_PACE) {
      footstep(pace);
    }
    const swing = Math.sin(s.stride) * pace;
    // Highest as the legs pass each other, lowest mid-stride.
    const bounce = (1 + Math.cos(2 * s.stride)) / 2;
    s.air = ease(s.air, onGround ? 0 : 1, 12, dt);
    const ground = 1 - s.air;

    // Lean into your speed, and harder while speeding up.
    const pushing = (speed - s.lastSpeed) / Math.max(dt, 1e-3);
    const surge = clamp01(Math.abs(pushing) / 40) * Math.sign(pushing);
    const leanTo = speed * 0.025 + surge * 0.12;
    s.lean = ease(s.lean, leanTo, 8, dt);

    const all = body.current;
    if (all) {
      const lift = 0.04 + 0.05 * running;
      all.position.y = bounce * pace * lift * ground;
      all.rotation.x = s.lean + 0.1 * s.air + tip + 0.4 * s.crouch;
      // Keep your middle where it was as you tip.
      all.position.y += LONG_MIDDLE * (1 - Math.cos(tip));
      all.position.z = -LONG_MIDDLE * Math.sin(tip);
      // Tip into a turn, like on a bike. Above 0 is a left turn,
      // which tips the top of you toward +x, your left.
      all.rotation.z = -turning * 0.08 * pace;
      const down = s.squash + CROUCH_DOWN * s.crouch;
      const wide = 1 + 0.5 * down;
      all.scale.set(wide, 1 - down, wide);
    }

    const top = upper.current;
    if (top) {
      // Shoulders turn against the hips as you stride.
      top.rotation.y = swing * 0.15 * ground;
      // Breathing, which fades out as you get moving.
      const breath = Math.sin(clock.elapsedTime * 2.4) * (1 - pace);
      top.scale.y = 1 + 0.015 * breath;
    }

    const face = head.current;
    if (face && top) {
      // Keep looking ahead while the shoulders twist.
      face.rotation.y = -top.rotation.y * 0.8;
      face.rotation.x = 0.15 * s.squash - 0.1 * s.air;
    }

    // 1 while rising fast, 0 at the top of a jump and falling.
    const rising = clamp01(climb / 4);
    [rightLeg, leftLeg].forEach((part, i) => {
      const leg = part.current;
      if (!leg) return;
      const side = i * 2 - 1; // -1 right, +1 left
      // Turning a leg by -x swings its foot forward.
      const walk = -side * swing * (0.55 + 0.35 * running);
      // In the air: left knee up front, right leg trailing.
      const tuck = side > 0 ? -0.7 : 0.35;
      leg.rotation.x = mix(mix(walk, tuck, s.air), 0.25 + side * 0.08, s.long);
    });
    [rightArm, leftArm].forEach((part, i) => {
      const arm = part.current;
      if (!arm) return;
      const side = i * 2 - 1;
      // Each arm swings opposite the leg on its side.
      const walk = side * swing * (0.5 + 0.5 * running);
      const out = ARMS_DOWN + 0.15 * running * pace;
      // Jumping, the right arm reaches up (turning by -x swings a
      // hand forward, then overhead) and the left swings back.
      // Falling, both spread out to balance.
      const jump = side < 0 ? -2.5 : 0.5;
      const flight = mix(-0.4, jump, rising);
      const spread = mix(1.1, 0.35, rising);
      arm.rotation.x = mix(mix(mix(walk, flight, s.air), -2.9, s.long), 0.9, s.crouch);
      arm.rotation.z = side * mix(mix(out, spread, s.air), 0.22, s.long);
    });

    s.lastSpeed = speed;
    s.lastClimb = climb;
    s.wasOnGround = onGround;
  });

  return {
    body,
    upper,
    head,
    legs: [rightLeg, leftLeg],
    arms: [rightArm, leftArm],
  };
}
