import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3, type Camera, type CatmullRomCurve3 } from "three";
import { NPCS, feetOf } from "../data/npcs";
import { PLANETS, type Planet } from "../data/planets";
import { player, useTravel } from "../store";
import { clearSight, solidsFor } from "../utils/collide";
import { flightPath } from "../utils/flight";
import { useDragLook } from "../utils/dragLook";
import { wasPressed } from "../utils/keyboard";
import { groundRadius, seedFrom } from "../utils/terrain";

const SPEED = 35; // average flying speed, in units per second
const MIN_SECONDS = 1.8; // short hops still get a proper swoop
const MAX_SECONDS = 3.5; // long trips don't drag
// Share of the flight spent turning to face the new planet:
const TURN = 0.35;
const REDUCE_MOTION = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

// Following you: how far behind and above you the camera rides,
// and how high up on you it looks (about your chest).
const BEHIND = 6;
const ABOVE = 2.6;
const LOOK_UP = 1.1;
// The same spot, as a distance from you and an angle up from the
// ground.
const REACH = Math.hypot(BEHIND, ABOVE);
const PITCH = Math.atan2(ABOVE, BEHIND);
// How fast the camera swings around to stay behind you as you
// turn, and how fast it settles to its distance and height.
// Bigger is snappier.
const SWING = 5;
const CATCH_UP = 4;
// After a flight, the camera eases into following you over this
// many seconds, instead of lurching off at full speed.
const SETTLE = 1.2;
// The camera stays at least this far above the ground, so a hill
// behind you can't swallow it.
const GROUND_GAP = 1.2;
// When a tree or a building is close behind you, the camera tries
// views this many radians around you to each side, and swings to
// the clearest. A view counts a little less for each radian
// (PICKY) it is off your back, and a little more (STICKY) if the
// camera is already there, so it doesn't flick back and forth.
// A view clear for ENOUGH of the way is good: the camera can just
// come in a bit for something farther back.
const SIDES = [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8];
const PICKY = 0.15;
const STICKY = 0.06;
const ENOUGH = 0.5;
// If even that view is blocked close by, the camera rises up to
// RISE radians higher to look down over it. Still in the way? It
// comes in to CLEARANCE in front of it, but stays at least CLOSEST
// from your chest, so it never ends up in your head. It comes in
// fast (PULL), but not in one jump.
const RISE = 0.6;
const CLEARANCE = 0.35;
const CLOSEST = 2.4;
const PULL = 12;
// On a Launch Star flight, the camera chases you along your route,
// CHASE_BACK units behind you on it and CHASE_UP above it. It eases
// in over CHASE_IN seconds, so at launch it holds still a moment to
// watch you go. CHASE is how quickly it keeps up after that.
const CHASE_BACK = 9;
const CHASE_UP = 2.5;
const CHASE_IN = 1;
const CHASE = 5;
// Talking to someone, the camera swings TALK_SWING radians round
// from your back, over your shoulder, and looks TALK_LOOK of the
// way over to their face (FACE up from their feet), so you see
// them past you, not just the back of your head.
const TALK_SWING = 0.8;
const TALK_LOOK = 0.5;
const FACE = 1.35;
// On the title screen, the camera drifts round the first planet,
// TITLE_FAR from its middle and TITLE_UP above it, turning
// TITLE_DRIFT radians a second, looking a little above it so the
// planet sits low under the logo.
const TITLE_FAR = 92;
const TITLE_UP = 26;
const TITLE_DRIFT = 0.035;
const TITLE_LOOK_UP = 16;
// Landing with a thud shakes the camera, at most SHAKE units, dying
// away over SHAKE_TIME seconds.
const SHAKE = 0.3;
const SHAKE_TIME = 0.45;
// Look-ahead: running, the camera aims a little ahead of you along
// the way you're going, so you see more of where you're headed. At
// a full run it aims LEAD units ahead (less at a walk: the lead
// grows faster than the speed), and it eases there at LEAD_EASE, so
// starting and stopping never jerk the view. Backing up toward the
// camera, it stays on you.
const LEAD = 1.3;
const LEAD_RUN = 8; // the speed of a full run, where LEAD is reached
const LEAD_EASE = 1.8;
const Y_UP = new Vector3(0, 1, 0);

// The parts of OrbitControls this file uses. R3F types
// state.controls loosely, so we describe what we need ourselves.
type Controls = {
  target: Vector3;
  enabled: boolean;
  minDistance: number;
  maxDistance: number;
  update: () => void;
};

type Flight = {
  path: CatmullRomCurve3;
  seconds: number;
  fromTarget: Vector3;
  fromUp: Vector3; // which way was up on screen when it started
  planet: Planet;
  t: number; // 0 = just left, 1 = arrived
};

// Gentle speed-up and slow-down. Top speed is about 1.6x the
// average, so the camera doesn't whip through the clouds.
const easeInOutSine = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;
// 0 at t = 0, 1 once t reaches `end`, an S-shaped ramp in between.
const ramp = (t: number, end: number) => {
  const x = Math.min(t / end, 1);
  return x * x * (3 - 2 * x);
};

/** A flight from wherever the camera is to the view of `planet`. */
function planFlight(
  camera: Camera,
  controls: Controls,
  planet: Planet,
): Flight {
  const path = flightPath(camera.position.clone(), planet);
  const seconds = path.getLength() / SPEED;
  return {
    path,
    seconds: Math.min(Math.max(seconds, MIN_SECONDS), MAX_SECONDS),
    fromTarget: controls.target.clone(),
    fromUp: camera.up.clone(),
    planet,
    t: 0,
  };
}

// Reused every frame by the follow camera.
const offset = new Vector3();
const arm = new Vector3();
const behind = new Vector3();
const cross = new Vector3();
const want = new Vector3();
const center = new Vector3();
const out = new Vector3();
const aim = new Vector3();
const side = new Vector3();
const sightFrom = new Vector3();
const sightTo = new Vector3();
const face = new Vector3();
const ahead = new Vector3();

export function CameraRig() {
  // get() reads R3F's latest state (camera, controls...) at the
  // moment you call it.
  const get = useThree((s) => s.get);
  // <OrbitControls makeDefault /> in App registers itself in R3F
  // state once it mounts.
  const controlsReady = useThree((s) => s.controls !== null);
  const currentPlanetId = useTravel((s) => s.currentPlanetId);
  const view = useTravel((s) => s.view);
  // These change during a flight or every frame, so they live in
  // refs: updating a ref doesn't re-render.
  const flight = useRef<Flight | null>(null);
  const settled = useRef(0); // 0 to 1: how far eased into following
  const dodge = useRef(0); // which of SIDES the camera has gone to
  const chase = useRef(0); // 0 to 1: how far eased into a chase
  const started = useRef(false); // has a frame run yet?
  const drag = useDragLook();
  const talk = useRef(0); // 0 to 1: how far swung round for a talk
  const talkedTo = useRef<string | null>(null); // who, last time
  const title = useRef(-0.35); // the title screen's drift, in radians
  // How far ahead of you it aims, and which way, smoothed.
  const lead = useRef(new Vector3());

  // A new planet (or the first one, once the controls exist): you
  // fly there, and the camera chases you (see below). No dragging
  // it around meanwhile.
  useEffect(() => {
    const controls = get().controls as unknown as Controls | null;
    if (controls) controls.enabled = false;
  }, [currentPlanetId, controlsReady, get]);

  // C was pressed. Free view: fly back out to see the planet.
  // Follow view: hand the camera back to the code that follows you.
  useEffect(() => {
    const { camera } = get();
    const controls = get().controls as unknown as Controls | null;
    // Read with getState() so that only a change of view runs this
    // effect. A new planet is the effect above's job.
    const id = useTravel.getState().currentPlanetId;
    const planet = PLANETS.find((p) => p.id === id);
    // Mid-flight, the end of the flight picks up the new view.
    if (!planet || !controls || flight.current) return;
    controls.enabled = false;
    if (view === "free") {
      flight.current = planFlight(camera, controls, planet);
      useTravel.getState().setFlying(true);
    } else {
      settled.current = 0;
    }
  }, [view, get]);

  useFrame((state, delta) => {
    const { camera } = state;
    const controls = state.controls as unknown as Controls | null;
    if (!controls) return;
    // The title screen: drift slowly round the first planet.
    if (!useTravel.getState().started) {
      title.current += delta * TITLE_DRIFT;
      const home = PLANETS[0].position;
      camera.position.set(
        home[0] + Math.sin(title.current) * TITLE_FAR,
        home[1] + TITLE_UP,
        home[2] + Math.cos(title.current) * TITLE_FAR,
      );
      camera.up.copy(Y_UP);
      controls.target.set(home[0], home[1] + TITLE_LOOK_UP, home[2]);
      camera.lookAt(controls.target);
      started.current = true; // the flight in starts from here
      lead.current.set(0, 0, 0);
      return;
    }
    const first = !started.current;
    started.current = true;
    // C switches views, but not in the middle of a flight. (Read
    // it anyway, so a press mid-flight is used up, not saved.)
    const pressedC = wasPressed("view");
    if (pressedC && !useTravel.getState().flying) {
      useTravel.getState().toggleView();
    }

    const f = flight.current;
    if (f) {
      f.t = REDUCE_MOTION ? 1 : Math.min(f.t + delta / f.seconds, 1);
      // getPointAt measures along the curve, so equal steps of t
      // cover equal distance.
      camera.position.copy(f.path.getPointAt(easeInOutSine(f.t)));
      // Turn from the old planet to the new one early on, then keep
      // looking at it. Screen-up turns back to the sky's up, too.
      const toTarget = new Vector3(...f.planet.position);
      const turned = ramp(f.t, TURN);
      controls.target.lerpVectors(f.fromTarget, toTarget, turned);
      camera.up.lerpVectors(f.fromUp, Y_UP, turned).normalize();
      camera.lookAt(controls.target);

      if (f.t === 1) {
        flight.current = null;
        useTravel.getState().setFlying(false);
        settled.current = 0;
        if (useTravel.getState().view === "free") {
          // Zoom limits suit this planet's size: no closer than
          // just above its trees, no farther than 7 times its
          // radius.
          controls.minDistance = f.planet.radius + 6;
          controls.maxDistance = f.planet.radius * 7;
          controls.enabled = true; // orbit around the planet
          controls.update();
        }
      }
      return;
    }

    // On a Launch Star flight, chase you, looking at your middle.
    const dt = Math.min(delta, 0.05);
    const route = player.route;
    if (route) {
      const back = CHASE_BACK / route.getLength();
      route.getPointAt(Math.max(player.along - back, 0), want);
      want.addScaledVector(player.up, CHASE_UP);
      // The very first frame (the intro): start right there.
      if (first) {
        camera.position.copy(want);
        camera.up.copy(player.up);
        chase.current = 1;
      }
      chase.current = Math.min(chase.current + dt / CHASE_IN, 1);
      const keep = 1 - Math.exp(-CHASE * ramp(chase.current, 1) * dt);
      camera.position.lerp(want, keep);
      camera.up.lerp(player.up, keep).normalize();
      route.getPointAt(player.along, aim);
      camera.lookAt(aim);
      controls.target.copy(aim);
      settled.current = 0; // ease into following once you land
      lead.current.set(0, 0, 0);
      return;
    }
    chase.current = 0;

    // In the free view, OrbitControls moves the camera.
    if (useTravel.getState().view !== "follow") {
      lead.current.set(0, 0, 0);
      return;
    }

    // Follow you. After a flight, ease in: slow at first, full
    // speed once settled.
    settled.current = Math.min(settled.current + dt / SETTLE, 1);
    const ease = ramp(settled.current, 1);
    const swing = 1 - Math.exp(-SWING * ease * dt);
    const blend = 1 - Math.exp(-CATCH_UP * ease * dt);
    const pull = 1 - Math.exp(-PULL * dt);
    const { up } = player;

    // Where the camera is now: how far from you, how high up, and
    // which way along the ground.
    offset.subVectors(camera.position, player.position);
    const distance = offset.length();
    const sine = Math.min(Math.max(offset.dot(up) / distance, -1), 1);
    const height = Math.asin(sine);
    arm.copy(offset).addScaledVector(up, -offset.dot(up));

    // Where it should be: behind the way you're headed (your back,
    // unless S has turned you to walk toward the camera), swung
    // around by however far you've dragged.
    const look = drag.current;
    behind.copy(player.heading).negate();
    behind.applyAxisAngle(up, look.turn);
    // Talking to someone? Swing round over your shoulder, and back
    // again afterward.
    const { talkingTo } = useTravel.getState();
    if (talkingTo) talkedTo.current = talkingTo;
    const turnTo = talkingTo ? 1 : 0;
    const catchUp = 1 - Math.exp(-3 * dt);
    talk.current += (turnTo - talk.current) * catchUp;
    behind.applyAxisAngle(up, talk.current * TALK_SWING);

    // Is a tree or a building in the way of that view? Measured
    // from your chest, in the planet's space, where solids live.
    const planet = PLANETS.find((p) => p.id === currentPlanetId);
    const solids = planet ? solidsFor(planet) : [];
    center.set(...(planet?.position ?? [0, 0, 0]));
    aim.copy(player.position).addScaledVector(up, LOOK_UP);
    sightFrom.copy(aim).sub(center);
    const usual = PITCH + look.tilt;
    // Try the views to each side too, unless you're dragging.
    let best = 0;
    let bestScore = -Infinity;
    let open = 1; // how good the best view is: 1 is clear enough
    for (const turn of look.held ? [0] : SIDES) {
      side.copy(behind).applyAxisAngle(up, turn);
      sightTo.copy(player.position).sub(center);
      sightTo.addScaledVector(side, Math.cos(usual) * REACH);
      sightTo.addScaledVector(up, Math.sin(usual) * REACH);
      const clear = clearSight(solids, sightFrom, sightTo);
      const good = Math.min(clear / ENOUGH, 1);
      let score = good - Math.abs(turn) * PICKY;
      if (turn === dodge.current) score += STICKY;
      if (score > bestScore) {
        best = turn;
        bestScore = score;
        open = good;
      }
    }
    dodge.current = best;
    behind.applyAxisAngle(up, best);
    if (arm.lengthSq() < 1e-6) arm.copy(behind);
    arm.normalize();

    // Swing around you toward that spot, instead of cutting
    // straight across, which would pull the camera in close. The
    // angle is signed: + turns left, - turns right.
    cross.crossVectors(arm, behind);
    const angle = Math.atan2(cross.dot(up), arm.dot(behind));
    arm.applyAxisAngle(up, angle * (look.held ? 1 : swing));
    const reach = distance + (REACH - distance) * blend;
    const rise = (1 - open) * RISE;
    const pitch = height + (usual + rise - height) * blend;
    want.copy(player.position);
    want.addScaledVector(arm, Math.cos(pitch) * reach);
    want.addScaledVector(up, Math.sin(pitch) * reach);

    // Lift the spot out of any hill in the way.
    if (planet) {
      out.copy(want).sub(center);
      const seed = seedFrom(planet.id);
      const ground = groundRadius(out.toArray(), planet.radius, seed);
      const above = out.length();
      const lowest = ground + GROUND_GAP;
      if (above < lowest) {
        want.addScaledVector(out, (lowest - above) / above);
      }
      // Then come in closer if something is still in the way, so
      // the camera does not end up inside it. Look CLEARANCE past
      // the spot: then the camera stops that far short of it and
      // stays put, instead of touching it and bouncing back.
      const gap = aim.distanceTo(want);
      const past = (gap + CLEARANCE) / gap;
      sightTo.subVectors(want, aim).multiplyScalar(past);
      sightTo.add(sightFrom);
      const clear = clearSight(solids, sightFrom, sightTo);
      if (clear < 1) {
        // How far out from your chest it is clear, less CLEARANCE.
        const free = clear * (gap + CLEARANCE) - CLEARANCE;
        const keep = Math.max(free, CLOSEST) / gap;
        want.lerpVectors(aim, want, Math.min(keep, 1));
        const now = camera.position.distanceTo(aim);
        if (want.distanceTo(aim) < now) {
          want.lerpVectors(camera.position, want, pull);
        }
      }
    }

    // The spot moves with you, so the camera keeps up as you walk.
    camera.position.copy(want);
    // Just landed with a thud? Shake.
    const since = performance.now() / 1000 - player.thudAt;
    if (since < SHAKE_TIME && !REDUCE_MOTION) {
      const left = 1 - since / SHAKE_TIME;
      const amount = SHAKE * left * left;
      camera.position.addScaledVector(up, Math.sin(since * 70) * amount);
      side.crossVectors(up, behind).normalize();
      camera.position.addScaledVector(side, Math.sin(since * 53) * amount * 0.5);
    }
    // Screen-up turns to match the up under your feet.
    camera.up.lerp(up, blend).normalize();
    aim.copy(player.position).addScaledVector(up, LOOK_UP);
    // Running? Aim a little ahead, the way you're going: your speed
    // along your heading (it's below 0 when you back up).
    const forward = player.speed * player.facing.dot(player.heading);
    const pace = Math.min(Math.max(forward / LEAD_RUN, 0), 1);
    // The lead itself eases toward that, so it also swings round
    // gently when you turn, instead of whipping the view sideways.
    const leadTo = LEAD * pace ** 1.5 * (1 - talk.current);
    ahead.copy(player.heading).multiplyScalar(leadTo);
    lead.current.lerp(ahead, 1 - Math.exp(-LEAD_EASE * dt));
    // Keep it along the ground under you, as you walk round the
    // planet and "up" turns.
    lead.current.addScaledVector(up, -lead.current.dot(up));
    aim.add(lead.current);
    // In a talk, look partway over to their face.
    const them = NPCS.find((n) => n.id === talkedTo.current);
    if (them?.planet === currentPlanetId && talk.current > 0) {
      face.copy(feetOf(them)).add(center);
      face.addScaledVector(up, FACE);
      aim.lerp(face, talk.current * TALK_LOOK);
    }
    camera.lookAt(aim);
    // So a switch to the free view starts its turn from here.
    controls.target.copy(aim);
  });

  return null; // moves the camera; draws nothing
}
