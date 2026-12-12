import {
  CatmullRomCurve3,
  Matrix4,
  Quaternion,
  Vector3,
  type Object3D,
} from "three";
import { STAR_FLOAT, type Planet } from "../data/planets";
import { LAUNCH_PAD } from "../data/solids";
import { pushClear } from "./flight";
import { standFacingView } from "./placement";

type Vec3 = [number, number, number];

// How fast you fly, on average, in units a second. Short hops
// still take FLY_MIN seconds, and long trips at most FLY_MAX.
const FLY_SPEED = 30;
const FLY_MIN = 2;
const FLY_MAX = 4;
// The flight in from the title screen is longer, so it gets longer.
const INTRO_MAX = 6;
// Leaving, you are pulled up into the star over RISE seconds. Then
// it winds up for WIND_UP seconds: it spins faster and faster with
// you in it, and draws back DRAW units, away from the way it will
// send you, like a stone in a slingshot. Then it lets go. You spin
// round WIND_TURNS times with it.
export const RISE = 0.6;
export const WIND_UP = 0.7;
export const DRAW = 0.8;
const WIND_TURNS = 1;
// Leaving, you shoot this far up and this far toward where you're
// going, before the arc between the planets.
const OUT_UP = 10;
const OUT_AHEAD = 6;
// Coming in, you swoop down from this far above the spot where you
// drop and this far behind it, so you land moving forward.
const IN_UP = 10;
const IN_BEHIND = 8;
// Between planets, the route arcs above the straight line by this
// share of the distance, and curves around any planet in the way.
// Near the ends, where you're meant to be close to a planet, it's
// left alone: not at all within KEEP units, fully from EASE_IN
// units on, and more and more in between, so there's no kink.
const ARC = 0.12;
const KEEP = 6;
const EASE_IN = 24;
// Smoothing the route: points this many units apart, smoothed this
// many times over. More rounds round the bends over longer spans.
const STEP = 2;
const SMOOTHING = 40;
// At the very start, you streak down from this far up and back,
// already LEAD units along, so the camera can start behind you.
const SKY_UP = 45;
const SKY_BACK = 30;
const LEAD = 9;
// You corkscrew this many whole turns on the way. Then, over the
// last LAND share of the flight, you flip forward, head over heels:
// from flying head first, round FLIP_EXTRA more whole turns, onto
// your feet, upright by FLIP_DONE of the way through it.
const TURNS = 3;
const LAND = 0.4;
const FLIP_EXTRA = 1;
const FLIP_DONE = 0.92;
// Your speed along the route: FAST_OUT times the average as you
// leave, and still ARRIVE times it as you come down, so you land
// moving instead of stopping in midair.
const FAST_OUT = 1.6;
const ARRIVE = 0.5;
// Your middle, this far up from your feet, is what follows the
// route.
const MIDDLE = 0.9;
// How hard "above you" is drawn back toward the sky's up while you
// fly, each second.
const LEVEL = 2;

/** Does this visitor ask for less motion? Then skip the flight. */
export const REDUCE_MOTION = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

export type Trip = {
  route: CatmullRomCurve3; // where your middle goes, world space
  seconds: number; // how long flying the route takes
  rise: number; // seconds rising into the star and winding up
  lead: number; // how far along the route you start, 0 to 1
  time: number; // seconds since it began
  from: Vector3; // your feet when it began, world space
  fromTurn: Quaternion; // how you stood then
  startUp: Vector3; // which way is up where you start and land
  endUp: Vector3;
  landTurn: Quaternion; // how you'll stand when you land
  launched: boolean; // out of the star yet?
  along: number; // how far along the route you are, 0 to 1
  // Which way is above you right now. In flight, it's square to
  // the way you're flying.
  up: Vector3;
};

// 0 below 0, 1 above 1, an S-shaped ramp in between.
const smooth = (x: number) => {
  const t = Math.min(Math.max(x, 0), 1);
  return t * t * (3 - 2 * t);
};

// Reused every frame.
const side = new Vector3();
const front = new Vector3();
const ahead = new Vector3();
const middle = new Vector3();
const bodyUp = new Vector3();
const sky = new Vector3();
const pushed = new Vector3();
const basis = new Matrix4();
const flying = new Quaternion();
const flipping = new Quaternion();
const landSide = new Vector3();

/** Turn `out` to stand along `up`, with your front along `front`. */
function stand(up: Vector3, front: Vector3, out: Quaternion) {
  side.crossVectors(up, front);
  basis.makeBasis(side, up, front);
  return out.setFromRotationMatrix(basis);
}

/**
 * Turn `out` to fly head first along `ahead`, belly toward the
 * ground (away from `up`), rolled `spin` radians around `ahead`.
 */
function headFirst(
  ahead: Vector3,
  up: Vector3,
  spin: number,
  out: Quaternion,
) {
  // Take the part of `up` along `ahead` away, and point the rest
  // down: that's where your belly faces.
  front.copy(up).addScaledVector(ahead, -up.dot(ahead)).negate();
  front.normalize().applyAxisAngle(ahead, spin);
  return stand(ahead, front, out);
}

/**
 * How wound up a Launch Star is, `time` seconds after you start to
 * rise into it: 0 until it starts winding up, 1 as it lets go.
 */
export function windUp(time: number) {
  return Math.min(Math.max((time - RISE) / WIND_UP, 0), 1);
}

/**
 * The middle of the Launch Star at `direction` on `planet`, and its
 * up, world space.
 */
function starOf(planet: Planet, direction: Vec3) {
  const spot = standFacingView(planet, direction, LAUNCH_PAD.radius);
  const up = new Vector3(...direction).normalize();
  const center = new Vector3(...planet.position)
    .add(spot.position)
    .addScaledVector(up, LAUNCH_PAD.top + STAR_FLOAT);
  return { center, up };
}

/**
 * A smooth route for your middle through `stops` that misses every
 * planet. Cleared twice, since the new spline's rounding can cut
 * back in (like the camera's routes), then smoothed, then cleared
 * once more, since smoothing pulls the bends in a little.
 */
function routeThrough(stops: Vector3[]) {
  const path = new CatmullRomCurve3(stops, false, "centripetal");
  return cleared(smoothed(cleared(cleared(path))));
}

/**
 * Slide points every 3 units along `path` around any planet in the
 * way (less and less near the ends), and join them up again.
 */
function cleared(path: CatmullRomCurve3) {
  const length = path.getLength();
  const count = Math.max(2, Math.ceil(length / 3));
  const points: Vector3[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const point = path.getPointAt(t);
    // How far this point is from the nearer end.
    const fromEnd = Math.min(t, 1 - t) * length;
    pushed.copy(point);
    pushClear(pushed, path.getTangentAt(t));
    const share = smooth((fromEnd - KEEP) / (EASE_IN - KEEP));
    points.push(point.lerp(pushed, share));
  }
  return new CatmullRomCurve3(points, false, "centripetal");
}

/**
 * Round off the bends of `path`: take points every STEP units, and
 * SMOOTHING times over, move each a little toward the middle of its
 * two neighbors. A sharp corner spreads out into a gentle curve.
 * The two ends stay put.
 */
function smoothed(path: CatmullRomCurve3) {
  const count = Math.max(2, Math.ceil(path.getLength() / STEP));
  const points = path.getSpacedPoints(count);
  const between = new Vector3();
  for (let round = 0; round < SMOOTHING; round++) {
    for (let i = 1; i < points.length - 1; i++) {
      between.addVectors(points[i - 1], points[i + 1]).divideScalar(2);
      points[i].lerp(between, 0.5);
    }
  }
  return new CatmullRomCurve3(points, false, "centripetal");
}

/**
 * Plan a flight to planet `to`, landing with your feet at `landAt`
 * (from its center), facing `landFacing`. You start where `model`
 * is: next to the Launch Star at `leaving.star` on `leaving.planet`,
 * or, with nowhere to leave, high in the sky (the intro). Given
 * `from`, the intro starts there instead (just behind the camera,
 * so you fly in past it).
 */
export function planTrip(
  leaving: { planet: Planet; star: Vec3 } | null,
  model: Object3D,
  to: Planet,
  landAt: Vector3,
  landFacing: Vector3,
  from?: Vector3,
): Trip {
  const endUp = landAt.clone().normalize();
  const end = new Vector3(...to.position)
    .add(landAt)
    .addScaledVector(endUp, MIDDLE);
  const into = end
    .clone()
    .addScaledVector(endUp, IN_UP)
    .addScaledVector(landFacing, -IN_BEHIND);

  let route: CatmullRomCurve3;
  let startUp: Vector3;
  if (leaving) {
    const star = starOf(leaving.planet, leaving.star);
    // Along the ground under the star, toward where you're going.
    const toward = end.clone().sub(star.center);
    toward.addScaledVector(star.up, -toward.dot(star.up)).normalize();
    const out = star.center
      .clone()
      .addScaledVector(star.up, OUT_UP)
      .addScaledVector(toward, OUT_AHEAD);
    // Halfway between, lifted, so the route arcs.
    const lift = out.distanceTo(into) * ARC;
    const over = out.clone().lerp(into, 0.5);
    over.addScaledVector(star.up.clone().add(endUp).normalize(), lift);
    route = routeThrough([star.center, out, over, into, end]);
    startUp = star.up;
  } else {
    const sky = end
      .clone()
      .addScaledVector(endUp, SKY_UP)
      .addScaledVector(landFacing, -SKY_BACK);
    route = routeThrough(from ? [from, sky, into, end] : [sky, into, end]);
    startUp = endUp.clone();
  }

  const length = route.getLength();
  const lead = leaving || from ? 0 : LEAD / length;
  const seconds = (length * (1 - lead)) / FLY_SPEED;
  return {
    route,
    seconds: Math.min(Math.max(seconds, FLY_MIN), from ? INTRO_MAX : FLY_MAX),
    rise: leaving ? RISE + WIND_UP : 0,
    lead,
    time: 0,
    from: model.position.clone(),
    fromTurn: model.quaternion.clone(),
    startUp,
    endUp,
    landTurn: stand(endUp, landFacing, new Quaternion()),
    launched: !leaving,
    along: lead,
    up: startUp.clone(),
  };
}

/**
 * Move `model` `dt` seconds further along `trip`: pulled up into
 * the star, then flying head first, corkscrewing, and turning feet
 * first to land. Returns false once you've arrived.
 */
export function flyTrip(trip: Trip, dt: number, model: Object3D) {
  trip.time += dt;
  const { route } = trip;

  if (trip.time < trip.rise) {
    // Pulled up into the star, tipping over to fly head first.
    const r = smooth(trip.time / RISE);
    // Then it winds up: you spin round with it, faster and faster,
    // and it draws you back.
    const wound = windUp(trip.time);
    const spin = WIND_TURNS * 2 * Math.PI * wound * wound;
    route.getTangentAt(0, ahead);
    headFirst(ahead, trip.startUp, spin, flying);
    model.quaternion.slerpQuaternions(trip.fromTurn, flying, r);
    route.getPointAt(0, middle);
    middle.addScaledVector(ahead, -MIDDLE - DRAW * smooth(wound));
    model.position.lerpVectors(trip.from, middle, r);
    return true;
  }
  trip.launched = true;

  const u = Math.min((trip.time - trip.rise) / trip.seconds, 1);
  // Fast out of the star, slowing as you come in, but still moving
  // as you land: a curve starting at speed FAST_OUT, ending at ARRIVE.
  const eased =
    (FAST_OUT + ARRIVE - 2) * u ** 3 +
    (3 - 2 * FAST_OUT - ARRIVE) * u ** 2 +
    FAST_OUT * u;
  trip.along = trip.lead + (1 - trip.lead) * eased;
  route.getPointAt(trip.along, middle);
  route.getTangentAt(trip.along, ahead);
  // Above you: carried on from last frame and squared up to the
  // way you fly now, so it turns smoothly even when you dive
  // straight down. And drawn a little toward the sky's up, so it
  // doesn't drift.
  sky.lerpVectors(trip.startUp, trip.endUp, trip.along).normalize();
  trip.up.addScaledVector(sky, LEVEL * dt);
  trip.up.addScaledVector(ahead, -trip.up.dot(ahead)).normalize();

  // Corkscrew whole turns, done by the time you start to land, so
  // you come out of them belly down. Out of a star you are spinning
  // already, so it starts fast and slows down. From the sky, it
  // speeds up first.
  const x = Math.min(u / (1 - LAND), 1);
  const turned = trip.rise > 0 ? 1 - (1 - x) ** 2 : smooth(x);
  const spin = TURNS * 2 * Math.PI * turned;
  headFirst(ahead, trip.up, spin, flying);
  // Then flip forward onto your feet. Turned round the side of how
  // you'll stand: a quarter turn from standing is flying head first,
  // belly down. From there, keep going the same way, head down,
  // then back, then up, plus FLIP_EXTRA whole turns.
  const flip = (u - (1 - LAND)) / LAND;
  if (flip <= 0) {
    model.quaternion.copy(flying);
  } else {
    const done = smooth(Math.min(flip / FLIP_DONE, 1));
    const angle = (Math.PI / 2) * (1 + done * (3 + 4 * FLIP_EXTRA));
    landSide.set(1, 0, 0).applyQuaternion(trip.landTurn);
    flipping.setFromAxisAngle(landSide, angle).multiply(trip.landTurn);
    // Ease out of flying into the flip, so there's no snap.
    const into = smooth(Math.min(flip / 0.3, 1));
    model.quaternion.slerpQuaternions(flying, flipping, into);
  }
  // Your feet are MIDDLE below your middle, whichever way you're
  // turned.
  bodyUp.set(0, 1, 0).applyQuaternion(model.quaternion);
  model.position.copy(middle).addScaledVector(bodyUp, -MIDDLE);
  return u < 1;
}
