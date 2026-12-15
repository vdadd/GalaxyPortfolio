import { useTravel } from "../store";

// Every sound in the game (the thud, footsteps, the wind and the
// birds) goes through one AudioContext and one master volume knob,
// so muting turns all of it down at once.
//
// The context is made on the visitor's first key press, click or
// tap: browsers only let a page make sound after one of those.
let audio: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;

// Muting or unmuting fades the master over about this many seconds
// (three times this "time constant"), quick but without a click.
const MUTE_FADE = 0.04;

/**
 * How loud the master should be. The slider's 0 to 1 is squared, so
 * it feels even to the ear: halfway along sounds about half as loud.
 */
function loudness() {
  const { muted, volume } = useTravel.getState();
  return muted ? 0 : volume * volume;
}

/** Make the context and its master volume, the first time. */
function make() {
  if (audio) return audio;
  if (typeof AudioContext === "undefined") return null;
  audio = new AudioContext();
  master = audio.createGain();
  master.gain.value = loudness();
  master.connect(audio.destination);
  return audio;
}

/** The visitor did something: sound can start now. */
function unlock() {
  const a = make();
  if (a && a.state === "suspended" && !document.hidden) void a.resume();
}

/** Hidden tab: pause every sound. Back again: carry on. */
function onVisibility() {
  if (!audio) return;
  if (document.hidden) void audio.suspend();
  else void audio.resume();
}

const GESTURES = ["pointerdown", "keydown", "touchend"] as const;
if (typeof window !== "undefined") {
  for (const g of GESTURES) window.addEventListener(g, unlock, true);
  document.addEventListener("visibilitychange", onVisibility);
}

// Muting fades everything out; unmuting fades it back in. Moving the
// volume slider glides there the same way.
const unsubscribe = useTravel.subscribe((state, before) => {
  if (state.muted === before.muted && state.volume === before.volume) return;
  if (!audio || !master) return;
  const now = audio.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  master.gain.setTargetAtTime(loudness(), now, MUTE_FADE);
});

// While editing, Vite swaps this file for a new copy: close the old
// context so its sounds don't keep playing underneath the new one.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    for (const g of GESTURES) window.removeEventListener(g, unlock, true);
    document.removeEventListener("visibilitychange", onVisibility);
    unsubscribe();
    void audio?.close();
  });
}

/**
 * The shared context and the master volume to plug sounds into, or
 * null when there's no sound to make: before the visitor has
 * pressed anything, while muted, or while the tab is hidden.
 */
export function soundOut() {
  if (!audio || !master) return null;
  if (loudness() === 0) return null;
  if (audio.state !== "running") {
    // Not woken up yet? Try again (it takes a moment).
    if (audio.state === "suspended" && !document.hidden) void audio.resume();
    return null;
  }
  return { audio, out: master };
}

/**
 * Four seconds of white noise, made once and shared: the raw
 * material of footsteps, scuffs and wind. Each sound plays a bit of
 * it from a random spot, through filters that shape it.
 */
export function noiseBuffer(a: AudioContext) {
  if (noise && noise.sampleRate === a.sampleRate) return noise;
  const length = Math.floor(a.sampleRate * 4);
  noise = a.createBuffer(1, length, a.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return noise;
}

/**
 * Play noise from a random spot in the shared buffer, starting at
 * `when` for `seconds`, into `to`.
 */
export function playNoise(
  a: AudioContext,
  to: AudioNode,
  when: number,
  seconds: number,
) {
  const source = a.createBufferSource();
  source.buffer = noiseBuffer(a);
  source.connect(to);
  source.start(when, Math.random() * 3.5, seconds);
  return source;
}

/**
 * A gain that rises from silence to `level` over `attack` seconds
 * from `when`, then dies away to silence by `when + length`.
 */
export function envelope(
  a: AudioContext,
  when: number,
  level: number,
  attack: number,
  length: number,
) {
  const gain = a.createGain();
  // Silent until `when` too, not just from it: a sound may start
  // playing into it a moment early.
  gain.gain.value = 0.0001;
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(Math.max(level, 0.0002), when + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + length);
  return gain;
}

/**
 * A heavy, low thump, for landing on a planet. Made on the spot from
 * a falling tone and a short burst of muffled noise, so there's no
 * sound file. Quiet when muted.
 */
export function thud() {
  const sound = soundOut();
  if (!sound) return;
  const { audio: a } = sound;
  const now = a.currentTime;
  const out = a.createGain();
  out.gain.value = 0.55;
  out.connect(sound.out);

  // The boom: a low tone dropping fast, dying away.
  const tone = a.createOscillator();
  tone.type = "sine";
  tone.frequency.setValueAtTime(150, now);
  tone.frequency.exponentialRampToValueAtTime(42, now + 0.25);
  const toneLevel = envelope(a, now, 1, 0.006, 0.4);
  tone.connect(toneLevel).connect(out);
  tone.start(now);
  tone.stop(now + 0.42);

  // The scuff: a moment of muffled noise.
  const muffle = a.createBiquadFilter();
  muffle.type = "lowpass";
  muffle.frequency.value = 500;
  const noiseLevel = a.createGain();
  noiseLevel.gain.setValueAtTime(0.5, now);
  noiseLevel.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
  muffle.connect(noiseLevel).connect(out);
  playNoise(a, muffle, now, 0.18);
}

/**
 * One note: an oscillator of `type` at `freq` Hz (gliding to
 * `glide` Hz if given), shaped by an envelope, into `to`.
 */
function note(
  a: AudioContext,
  to: AudioNode,
  freq: number,
  when: number,
  length: number,
  level: number,
  type: OscillatorType = "sine",
  glide?: number,
  attack = 0.008,
) {
  const osc = a.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  if (glide) osc.frequency.exponentialRampToValueAtTime(glide, when + length * 0.8);
  const level_ = envelope(a, when, level, attack, length);
  osc.connect(level_).connect(to);
  osc.start(when);
  osc.stop(when + length + 0.02);
}

/** A little gain stage into the master, so each sound sets its own level. */
function voice(level: number) {
  const sound = soundOut();
  if (!sound) return null;
  const gain = sound.audio.createGain();
  gain.gain.value = level;
  gain.connect(sound.out);
  return { a: sound.audio, out: gain, now: sound.audio.currentTime };
}

/**
 * A springy "boing" as you leave the ground. Each jump of a triple
 * jump rises higher: `stage` is 1, 2 or 3. The third adds a sparkle.
 */
export function jumpSound(stage: number) {
  const v = voice(0.16);
  if (!v) return;
  const { a, out, now } = v;
  const base = [330, 415, 523][Math.min(Math.max(stage, 1), 3) - 1];
  note(a, out, base, now, 0.16, 0.8, "triangle", base * 1.9);
  // A soft puff of air under the feet.
  const hiss = a.createBiquadFilter();
  hiss.type = "bandpass";
  hiss.frequency.value = 1800;
  const puff = envelope(a, now, 0.25, 0.005, 0.1);
  hiss.connect(puff).connect(out);
  playNoise(a, hiss, now, 0.1);
  if (stage === 3) {
    // Up a bright arpeggio, for the somersault.
    [1046, 1318, 1568, 2093].forEach((f, i) =>
      note(a, out, f, now + 0.05 + i * 0.045, 0.22, 0.35, "sine"),
    );
  }
}

/** Kicking off a wall: a knock on it and a quick rising swish. */
export function wallKick() {
  const v = voice(0.3);
  if (!v) return;
  const { a, out, now } = v;
  // The knock: a short, woody tone.
  note(a, out, 220, now, 0.07, 0.9, "square", 140, 0.002);
  // The swish of the spring away from it.
  const swish = a.createBiquadFilter();
  swish.type = "bandpass";
  swish.Q.value = 1.4;
  swish.frequency.setValueAtTime(700, now);
  swish.frequency.exponentialRampToValueAtTime(3200, now + 0.18);
  const level = envelope(a, now, 0.5, 0.02, 0.2);
  swish.connect(level).connect(out);
  playNoise(a, swish, now, 0.22);
}

/**
 * Picking up a star shard: a twinkling chime that climbs. `count`
 * shards found so far nudges it higher, so a run of them rises.
 */
export function shardChime(count = 0) {
  const v = voice(0.2);
  if (!v) return;
  const { a, out, now } = v;
  const lift = Math.pow(2, (count % 6) / 12);
  [784, 988, 1175, 1568].forEach((f, i) => {
    note(a, out, f * lift, now + i * 0.06, 0.5, 0.7, "sine");
    note(a, out, f * lift * 2, now + i * 0.06, 0.25, 0.15, "triangle");
  });
}

/** Every shard found: a short, bright fanfare. */
export function fanfare() {
  const v = voice(0.22);
  if (!v) return;
  const { a, out, now } = v;
  const tune: [number, number, number][] = [
    // Hz, start, length
    [523, 0, 0.14],
    [659, 0.14, 0.14],
    [784, 0.28, 0.14],
    [1046, 0.42, 0.5],
    [880, 0.95, 0.14],
    [1046, 1.09, 0.14],
    [1318, 1.23, 0.9],
  ];
  for (const [f, at, len] of tune) {
    note(a, out, f, now + at, len + 0.15, 0.6, "triangle");
    note(a, out, f / 2, now + at, len + 0.1, 0.35, "sine");
  }
  // A shimmer over the last note.
  for (let i = 0; i < 10; i++) {
    note(a, out, 2093 + Math.random() * 1200, now + 1.25 + i * 0.07, 0.3, 0.12, "sine");
  }
}

/** A Launch Star firing you off: a rising whoosh with a sparkle. */
export function launchWhoosh() {
  const v = voice(0.28);
  if (!v) return;
  const { a, out, now } = v;
  const sweep = a.createBiquadFilter();
  sweep.type = "bandpass";
  sweep.Q.value = 0.9;
  sweep.frequency.setValueAtTime(300, now);
  sweep.frequency.exponentialRampToValueAtTime(4000, now + 0.9);
  const level = envelope(a, now, 0.7, 0.25, 1.3);
  sweep.connect(level).connect(out);
  playNoise(a, sweep, now, 1.3);
  note(a, out, 392, now, 0.9, 0.4, "triangle", 1568, 0.1);
}

/** A soft click, for opening a menu or moving on in a conversation. */
export function blip(high = false) {
  const v = voice(0.1);
  if (!v) return;
  const { a, out, now } = v;
  note(a, out, high ? 1320 : 990, now, 0.06, 0.7, "sine", undefined, 0.003);
}
