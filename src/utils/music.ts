import { useTravel } from "../store";
import { sky } from "./dayNight";
import { makeRandom } from "./noise";
import { envelope, playNoise, soundOut } from "./sfx";

// The soundtrack: original tunes made on the spot, note by note, so
// there are no music files to download. Each planet has its own
// theme (key, tempo, chords and lead instrument), and every theme
// has a day version, bouncy with light drums, and a night version,
// slower and dreamier, with soft pads and a music-box lead. Flying
// to another planet fades one theme out and the next in, and the
// volume slider and mute turn it down with everything else.

type Lead = "glock" | "pluck" | "flute" | "marimba";

type Theme = {
  root: number; // the key's home note, as a MIDI number
  scale: number[]; // the key's notes, in semitones above the root
  bpm: number; // beats a minute, by day (night is slower)
  // Two four-bar chord runs, as steps up the scale from the root:
  // verse and chorus. Each tune alternates them.
  chords: [number[], number[]];
  lead: Lead;
  // Bass rhythm for a bar of eight eighth notes: 1 plays the root,
  // 5 its fifth, 8 the octave above, 0 rests.
  bass: number[];
  swing: number; // how late every second eighth falls, 0 to 0.3
  busy: number; // how many eighths the tune plays, 0 to 1, by day
};

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];

const THEMES: Record<string, Theme> = {
  // The hub: warm and welcoming, a gentle stroll.
  welcome: {
    root: 65, // F
    scale: MAJOR,
    bpm: 98,
    chords: [
      [0, 5, 3, 4],
      [3, 4, 2, 5],
    ],
    lead: "glock",
    bass: [1, 0, 5, 0, 8, 0, 5, 0],
    swing: 0.14,
    busy: 0.5,
  },
  // Projects: busy little arpeggios, a bit techy.
  projects: {
    root: 62, // D
    scale: DORIAN,
    bpm: 112,
    chords: [
      [0, 3, 6, 4],
      [5, 3, 0, 4],
    ],
    lead: "pluck",
    bass: [1, 1, 0, 1, 5, 0, 8, 5],
    swing: 0,
    busy: 0.62,
  },
  // Experience: proud and steady, like a campus march.
  experience: {
    root: 67, // G
    scale: LYDIAN,
    bpm: 92,
    chords: [
      [0, 1, 5, 4],
      [3, 0, 1, 4],
    ],
    lead: "flute",
    bass: [1, 0, 0, 5, 1, 0, 5, 0],
    swing: 0.08,
    busy: 0.42,
  },
  // Hobbies: bouncy and playful.
  interests: {
    root: 64, // E
    scale: MIXOLYDIAN,
    bpm: 118,
    chords: [
      [0, 6, 3, 0],
      [3, 4, 6, 4],
    ],
    lead: "marimba",
    bass: [1, 0, 8, 1, 0, 5, 8, 0],
    swing: 0.18,
    busy: 0.55,
  },
};

// How loud the music sits under the sound effects.
const MUSIC_LEVEL = 0.38;
// Plan notes this many seconds ahead, so a slow frame never makes
// one late.
const AHEAD = 0.25;
// Fading out one planet's theme and in the next, in seconds.
const FADE = 1.2;
// Night plays at this share of the day tempo.
const NIGHT_PACE = 0.8;

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** The MIDI note `step` places up the theme's scale (any step). */
function noteAt(theme: Theme, step: number) {
  const n = theme.scale.length;
  const octave = Math.floor(step / n);
  const i = ((step % n) + n) % n;
  return theme.root + octave * 12 + theme.scale[i];
}

// ---------------------------------------------------------------
// Instruments. Each plays one note into `to` at `when`.
// ---------------------------------------------------------------

type Out = { a: AudioContext; to: AudioNode };

function osc(
  { a, to }: Out,
  type: OscillatorType,
  freq: number,
  when: number,
  level: number,
  attack: number,
  length: number,
  detune = 0,
) {
  const o = a.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = detune;
  const env = envelope(a, when, level, attack, length);
  o.connect(env).connect(to);
  o.start(when);
  o.stop(when + length + 0.05);
}

/** A bright, bell-like bar: a sine and a high, quick overtone. */
function glock(out: Out, freq: number, when: number, level: number) {
  osc(out, "sine", freq * 2, when, level, 0.004, 0.9);
  osc(out, "sine", freq * 2 * 2.76, when, level * 0.25, 0.002, 0.25);
}

/** A music box, for night: softer and longer, with a shimmer. */
function musicBox(out: Out, freq: number, when: number, level: number) {
  osc(out, "sine", freq * 2, when, level, 0.003, 1.6);
  osc(out, "sine", freq * 4.01, when, level * 0.18, 0.002, 0.6);
  osc(out, "triangle", freq * 2, when, level * 0.2, 0.004, 0.5, 7);
}

/** A plucked string: a triangle through a closing filter. */
function pluck({ a, to }: Out, freq: number, when: number, level: number) {
  const filter = a.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 3;
  filter.frequency.setValueAtTime(freq * 8, when);
  filter.frequency.exponentialRampToValueAtTime(freq * 1.2, when + 0.3);
  filter.connect(to);
  osc({ a, to: filter }, "sawtooth", freq, when, level * 0.55, 0.003, 0.4);
  osc({ a, to: filter }, "square", freq * 2, when, level * 0.15, 0.003, 0.2);
}

/** A soft flute: a sine with a breathy start. */
function flute({ a, to }: Out, freq: number, when: number, level: number, length: number) {
  osc({ a, to }, "sine", freq, when, level, 0.05, length);
  osc({ a, to }, "triangle", freq * 2, when, level * 0.12, 0.06, length * 0.8, 4);
  const breath = a.createBiquadFilter();
  breath.type = "bandpass";
  breath.frequency.value = freq * 2;
  breath.Q.value = 2;
  const env = envelope(a, when, level * 0.35, 0.02, 0.12);
  breath.connect(env).connect(to);
  playNoise(a, breath, when, 0.14);
}

/** A wooden marimba: a sine and its fourth harmonic, quick to fade. */
function marimba(out: Out, freq: number, when: number, level: number) {
  osc(out, "sine", freq, when, level, 0.003, 0.45);
  osc(out, "sine", freq * 4, when, level * 0.3, 0.002, 0.08);
}

/** A round bass note. */
function bass(out: Out, freq: number, when: number, level: number, length: number) {
  osc(out, "triangle", freq, when, level, 0.008, length);
  osc(out, "sine", freq / 2, when, level * 0.6, 0.01, length);
}

/** A warm pad chord: detuned saws, filtered soft. */
function pad({ a, to }: Out, freqs: number[], when: number, level: number, length: number) {
  const filter = a.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 1100;
  filter.connect(to);
  for (const f of freqs) {
    for (const cents of [-9, 9]) {
      osc({ a, to: filter }, "sawtooth", f, when, level / freqs.length, length * 0.35, length, cents);
    }
  }
}

/** A soft kick. */
function kick({ a, to }: Out, when: number, level: number) {
  const o = a.createOscillator();
  o.frequency.setValueAtTime(120, when);
  o.frequency.exponentialRampToValueAtTime(45, when + 0.12);
  const env = envelope(a, when, level, 0.003, 0.22);
  o.connect(env).connect(to);
  o.start(when);
  o.stop(when + 0.25);
}

/** A shaker: a tick of high noise. */
function shaker({ a, to }: Out, when: number, level: number) {
  const filter = a.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 6000;
  const env = envelope(a, when, level, 0.004, 0.06);
  filter.connect(env).connect(to);
  playNoise(a, filter, when, 0.07);
}

// ---------------------------------------------------------------
// Writing the tune.
// ---------------------------------------------------------------

/**
 * A two-bar phrase of the tune for one theme, as 16 eighth notes:
 * each a step up the scale above the chord's root, or null for a
 * rest. Strong beats land on notes of the chord, and the steps in
 * between wander up and down the scale. The same seed always gives
 * the same phrase, so a planet's tune comes back recognisably.
 */
function writeMotif(seed: number, busy: number) {
  const random = makeRandom(seed);
  const notes: (number | null)[] = [];
  let at = [0, 2, 4][Math.floor(random() * 3)];
  for (let i = 0; i < 16; i++) {
    const strong = i % 4 === 0;
    const plays = i === 0 || random() < (strong ? busy + 0.3 : busy);
    if (!plays) {
      notes.push(null);
      continue;
    }
    if (strong) {
      // Onto the nearest chord note: the root, third or fifth.
      const options = [-3, 0, 2, 4, 7];
      at = options.reduce((best, o) => (Math.abs(o - at) < Math.abs(best - at) ? o : best), 0);
      if (random() < 0.3) at = options[Math.floor(random() * options.length)];
    } else {
      at += [-2, -1, -1, 1, 1, 2][Math.floor(random() * 6)];
      at = Math.max(-3, Math.min(9, at));
    }
    notes.push(at);
  }
  // End the phrase on a long note: rest the last eighth.
  notes[15] = null;
  return notes;
}

// ---------------------------------------------------------------
// Playing it.
// ---------------------------------------------------------------

type Player = {
  theme: string;
  gain: GainNode;
  step: number; // eighths played since it started
  nextAt: number; // when the next eighth falls (audio clock)
  motifs: (number | null)[][]; // A, A', B for the current cycle
  cycle: number;
};

let bus: GainNode | null = null;
let busFor: AudioContext | null = null;
let playing: Player | null = null;
const fading: { gain: GainNode; until: number }[] = [];

function motifsFor(theme: string, cycle: number, busy: number) {
  const base = theme.length * 97 + cycle * 13;
  return [writeMotif(base, busy), writeMotif(base + 1, busy), writeMotif(base + 2, busy * 1.1)];
}

function start(a: AudioContext, theme: string, at: number) {
  const gain = a.createGain();
  gain.gain.value = 0.0001;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(1, at + FADE);
  gain.connect(bus!);
  const t = THEMES[theme];
  playing = { theme, gain, step: 0, nextAt: at + 0.05, motifs: motifsFor(theme, 0, t.busy), cycle: 0 };
}

function stop(a: AudioContext, player: Player) {
  const now = a.currentTime;
  player.gain.gain.cancelScheduledValues(now);
  player.gain.gain.setValueAtTime(Math.max(player.gain.gain.value, 0.0001), now);
  player.gain.gain.exponentialRampToValueAtTime(0.0001, now + FADE);
  fading.push({ gain: player.gain, until: now + FADE + 0.2 });
}

/** Play one eighth note of `p`'s tune at `when`. */
function playEighth(a: AudioContext, p: Player, when: number, eighth: number) {
  const t = THEMES[p.theme];
  const night = sky.night;
  const day = 1 - night;
  const out = { a, to: p.gain };
  const inBar = p.step % 8;
  const bar = Math.floor(p.step / 8);
  // 16 bars a tune: verse chords for 8, chorus for 8.
  const section = Math.floor(bar / 8) % 2;
  const chord = t.chords[section][bar % 4];
  const chordRoot = noteAt(t, chord);

  // Pads hold each bar's chord: always at night, faintly by day.
  if (inBar === 0) {
    const tones = [0, 2, 4].map((s) => hz(noteAt(t, chord + s) - 12));
    pad(out, tones, when, 0.05 + 0.09 * night, eighth * 8.4);
  }

  // Bass.
  const b = t.bass[inBar];
  if (b && (day > 0.5 || inBar === 0 || inBar === 4)) {
    const lift = b === 5 ? 7 : b === 8 ? 12 : 0;
    const len = night > 0.5 ? eighth * 3.5 : eighth * 0.9;
    bass(out, hz(chordRoot - 24 + lift), when, 0.22 * (0.6 + 0.4 * day), len);
  }

  // Light drums by day.
  if (day > 0.3) {
    if (inBar === 0 || inBar === 4) kick(out, when, 0.28 * day);
    if (inBar % 2 === 1) shaker(out, when, 0.05 * day);
  }

  // The tune: phrase A, A again a little changed, B, then A to end.
  const phrase = Math.floor(bar / 2) % 4;
  const motif = p.motifs[phrase === 2 ? 2 : phrase === 1 ? 1 : 0];
  const at = p.step % 16;
  let n = motif[at];
  // At night, every other note drops out: sparser and dreamier.
  if (n !== null && night > 0.5 && at % 2 === 1) n = null;
  if (n !== null) {
    const freq = hz(noteAt(t, chord + n));
    const level = 0.2;
    if (night > 0.5) musicBox(out, freq, when, level * 0.8);
    else if (t.lead === "glock") glock(out, freq, when, level);
    else if (t.lead === "pluck") pluck(out, freq, when, level);
    else if (t.lead === "flute") flute(out, freq, when, level * 1.2, eighth * 1.8);
    else marimba(out, freq, when, level * 1.2);
  }

  // Now and then at night, a high twinkle of the chord, rising.
  if (night > 0.5 && inBar === 6 && bar % 2 === 1) {
    [0, 2, 4, 7].forEach((s, i) =>
      musicBox(out, hz(noteAt(t, chord + s) + 12), when + i * eighth * 0.33, 0.05),
    );
  }
}

/**
 * Keep the music going: call every frame. Plans the next few notes
 * ahead on the audio clock, and switches theme when you travel.
 */
export function updateMusic() {
  const sound = soundOut();
  const { started, currentPlanetId } = useTravel.getState();
  if (!sound || !started) return;
  const a = sound.audio;
  if (!bus || busFor !== a) {
    bus = a.createGain();
    bus.gain.value = MUSIC_LEVEL;
    bus.connect(sound.out);
    busFor = a;
    playing = null;
  }
  const want = THEMES[currentPlanetId] ? currentPlanetId : "welcome";
  if (!playing || playing.theme !== want) {
    if (playing) stop(a, playing);
    start(a, want, a.currentTime + 0.05);
  }
  // Let finished fades go.
  for (let i = fading.length - 1; i >= 0; i--) {
    if (a.currentTime > fading[i].until) {
      fading[i].gain.disconnect();
      fading.splice(i, 1);
    }
  }
  const p = playing!;
  const t = THEMES[p.theme];
  // Back from a pause (a hidden tab, or muted): don't rush through
  // the notes that were missed, carry on from now.
  if (p.nextAt < a.currentTime - 0.1) p.nextAt = a.currentTime + 0.05;
  while (p.nextAt < a.currentTime + AHEAD) {
    const bpm = t.bpm * (1 - (1 - NIGHT_PACE) * sky.night);
    const eighth = 30 / bpm;
    const late = p.step % 2 === 1 ? t.swing * eighth : 0;
    playEighth(a, p, p.nextAt + late, eighth);
    p.step++;
    p.nextAt += eighth;
    // Every two tunes (32 bars), write new phrases, so it never
    // gets too samey.
    const cycle = Math.floor(p.step / 256);
    if (cycle !== p.cycle) {
      p.cycle = cycle;
      p.motifs = motifsFor(p.theme, cycle % 3, t.busy);
    }
  }
}

// While editing, Vite swaps this file for a new copy: fade out the
// old one's music so the two don't play on top of each other.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    if (playing && busFor) stop(busFor, playing);
    playing = null;
  });
}
