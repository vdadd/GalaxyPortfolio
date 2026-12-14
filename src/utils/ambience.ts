import { Vector3 } from "three";
import { PLANETS } from "../data/planets";
import { player, useTravel } from "../store";
import { sky } from "./dayNight";
import { forestDepth } from "./forest";
import { envelope, noiseBuffer, soundOut } from "./sfx";
import { seedFrom } from "./terrain";

/**
 * The sound of being outdoors, made on the spot (no sound files):
 *  - a soft bed of wind, swelling and easing off slowly
 *  - leaves rustling in it, more in the woods
 *  - now and then a bird, singing from somewhere off to one side;
 *    deep in the woods, many more of them
 *  - at night (see dayNight.ts) the birds go quiet, the wind calms,
 *    and crickets chirp all round instead, with now and then the
 *    soft hoot of an owl
 * It stays silent on the title screen and fades in once you press
 * start. Kept very quiet: it's there to be felt more than heard.
 * Call updateAmbience every frame (Soundscape does).
 */

// The whole soundscape's volume, at its loudest.
const LEVEL = 0.7;
// Fading in after you press start takes about three times this.
const FADE_IN = 1.5;
// The wind bed: how loud, how muffled at its calmest and how much
// brighter at the top of a swell.
const WIND = 0.2;
const WIND_LOW = 260;
const WIND_RISE = 420;
// The rustle of leaves: loudest deep in the woods at a gust's peak.
const LEAVES = 0.045;
// Seconds between birds, out in the open and deep in the woods
// (each wait is a random amount around these).
const BIRDS_OPEN = 12;
const BIRDS_WOODS = 4;
// How loud a bird is, close by.
const BIRD = 0.05;
// How often to check how deep in the woods you are, in seconds.
const LOOK = 0.25;
// At night the wind drops to this share of its daytime strength.
const NIGHT_WIND = 0.7;
// How loud one cricket's chirp is. They chirp steadily, so softer
// than a bird, which only sings now and then.
const CRICKET = 0.014;
// The crickets round you: each its own pitch (Hz), seconds between
// chirps, pulses per chirp, and where it sits left to right. One is
// a tree cricket, trilling in long runs of pulses instead.
const CRICKETS = [
  { pitch: 4300, every: 0.62, pulses: 3, pan: -0.7 },
  { pitch: 4950, every: 0.47, pulses: 2, pan: 0.55 },
  { pitch: 3900, every: 0.9, pulses: 4, pan: 0.15 },
  { pitch: 5400, every: 2.6, pulses: 14, pan: -0.25 },
];
// Seconds between owl hoots, roughly; and how loud.
const OWL_EVERY = 40;
const OWL = 0.03;

type Bed = {
  audio: AudioContext;
  level: GainNode; // the whole soundscape
  fadingTo: number; // the volume it's fading to
  wind: GainNode;
  windTone: BiquadFilterNode;
  windTone2: BiquadFilterNode;
  leaves: GainNode;
  sources: AudioBufferSourceNode[];
  crickets: Cricket[];
};

// One cricket: where its chirps go (already placed left or right),
// and when its next chirp is due, in the audio clock's seconds.
type Cricket = {
  input: AudioNode;
  pitch: number;
  every: number;
  pulses: number;
  next: number;
};

let bed: Bed | null = null;
let clock = 0; // seconds the soundscape has run
let woods = 0; // 0 in the open to 1 deep in the woods, smoothed
let woodsWant = 0;
let looked = 0; // when we last checked
let birdWait = 4; // seconds until the next bird
let owlWait = 15; // seconds until the next owl, at night
const dir = new Vector3();
const center = new Vector3();
let tuned = 0; // when we last turned the knobs

// Counted, so you can check from the console that it's working.
export const ambienceStats = { birds: 0, crickets: 0, owls: 0, woods: 0, level: 0 };

/** A random number from `a` to `b`. */
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** Endless noise, looped, through `to`. */
function loop(a: AudioContext, to: AudioNode) {
  const source = a.createBufferSource();
  source.buffer = noiseBuffer(a);
  source.loop = true;
  source.connect(to);
  source.start(a.currentTime, Math.random() * 3);
  return source;
}

/** Set up the wind and the leaves, playing but silent. */
function makeBed(a: AudioContext, out: AudioNode): Bed {
  const level = a.createGain();
  level.gain.value = 0;
  level.connect(out);

  // Wind: noise muffled twice over, so only the low roar is left.
  const windTone = a.createBiquadFilter();
  windTone.type = "lowpass";
  windTone.frequency.value = WIND_LOW;
  windTone.Q.value = 0.9;
  const windTone2 = a.createBiquadFilter();
  windTone2.type = "lowpass";
  windTone2.frequency.value = WIND_LOW * 1.6;
  const wind = a.createGain();
  wind.gain.value = 0;
  windTone.connect(windTone2).connect(wind).connect(level);

  // Leaves: a band of hiss higher up, like a breeze in the trees.
  const leafTone = a.createBiquadFilter();
  leafTone.type = "bandpass";
  leafTone.frequency.value = 2600;
  leafTone.Q.value = 0.6;
  const soften = a.createBiquadFilter();
  soften.type = "highshelf";
  soften.frequency.value = 5000;
  soften.gain.value = -12;
  const leaves = a.createGain();
  leaves.gain.value = 0;
  leafTone.connect(soften).connect(leaves).connect(level);

  const sources = [loop(a, windTone), loop(a, leafTone)];

  // Crickets: each one set to its own side, a little muffled, as if
  // in the grass a few steps away.
  const crickets = CRICKETS.map((c) => {
    const pan = a.createStereoPanner();
    pan.pan.value = c.pan;
    const air = a.createBiquadFilter();
    air.type = "lowpass";
    air.frequency.value = 7000;
    air.connect(pan).connect(level);
    return { input: air, pitch: c.pitch, every: c.every, pulses: c.pulses, next: a.currentTime + Math.random() };
  });
  return {
    audio: a, level, fadingTo: 0, wind, windTone, windTone2, leaves, sources, crickets,
  };
}

/** Stop the wind and leaves for good. */
function stopBed() {
  if (!bed) return;
  for (const s of bed.sources) {
    try {
      s.stop();
    } catch {
      // Already stopped.
    }
  }
  bed.level.disconnect();
  bed = null;
}

// While editing, Vite swaps this file for a new copy: stop the old
// copy's wind so the two don't play over each other.
if (import.meta.hot) import.meta.hot.dispose(stopBed);

/**
 * How gusty the wind is at time `t`, 0 to 1: a few slow waves added
 * up, so the swells come and go irregularly, tens of seconds apart.
 */
function gust(t: number) {
  const wave =
    0.5 * Math.sin(t * 0.11) +
    0.3 * Math.sin(t * 0.067 + 1.3) +
    0.2 * Math.sin(t * 0.23 + 4.1);
  return 0.5 + 0.5 * wave;
}

/**
 * One little chirp: a pure tone sliding from `from` to `to` Hz over
 * `length` seconds, starting at `when`.
 */
function chirp(
  a: AudioContext,
  out: AudioNode,
  when: number,
  from: number,
  to: number,
  length: number,
  level: number,
) {
  const tone = a.createOscillator();
  tone.type = "sine";
  tone.frequency.setValueAtTime(from, when);
  tone.frequency.exponentialRampToValueAtTime(to, when + length);
  tone.connect(envelope(a, when, level, Math.min(0.012, length / 4), length)).connect(out);
  tone.start(when);
  tone.stop(when + length + 0.02);
}

/**
 * A bird sings once, somewhere around you: off to a random side
 * (panned left or right), near or far (farther is quieter and more
 * muffled). There are a few kinds of song, each sung a little
 * higher or lower by each bird.
 */
function sing(a: AudioContext, out: AudioNode, when: number) {
  const pan = a.createStereoPanner();
  pan.pan.value = between(-0.85, 0.85);
  const far = Math.random();
  const air = a.createBiquadFilter();
  air.type = "lowpass";
  air.frequency.value = 9000 - far * 5000;
  air.connect(pan).connect(out);
  const level = BIRD * (1 - 0.65 * far);
  const pitch = between(0.85, 1.18);
  const kind = Math.floor(Math.random() * 4);
  if (kind === 0) {
    // Tweets: a few quick rising notes.
    const notes = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < notes; i++) {
      const at = when + i * 0.13;
      chirp(a, air, at, 2900 * pitch, 4300 * pitch, 0.07, level);
    }
  } else if (kind === 1) {
    // "Cheer, cheer": falling slurs.
    const notes = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < notes; i++) {
      const at = when + i * 0.2;
      chirp(a, air, at, 4600 * pitch, 2500 * pitch, 0.12, level);
    }
  } else if (kind === 2) {
    // A trill: one note, warbling fast.
    const tone = a.createOscillator();
    tone.type = "sine";
    tone.frequency.value = 3800 * pitch;
    const warble = a.createOscillator();
    warble.frequency.value = between(22, 30);
    const depth = a.createGain();
    depth.gain.value = 320 * pitch;
    warble.connect(depth).connect(tone.frequency);
    const length = between(0.35, 0.6);
    tone.connect(envelope(a, when, level * 0.8, 0.03, length)).connect(air);
    tone.start(when);
    warble.start(when);
    tone.stop(when + length + 0.02);
    warble.stop(when + length + 0.02);
  } else {
    // A two-note whistle, high then lower: "fee-bee".
    chirp(a, air, when, 3950 * pitch, 3850 * pitch, 0.28, level * 0.7);
    chirp(a, air, when + 0.36, 3300 * pitch, 3250 * pitch, 0.32, level * 0.6);
  }
}

/**
 * Keep the soundscape going: fade it in or out, swell the wind,
 * and send the birds. `dt` is the seconds since the last frame.
 */
export function updateAmbience(dt: number) {
  const sound = soundOut();
  // No sound right now (before the first key press, muted, or the
  // tab hidden). Muting fades the master out, which the wind is
  // plugged into, so there's nothing to do here.
  if (!sound) return;
  const { audio: a, out } = sound;
  if (bed?.audio !== a) {
    stopBed();
    bed = makeBed(a, out);
  }
  const b = bed;
  const { started, flying } = useTravel.getState();
  const now = a.currentTime;
  clock += Math.min(dt, 0.1);

  // Silent on the title screen; fade in once you've pressed start.
  const want = started ? LEVEL : 0;
  if (b.fadingTo !== want) {
    b.fadingTo = want;
    b.level.gain.setTargetAtTime(want, now, FADE_IN);
  }
  ambienceStats.level = b.level.gain.value;
  if (!started) return;

  // How deep in the woods are you? Checked a few times a second;
  // in flight, between planets, you're in the open sky.
  if (clock - looked > LOOK) {
    looked = clock;
    const id = useTravel.getState().currentPlanetId;
    const planet = PLANETS.find((p) => p.id === id);
    if (planet && !flying) {
      center.set(...planet.position);
      dir.copy(player.position).sub(center).normalize();
      woodsWant = forestDepth(dir, planet.radius, seedFrom(planet.id));
    } else {
      woodsWant = 0;
    }
  }
  woods += (woodsWant - woods) * (1 - Math.exp(-0.8 * dt));
  ambienceStats.woods = woods;

  // The wind swells and eases, and gets brighter as it swells. The
  // trees break it up a little, so it's a touch softer in the woods,
  // but there the leaves rustle more. The knobs glide, so turning
  // them ten times a second is plenty.
  if (clock - tuned >= 0.1) {
    tuned = clock;
    tune(b, now, flying);
  }
  birds(a, b, dt, flying);
  crickets(a, b, flying);
  owls(a, b, dt, flying);
}

/** Turn the wind and leaves up or down for this moment. */
function tune(b: Bed, now: number, flying: boolean) {
  const g = gust(clock);
  // Calmer at night: quieter, and a little lower.
  const calm = 1 - (1 - NIGHT_WIND) * sky.night;
  const wind = WIND * (0.45 + 0.55 * g) * (1 - 0.25 * woods) * calm;
  const tone = (WIND_LOW + WIND_RISE * g) * (0.85 + 0.15 * calm);
  b.wind.gain.setTargetAtTime(wind, now, 0.4);
  b.windTone.frequency.setTargetAtTime(tone, now, 0.4);
  b.windTone2.frequency.setTargetAtTime(tone * 1.6, now, 0.4);
  const rustle = LEAVES * (0.2 + 0.8 * woods) * g * g * calm;
  b.leaves.gain.setTargetAtTime(flying ? 0 : rustle, now, 0.4);
}

/**
 * Birds: now and then in the open, often in the woods. None in
 * flight. Sometimes another bird answers from elsewhere. As night
 * falls, fewer and fewer of them sing, and none at all at night.
 */
function birds(a: AudioContext, b: Bed, dt: number, flying: boolean) {
  if (flying) return;
  birdWait -= dt;
  if (birdWait <= 0 && Math.random() >= sky.night) {
    const now = a.currentTime;
    sing(a, b.level, now + 0.02);
    ambienceStats.birds++;
    if (Math.random() < 0.2 + 0.3 * woods) {
      sing(a, b.level, now + between(0.8, 1.6));
      ambienceStats.birds++;
    }
  }
  if (birdWait <= 0) {
    const wait = BIRDS_OPEN + (BIRDS_WOODS - BIRDS_OPEN) * woods;
    birdWait = wait * between(0.6, 1.4);
  }
}

/**
 * One cricket's chirp at `when`: a few very short, high pulses in
 * quick succession ("tri-tri-trit"), all from one tone switched on
 * and off, so a chirp costs only two sound nodes.
 */
function chirrup(a: AudioContext, c: Cricket, when: number, level: number) {
  const tone = a.createOscillator();
  tone.type = "sine";
  // Each chirp a hair higher or lower, as real ones are.
  tone.frequency.value = c.pitch * between(0.985, 1.015);
  const gate = a.createGain();
  gate.gain.value = 0;
  gate.gain.setValueAtTime(0, when);
  // Trills pulse faster than chirps.
  const gap = c.pulses > 6 ? 0.032 : 0.05;
  const pulse = c.pulses > 6 ? 0.016 : 0.022;
  for (let i = 0; i < c.pulses; i++) {
    const at = when + i * gap;
    // Trills swell in and fade out across their run.
    const swell = c.pulses > 6 ? Math.sin(((i + 0.5) / c.pulses) * Math.PI) : 1;
    gate.gain.setTargetAtTime(level * swell, at, 0.003);
    gate.gain.setTargetAtTime(0, at + pulse, 0.004);
  }
  const end = when + c.pulses * gap + 0.05;
  tone.connect(gate).connect(c.input);
  tone.start(when);
  tone.stop(end);
}

/**
 * Crickets at night, each chirping in its own steady rhythm from its
 * own side, resting now and then. Fading in as night falls; none by
 * day or in flight. Chirps are set up a moment ahead of time, so
 * the rhythm stays even whatever the frame rate.
 */
function crickets(a: AudioContext, b: Bed, flying: boolean) {
  const now = a.currentTime;
  // Loud only once it's properly dark.
  const dark = Math.min(Math.max((sky.night - 0.35) / 0.5, 0), 1);
  const level = flying ? 0 : CRICKET * dark;
  for (const c of b.crickets) {
    // Fallen behind (the tab was hidden, say)? Start again from now.
    if (c.next < now) c.next = now + between(0.05, c.every);
    while (c.next < now + 0.25) {
      if (level > 0.0005) {
        chirrup(a, c, c.next, level * between(0.7, 1));
        ambienceStats.crickets++;
      }
      // Steady, but not like a metronome; and now and then a rest.
      c.next += c.every * between(0.9, 1.1);
      if (Math.random() < 0.05) c.next += between(2, 6);
    }
  }
}

/**
 * Now and then, deep in the night, an owl: a soft low "hoo... hoo-hoo"
 * from somewhere off to one side, farther off out in the open.
 */
function owls(a: AudioContext, b: Bed, dt: number, flying: boolean) {
  if (flying || sky.night < 0.8) return;
  owlWait -= dt;
  if (owlWait > 0) return;
  owlWait = OWL_EVERY * between(0.6, 1.5);
  const when = a.currentTime + 0.05;
  const pan = a.createStereoPanner();
  pan.pan.value = between(-0.8, 0.8);
  const air = a.createBiquadFilter();
  air.type = "lowpass";
  air.frequency.value = 900;
  air.connect(pan).connect(b.level);
  const level = OWL * (0.6 + 0.4 * woods);
  const pitch = between(0.9, 1.1);
  // One long hoot, then two shorter ones a beat later.
  const hoots = [
    [0, 0.55],
    [0.85, 0.22],
    [1.15, 0.4],
  ];
  for (const [at, length] of hoots) {
    const tone = a.createOscillator();
    tone.type = "sine";
    tone.frequency.setValueAtTime(400 * pitch, when + at);
    tone.frequency.exponentialRampToValueAtTime(340 * pitch, when + at + length);
    tone.connect(envelope(a, when + at, level, 0.07, length)).connect(air);
    tone.start(when + at);
    tone.stop(when + at + length + 0.02);
  }
  ambienceStats.owls++;
}
