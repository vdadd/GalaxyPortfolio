import { Vector3 } from "three";
import { PLANETS, type Planet } from "../data/planets";
import { player, useTravel } from "../store";
import { MAP_HEIGHT, MAP_WIDTH, pathMapFor } from "./pathMap";
import { envelope, playNoise, soundOut } from "./sfx";
import { aroundPond, pondsFor, seedFrom } from "./terrain";

/**
 * Footsteps, made on the spot from filtered noise and short tones
 * (no sound files), and different for what's underfoot:
 *  - grass: a soft, muffled thud with a brush of leaves
 *  - stone (the cobbled paths, and anything solid you stand on):
 *    a crisp tap
 *  - water (wading in the shallows at a pond's edge): a splash
 * The walk animation calls footstep() each time a foot comes down
 * (see bodyMotion.ts), so the steps keep time with the legs.
 */

export type Surface = "grass" | "stone" | "water";

// Player sets this each frame: are you standing up on something
// solid (a rock, a step), not on the ground itself?
export const footing = { solid: false };

// How loud a step is at a full run, before each surface's own
// level. A walk is quieter, and a sprint a little louder.
const LOUD = 0.2;
// Within this many units of a pond's shore (or in it), you splash.
const SPLASH = 0.15;

// Counted, so you can check from the console that steps happen.
export const stepCount = { grass: 0, stone: 0, water: 0, skid: 0, land: 0 };

const local = new Vector3();
const dir = new Vector3();

/** The planet you're on now. */
function here(): Planet | undefined {
  const id = useTravel.getState().currentPlanetId;
  return PLANETS.find((p) => p.id === id);
}

/**
 * Is direction `d` (from the planet's middle) on a path? Looks it up
 * in the path map, which keeps, for every spot, how far it is from
 * the nearest path's edge (see pathMap.ts): below the middle value
 * is inside a path.
 */
function onPath(planet: Planet, d: Vector3) {
  const data = pathMapFor(planet).image.data as Uint8Array | null;
  if (!data) return false;
  // The same map layout as pathMap.ts: across is longitude, down is
  // latitude, from the north pole.
  const phi = Math.atan2(d.z, d.x);
  const theta = Math.acos(Math.min(Math.max(d.y, -1), 1));
  const x = Math.round(((phi + Math.PI) / (Math.PI * 2)) * MAP_WIDTH - 0.5);
  const y = Math.round((theta / Math.PI) * MAP_HEIGHT - 0.5);
  const column = ((x % MAP_WIDTH) + MAP_WIDTH) % MAP_WIDTH;
  const row = Math.min(Math.max(y, 0), MAP_HEIGHT - 1);
  const i = (row * MAP_WIDTH + column) * 4;
  // Green is paving, red dirt; 128 is the edge itself. Dirt sounds
  // soft, like grass, so only paving counts.
  return data[i + 1] < 130;
}

/** What's under your feet right now. */
export function surfaceUnder(): Surface {
  const planet = here();
  if (!planet) return "grass";
  local.copy(player.position).sub(dir.set(...planet.position));
  dir.copy(local).normalize();
  for (const pond of pondsFor(planet.radius, seedFrom(planet.id))) {
    const { out, shore } = aroundPond(pond, dir, planet.radius);
    if (out < shore + SPLASH) return "water";
  }
  if (footing.solid || onPath(planet, dir)) return "stone";
  return "grass";
}

/** A random number from `a` to `b`. */
const between = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * One step on `surface`, `level` loud, at `when` (audio time). Each
 * step is pitched and weighted a little differently from the last,
 * so a run doesn't sound like a machine.
 */
function step(
  a: AudioContext,
  out: AudioNode,
  surface: Surface,
  level: number,
  when: number,
) {
  const vary = between(0.88, 1.14);
  if (surface === "grass") {
    // The weight landing: a low, muffled thump.
    const muffle = a.createBiquadFilter();
    muffle.type = "lowpass";
    muffle.frequency.value = 650 * vary;
    muffle.Q.value = 0.6;
    muffle.connect(envelope(a, when, level, 0.012, 0.13)).connect(out);
    playNoise(a, muffle, when, 0.14);
    // Grass brushing the shoe: a soft, airy swish just after.
    const brush = a.createBiquadFilter();
    brush.type = "bandpass";
    brush.frequency.value = 3200 * vary;
    brush.Q.value = 0.7;
    const swish = envelope(a, when + 0.01, level * 0.22, 0.025, 0.1);
    brush.connect(swish).connect(out);
    playNoise(a, brush, when, 0.12);
  } else if (surface === "stone") {
    // The heel on stone: a short, crisp tap...
    const tap = a.createBiquadFilter();
    tap.type = "bandpass";
    tap.frequency.value = 2400 * vary;
    tap.Q.value = 1.4;
    tap.connect(envelope(a, when, level * 1.3, 0.002, 0.05)).connect(out);
    playNoise(a, tap, when, 0.06);
    // ...with a little knock of the stone itself...
    const knock = a.createOscillator();
    knock.type = "triangle";
    knock.frequency.setValueAtTime(between(520, 820), when);
    knock.frequency.exponentialRampToValueAtTime(300, when + 0.04);
    knock.connect(envelope(a, when, level * 0.25, 0.002, 0.04)).connect(out);
    knock.start(when);
    knock.stop(when + 0.05);
    // ...and the weight behind it, low and short.
    const heel = a.createBiquadFilter();
    heel.type = "lowpass";
    heel.frequency.value = 400;
    heel.connect(envelope(a, when, level * 0.6, 0.004, 0.07)).connect(out);
    playNoise(a, heel, when, 0.08);
  } else {
    // A splash: noise swept from bright to dull as it falls back...
    const water = a.createBiquadFilter();
    water.type = "bandpass";
    water.Q.value = 1.6;
    water.frequency.setValueAtTime(1900 * vary, when);
    water.frequency.exponentialRampToValueAtTime(500, when + 0.16);
    water.connect(envelope(a, when, level * 1.1, 0.01, 0.2)).connect(out);
    playNoise(a, water, when, 0.21);
    // ...and a bubble: a quick rising blip.
    const bubble = a.createOscillator();
    bubble.type = "sine";
    const at = when + between(0.03, 0.07);
    bubble.frequency.setValueAtTime(between(450, 700), at);
    bubble.frequency.exponentialRampToValueAtTime(between(1100, 1500), at + 0.05);
    bubble.connect(envelope(a, at, level * 0.18, 0.005, 0.06)).connect(out);
    bubble.start(at);
    bubble.stop(at + 0.07);
  }
}

/**
 * A foot comes down, `pace` of the way to a full run (0 to 1, more
 * when sprinting). Faster steps are louder.
 */
export function footstep(pace: number) {
  const sound = soundOut();
  if (!sound) return;
  const surface = surfaceUnder();
  stepCount[surface]++;
  const level = LOUD * (0.35 + 0.75 * Math.min(pace, 1.2) ** 1.5);
  step(sound.audio, sound.out, surface, level, sound.audio.currentTime);
}

/**
 * Landing from a jump: both feet, one just after the other, louder
 * the harder you came down (`hard` 0 to 1).
 */
export function landStep(hard: number) {
  const sound = soundOut();
  if (!sound) return;
  const surface = surfaceUnder();
  stepCount.land++;
  const level = LOUD * (0.7 + 0.6 * hard);
  const now = sound.audio.currentTime;
  step(sound.audio, sound.out, surface, level, now);
  step(sound.audio, sound.out, surface, level * 0.7, now + 0.035);
}

/**
 * Landing a long jump: a skid, your shoes scuffing along the ground
 * as you slide to a stop. Gritty on stone, softer on grass, a long
 * splash in water.
 */
export function skid() {
  const sound = soundOut();
  if (!sound) return;
  const { audio: a, out } = sound;
  const surface = surfaceUnder();
  stepCount.skid++;
  const now = a.currentTime;
  step(a, out, surface, LOUD * 1.1, now);
  const scuff = a.createBiquadFilter();
  scuff.type = "bandpass";
  const top = surface === "stone" ? 2600 : 1500;
  scuff.Q.value = surface === "stone" ? 1.1 : 0.7;
  scuff.frequency.setValueAtTime(top, now);
  scuff.frequency.exponentialRampToValueAtTime(top * 0.45, now + 0.32);
  const level = LOUD * (surface === "grass" ? 0.6 : 0.75);
  scuff.connect(envelope(a, now + 0.01, level, 0.03, 0.36)).connect(out);
  playNoise(a, scuff, now, 0.38);
}
