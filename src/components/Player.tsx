import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Matrix4, Vector3, type Group } from "three";
import { PLANETS, starsOn, type Planet } from "../data/planets";
import { NPCS, feetOf, walkers } from "../data/npcs";
import { NPC_BODY } from "../data/solids";
import { player, useTravel } from "../store";
import { floorUnder, pushOut, solidsFor } from "../utils/collide";
import { groundProbe } from "../utils/ground";
import { keepAshore, pondsFor, seedFrom } from "../utils/terrain";
import { useInteractions } from "../utils/interact";
import {
  isHeld,
  useKeyboard,
  wasPressed,
  type Action,
} from "../utils/keyboard";
import {
  flyTrip,
  planTrip,
  REDUCE_MOTION,
  type Trip,
} from "../utils/launch";
import { landingOn, standFacingView } from "../utils/placement";
import { Character } from "./Character";
import { Trail } from "./Trail";
import { LandingDust } from "./LandingDust";
import { SprintDust } from "./SprintDust";
import { dustBurst } from "../utils/dust";
import { thud } from "../utils/sfx";
import { COYOTE, HIT_STOP, JUMP_BUFFER, frozen, rumble } from "../utils/feel";
import { footing, landStep, skid } from "../utils/footsteps";
import { Soundscape } from "./Soundscape";

// How far out from your middle you reach, for bumping into things.
const RADIUS = 0.3;

// Top speeds, in units per second.
const WALK = 4.5;
const RUN = 8; // with Shift held
// How fast you speed up and slow down, in units per second, every
// second. Speed changes steadily instead of jumping, like a real
// body's would: you push off, and you take a step or two to stop.
const SPEED_UP = 16;
const SLOW_DOWN = 22;
// In the air your feet can't push, so you keep most of your speed.
const AIR_GRIP = 0.25;
const TURN = 2.8; // fastest turn with A or D, in radians per second
const TURN_UP = 14; // how fast turning starts and stops
// How fast your body turns to face the way you walk, in radians
// per second: S turns you around in about a third of a second.
const FACE = 10;
// How fast you turn to face someone you are talking to.
const FACE_THEM = 4;

const JUMP = 7.5; // how fast you leave the ground, units per second
// Jump while running flat out (faster than LONG_FROM) and it's a
// long jump: low and far, flung forward at LONG_SPEED and up at
// LONG_UP, with gravity eased to LONG_FLOAT of usual. In the air
// you keep that speed.
const LONG_FROM = 6.5;
// First you crouch for LONG_CROUCH seconds, still running, then
// spring.
const LONG_CROUCH = 0.14;
const LONG_SPEED = 14;
const LONG_UP = 6.2;
const LONG_FLOAT = 0.8;
const GRAVITY = 20; // how much faster you fall each second
// Walking downhill, the ground drops away a little every frame.
// Within this many units of it you stay on it, instead of falling
// for a moment and losing the chance to jump.
const SNAP = 0.35;
// A slow frame (say, after switching back to this tab) counts as
// this many seconds at most, so you never leap through a hill.
const MAX_STEP = 0.05;
// A Launch Star flight sets you down this far above the ground, to
// fall the rest of the way and land.
const DROP = 0.3;
// While flying, your body takes the pose of a leap upward (one arm
// reaching out ahead) at this climbing speed.
const FLY_POSE = 4;
// When you press start, you fly in from just behind the camera:
// this far to its right, below it and back from it.
const INTRO_SIDE = 2.5;
const INTRO_DOWN = 2;
const INTRO_BACK = 3;
// Coming in to a planet, the flight flips you onto your feet just
// above the ground (see flyTrip), and you come down the rest of the
// way at SLAM units a second, falling HARD_FALL times as hard as
// usual, and land with a thud: you squash and spring back over
// SQUASH_TIME seconds.
const SLAM = 9;
const HARD_FALL = 1.8;
const SQUASH_TIME = 0.5;
// Landing from a jump makes a sound (both feet coming down) when you
// come down faster than this, in units per second; dropping off a
// little bump doesn't.
const LAND_SOUND = 2;

type Body = {
  planet: Planet;
  position: Vector3; // from the planet's center
  // Along the ground: the way you're headed, which A and D turn
  // and the camera stays behind, and the way your front points.
  heading: Vector3;
  facing: Vector3;
  speed: number; // along heading; below 0 walking back with S
  turning: number; // radians per second, above 0 to the left
  climb: number; // speed straight up (+) or down (-)
  onGround: boolean;
  // Coming in to land: will the landing thud?
  coming: boolean;
  long: boolean; // in a long jump
  crouch: number; // seconds left crouching before one; 0 if not
  // Seconds left in which a jump still works after running off an
  // edge (coyote time; see feel.ts), and in which a jump pressed in
  // the air still happens when you land (the jump buffer).
  coyote: number;
  buffered: number;
};

/**
 * You, just arrived on `planet` from planet `from` (null at the
 * very start): where landingOn says, facing the way it says.
 */
function arrive(planet: Planet, from: string | null): Body {
  const { at, face } = landingOn(planet, from);
  const spot = standFacingView(planet, at, 0.4, face);
  // The spot's front (+z) faces that way.
  const ahead = new Vector3(0, 0, 1).applyQuaternion(spot.quaternion);
  return {
    planet,
    position: spot.position,
    heading: ahead,
    facing: ahead.clone(),
    speed: 0,
    turning: 0,
    climb: 0,
    onGround: false,
    coming: false,
    long: false,
    crouch: 0,
    coyote: 0,
    buffered: 0,
  };
}

/** Take away the part of `v` along `up`, and make it 1 unit long. */
function flatten(v: Vector3, up: Vector3) {
  return v.addScaledVector(up, -v.dot(up)).normalize();
}

/** 1 if only `plus` is held, -1 if only `minus` is, else 0. */
function keyAxis(plus: Action, minus: Action) {
  return Number(isHeld(plus)) - Number(isHeld(minus));
}

/** Spring into a long jump: low and far, and fast. */
function springLong(b: Body) {
  b.long = true;
  b.climb = LONG_UP;
  b.speed = LONG_SPEED;
  b.onGround = false;
  b.coyote = 0;
  b.buffered = 0;
}

/** Move `value` toward `target`, changing it by at most `step`. */
function approach(value: number, target: number, step: number) {
  if (value < target) return Math.min(value + step, target);
  return Math.max(value - step, target);
}

// Reused every frame, so walking doesn't create garbage.
const up = new Vector3();
const toward = new Vector3();
const last = new Vector3();
const moved = new Vector3();
const cross = new Vector3();
const side = new Vector3();
const away = new Vector3();
const basis = new Matrix4();


/**
 * Turn `v` around `up`, toward `to`, by at most `most` radians.
 * Both lie along the ground.
 */
function turnToward(
  v: Vector3,
  to: Vector3,
  up: Vector3,
  most: number,
) {
  // The angle is signed: + turns left, - turns right.
  cross.crossVectors(v, to);
  const angle = Math.atan2(cross.dot(up), v.dot(to));
  v.applyAxisAngle(up, Math.max(-most, Math.min(most, angle)));
}

/** You: walking, running and jumping on the planet you're on. */
export function Player() {
  useKeyboard();
  useInteractions();
  const planetId = useTravel((s) => s.currentPlanetId);
  const planet = PLANETS.find((p) => p.id === planetId) ?? PLANETS[0];
  const groundAt = useMemo(() => groundProbe(planet), [planet]);
  const solids = useMemo(() => solidsFor(planet), [planet]);
  const ponds = useMemo(
    () => pondsFor(planet.radius, seedFrom(planet.id)),
    [planet],
  );
  const body = useRef<Body | null>(null);
  const trip = useRef<Trip | null>(null);
  const group = useRef<Group>(null);

  useFrame(({ camera }, delta) => {
    const model = group.current;
    if (!model) return;
    // On the title screen, you aren't here yet.
    model.visible = useTravel.getState().started;
    if (!model.visible) return;
    const dt = Math.min(delta, MAX_STEP);
    // Just got to this planet? Fly there: from the Launch Star you
    // left, or at the very start, down from the sky.
    if (body.current?.planet !== planet) {
      const leaving = body.current?.planet ?? null;
      const landing = arrive(planet, leaving?.id ?? null);
      // Land from DROP units up, and fall the rest of the way.
      landing.position.setLength(landing.position.length() + DROP);
      const { position, facing } = landing;
      // The star you used on the planet you left.
      const star = useTravel.getState().star;
      const used = leaving && starsOn(leaving.id)[star];
      const from =
        leaving && used ? { planet: leaving, star: used.direction } : null;
      // The very first flight starts just behind the camera, a bit
      // below and to the side, so you streak in past it.
      const behindCamera = leaving
        ? undefined
        : new Vector3(INTRO_SIDE, -INTRO_DOWN, INTRO_BACK)
            .applyQuaternion(camera.quaternion)
            .add(camera.position);
      trip.current = REDUCE_MOTION
        ? null
        : planTrip(from, model, planet, position, facing, behindCamera);
      body.current = landing;
      if (!trip.current) useTravel.getState().setFlying(false);
      // Leaving by Launch Star? Tell it which way to send you.
      if (leaving && trip.current) {
        const aim = trip.current.route.getTangentAt(0);
        player.launch = { from: leaving.id, star, aim };
      }
    }

    const t = trip.current;
    if (t && flyTrip(t, dt, model)) {
      model.scale.setScalar(1);
      // Tell the camera, the trail and the body where you are.
      player.position.copy(model.position);
      player.up.copy(t.up);
      player.route = t.launched ? t.route : null;
      player.along = t.along;
      player.speed = 0;
      player.turning = 0;
      player.climb = FLY_POSE;
      player.onGround = false;
      return;
    }
    const b = body.current;
    if (t) {
      // Arrived, out of the flip and on your feet, DROP units up.
      // Slam down the rest of the way, and land with a thud.
      trip.current = null;
      player.route = null;
      useTravel.getState().setFlying(false);
      if (b) {
        b.climb = -SLAM;
        b.coming = true;
      }
    }
    // Just landed with a thud? Hit stop: hold still for a moment
    // where you hit, squashed flat, so the impact feels heavy. The
    // camera keeps shaking and the dust keeps flying meanwhile.
    if (frozen()) return;
    const { menuOpen, flying, talkingTo } = useTravel.getState();
    const playing = !menuOpen && !flying && !talkingTo;

    // W and S set the speed you want, and Shift runs. S walks you
    // back toward the camera.
    const ahead = playing ? keyAxis("forward", "back") : 0;
    const want = ahead * (isHeld("run") ? RUN : WALK);
    // Getting faster the way you're already going is pushing off.
    // Anything else, letting go or turning back, is braking.
    const sameWay = want * b.speed >= 0;
    const faster = Math.abs(want) > Math.abs(b.speed);
    const rate = sameWay && faster ? SPEED_UP : SLOW_DOWN;
    const grip = b.onGround ? 1 : AIR_GRIP;
    // A long jump keeps its speed unless you pull back.
    if (!(b.long && ahead >= 0)) {
      b.speed = approach(b.speed, want, rate * grip * dt);
    }

    // A and D turn you left and right, easing in and out of it.
    const across = playing ? keyAxis("left", "right") : 0;
    b.turning = approach(b.turning, across * TURN, TURN_UP * dt);

    // Turn around the up under your feet, body and all.
    up.copy(b.position).normalize();
    b.heading.applyAxisAngle(up, b.turning * dt);
    b.facing.applyAxisAngle(up, b.turning * dt);

    // Your body turns to face the way you walk: ahead for W, back
    // toward the camera for S. Standing still, it stays put.
    const way = ahead !== 0 ? ahead : Math.sign(b.speed);
    if (way !== 0) {
      toward.copy(b.heading).multiplyScalar(way);
      turnToward(b.facing, toward, up, FACE * dt);
    }
    // Talking to someone? Turn to face them. The camera stays
    // behind your heading, so it swings round behind you too.
    const npc = NPCS.find((n) => n.id === talkingTo);
    if (npc?.planet === planet.id) {
      toward.copy(feetOf(npc)).sub(b.position);
      flatten(toward, up);
      turnToward(b.heading, toward, up, FACE_THEM * dt);
      turnToward(b.facing, toward, up, FACE_THEM * dt);
    }
    last.copy(b.position);
    b.position.addScaledVector(b.heading, b.speed * dt);
    // No swimming yet: deep water is like a wall.
    keepAshore(ponds, b.position, planet.radius);
    // Trees, rocks and buildings are solid: walk into one and you
    // slide along it instead of going through. Squeezed between
    // two, you stay where you were.
    if (!pushOut(solids, b.position, RADIUS)) b.position.copy(last);
    // People out walking are solid too: step back out of anyone
    // you walk into.
    for (const npc of NPCS) {
      const feet = walkers.get(npc.id);
      if (npc.planet !== planet.id || !feet) continue;
      away.subVectors(b.position, feet);
      away.addScaledVector(up, -away.dot(up));
      const room = RADIUS + NPC_BODY.radius;
      const gap = away.length();
      if (gap < room && gap > 1e-6) {
        b.position.addScaledVector(away, (room - gap) / gap);
      }
    }
    // Bumping into something costs you the speed it stopped.
    moved.subVectors(b.position, last);
    if (dt > 0) b.speed = moved.dot(b.heading) / dt;

    // Read the jump key every frame. A press is kept for
    // JUMP_BUFFER seconds: land in that time and you jump the moment
    // you touch down. An older press is forgotten, so it can't make
    // you jump by itself later. (Not while slamming down out of a
    // flight: that landing is for the thud.)
    const jump = wasPressed("jump");
    if (jump && playing && !b.coming) b.buffered = JUMP_BUFFER;
    else b.buffered = Math.max(b.buffered - dt, 0);
    // You can jump on the ground, or for a moment after running off
    // an edge (coyote time).
    const footed = b.onGround || b.coyote > 0;
    if (b.buffered > 0 && playing && footed && b.crouch === 0) {
      b.buffered = 0;
      const flatOut = isHeld("run") && b.speed > LONG_FROM;
      if (flatOut && !REDUCE_MOTION) {
        // Crouch first, then spring. Already off the edge, there's
        // nothing to crouch on: spring right away.
        if (b.onGround) b.crouch = LONG_CROUCH;
        else springLong(b);
      } else {
        b.climb = JUMP;
        b.onGround = false;
        b.coyote = 0;
      }
    }
    // Out of the crouch, spring into the long jump. (Run off an
    // edge mid-crouch and there's nothing to spring off, unless
    // it was only a moment ago.)
    if (b.crouch > 0) {
      b.crouch = Math.max(b.crouch - dt, 0);
      if (b.crouch === 0 && (b.onGround || b.coyote > 0)) springLong(b);
    }
    // Gravity pulls toward the planet's center, wherever you are.
    // Out of a flip, coming in to land, it pulls you down harder.
    const slam = b.coming && b.climb < 0;
    const pull = slam ? HARD_FALL : b.long ? LONG_FLOAT : 1;
    b.climb -= GRAVITY * pull * dt;

    // Walking moved you, so "up" points a little differently now.
    up.copy(b.position).normalize();
    let height = b.position.length() + b.climb * dt;
    // The ground, or something low you've stepped up onto.
    const floor = floorUnder(solids, b.position, RADIUS);
    const terrain = groundAt(up);
    const ground = Math.max(terrain, floor);
    const stick = b.onGround && height - ground < SNAP;
    if (height <= ground || stick) {
      // Coming down, how fast? (Units per second.)
      const fall = b.onGround ? 0 : -b.climb;
      height = ground;
      b.climb = 0;
      b.onGround = true;
      if (b.long) {
        // Touchdown: a skid of dirt, and the scuff of it.
        b.long = false;
        dustBurst(14);
        skid();
      } else if (b.coming) {
        // Thud. (And a rumble, if you're playing with a gamepad.)
        b.coming = false;
        player.thudAt = performance.now() / 1000;
        thud();
        rumble();
      } else if (fall > LAND_SOUND) {
        // Both feet coming down from a jump.
        landStep(Math.min(fall / 14, 1));
      }
      // While you're on the ground, a jump works; and for COYOTE
      // seconds after you leave it.
      b.coyote = COYOTE;
    } else {
      b.onGround = false;
      b.coyote = Math.max(b.coyote - dt, 0);
    }
    // Standing up on a rock or a step, not the ground itself? Your
    // footsteps sound like it.
    footing.solid = b.onGround && floor > terrain + 0.02;
    b.position.copy(up).multiplyScalar(height);
    flatten(b.heading, up);
    flatten(b.facing, up);

    // Stand the model there: its +y along up, its +z (the front)
    // along facing, and its +x square to both.
    model.position.set(...planet.position).add(b.position);
    side.crossVectors(up, b.facing);
    basis.makeBasis(side, up, b.facing);
    model.quaternion.setFromRotationMatrix(basis);
    // Just landed with a thud: squash down and spread out, hold it
    // through the hit stop, then spring back up, wobbling a little.
    const since = performance.now() / 1000 - player.thudAt;
    const held = Math.max(since - HIT_STOP, 0);
    const squash =
      since < HIT_STOP + SQUASH_TIME
        ? Math.exp(-7 * held) * Math.cos(held * 22)
        : 0;
    model.scale.set(1 + squash * 0.22, 1 - squash * 0.32, 1 + squash * 0.22);

    // Tell the camera and the walk animation what you're doing.
    player.position.copy(model.position);
    player.up.copy(up);
    player.heading.copy(b.heading);
    player.facing.copy(b.facing);
    // The walk animation wants your speed the way you face.
    player.speed = b.speed * b.facing.dot(b.heading);
    player.turning = b.turning;
    player.climb = b.climb;
    player.onGround = b.onGround;
    player.long = b.long;
    player.crouching = b.crouch > 0;
  });

  return (
    <>
      <group ref={group}>
        <Character />
      </group>
      <Trail />
      <LandingDust />
      <SprintDust planet={planet} />
      <Soundscape />
    </>
  );
}
