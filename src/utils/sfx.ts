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
