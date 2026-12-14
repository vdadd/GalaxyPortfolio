import { create } from "zustand";

/**
 * The time of day, shared by everything that changes with it: the
 * sky, the light, the fog, the lamps, the water, the sounds.
 *
 * A whole day takes DAY_LENGTH seconds. Through it, `sky.phase` runs
 * from 0 to 1 and round again:
 *
 *   0.00 - 0.42  day
 *   0.42 - 0.52  sunset (dusk)
 *   0.52 - 0.90  night
 *   0.90 - 1.00  sunrise (dawn)
 *
 * Read the numbers from `sky` every frame (it is a plain object, so
 * reading it costs nothing). `useDaytime` is for React parts that
 * only need to know whether it's day or night, like a button label.
 */
export const DAY_LENGTH = 360;

const DUSK_START = 0.42;
const NIGHT_START = 0.52;
const DAWN_START = 0.9;
// A visitor arrives mid-morning, so the first look is the sunny one.
const ARRIVAL = 0.08;

// Skipping ahead with the button runs the clock this many times
// faster until it gets there: a quick time-lapse, not a cut.
const FAST_FORWARD = 40;

export const sky = {
  phase: ARRIVAL,
  // 0 in full day, 1 in full night, in between at dusk and dawn.
  night: 0,
  // How golden the light is: 1 at the height of sunset or sunrise,
  // 0 in full day and full night.
  dusk: 0,
  // How far the sun has sunk: 0 high in the sky, 1 down at the
  // horizon (and below, at night).
  sunDown: 0,
  // Seconds since the page opened, for twinkling and drifting.
  time: 0,
  // While skipping ahead: the phase to stop at.
  skipTo: null as number | null,
};

/** Smooth 0 to 1 as x goes from a to b. */
function smooth(a: number, b: number, x: number) {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}

/** Work out night, dusk and sunDown from a phase. */
export function lightAt(phase: number) {
  const p = ((phase % 1) + 1) % 1;
  // Into the night over the second half of sunset; out of it over
  // the first half of sunrise.
  const night =
    p < 0.7
      ? smooth(DUSK_START + 0.04, NIGHT_START + 0.02, p)
      : 1 - smooth(DAWN_START - 0.01, DAWN_START + 0.06, p);
  // Golden hour: rises into sunset and sunrise, fades either side.
  const sunset = smooth(DUSK_START - 0.06, DUSK_START + 0.04, p) * (1 - smooth(NIGHT_START - 0.02, NIGHT_START + 0.05, p));
  const sunrise = smooth(DAWN_START - 0.02, DAWN_START + 0.04, p) * (1 - smooth(DAWN_START + 0.05, 1.0, p));
  const dusk = Math.max(sunset, sunrise);
  // The sun sinks through sunset and climbs again at sunrise.
  const sunDown =
    p < 0.7 ? smooth(DUSK_START - 0.1, NIGHT_START, p) : 1 - smooth(DAWN_START - 0.01, 1.0, p);
  return { night, dusk, sunDown };
}

/** Day or night, for React: flips once each way per day. */
export const useDaytime = create<{ isNight: boolean }>(() => ({ isNight: false }));

/** Move the clock on by `delta` seconds. Called once a frame. */
export function tickSky(delta: number) {
  const dt = Math.min(delta, 0.1);
  sky.time += dt;
  let step = dt / DAY_LENGTH;
  if (sky.skipTo !== null) {
    step *= FAST_FORWARD;
    // Distance left to the stop, going forward round the day.
    const left = (sky.skipTo - sky.phase + 1) % 1;
    if (left <= step) {
      sky.phase = sky.skipTo;
      sky.skipTo = null;
      step = 0;
    }
  }
  sky.phase = (sky.phase + step) % 1;
  const { night, dusk, sunDown } = lightAt(sky.phase);
  sky.night = night;
  sky.dusk = dusk;
  sky.sunDown = sunDown;
  const isNight = night > 0.5;
  if (useDaytime.getState().isNight !== isNight) useDaytime.setState({ isNight });
}

/** Skip ahead, as a time-lapse, to the next night (or the next morning). */
export function skipDayNight() {
  const toNight = sky.night <= 0.5;
  sky.skipTo = toNight ? NIGHT_START + 0.08 : ARRIVAL;
}
