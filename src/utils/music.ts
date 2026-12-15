import { useTravel } from "../store";
import { sky } from "./dayNight";
import { soundOut } from "./sfx";

// The soundtrack: songs added by hand, as audio files in
// src/assets/music/ (see the README there for the names). Each
// planet plays its own song, and can have a night version that
// fades in as the sun sets. Flying to another planet fades one song
// out and the next in, and the volume slider and mute turn the
// music down with everything else.

// Every audio file in the folder, found when the site is built. Only
// their addresses are loaded here; a song downloads when it's first
// played.
const FILES = import.meta.glob("../assets/music/*.{mp3,m4a,aac,ogg,oga,opus,wav,flac,webm}", {
  query: "?url",
  import: "default",
  eager: true,
}) as Record<string, string>;

// File name (no extension, lower case) to address.
const SONGS: Record<string, string> = {};
for (const [path, url] of Object.entries(FILES)) {
  const name = path.split("/").pop()!.replace(/\.[^.]+$/, "").toLowerCase();
  SONGS[name] = url;
}

// What each planet's songs are called, where it differs from its id.
const FILE_NAME: Record<string, string> = { interests: "hobbies" };

// How loud the music is next to the other sounds, 0 to 1. Songs are
// mixed loud, so this sits below the footsteps and voices.
const MUSIC_LEVEL = 0.45;
// Fades between songs take about this long, in seconds.
const FADE = 1.5;

/**
 * The song for `planet` by day or by night: its own night version,
 * else its own song, else the shared "main" one. Null for none.
 */
function songFor(planet: string, night: boolean) {
  const name = FILE_NAME[planet] ?? planet;
  const tries = night ? [`${name}-night`, name, "main-night", "main"] : [name, "main"];
  for (const t of tries) if (SONGS[t]) return SONGS[t];
  return null;
}

type Track = {
  el: HTMLAudioElement;
  gain: GainNode;
  target: number; // how loud it's heading for, 0 to 1
  playing: boolean;
  quietSince: number; // when it last faded to nothing (audio clock)
  retryAt: number; // when to try play() again, if the browser said no
};

const tracks = new Map<string, Track>();
let ctx: AudioContext | null = null;
let bus: GainNode | null = null;

function trackFor(a: AudioContext, url: string) {
  let t = tracks.get(url);
  if (!t) {
    const el = new Audio(url);
    el.loop = true;
    el.preload = "auto";
    const gain = a.createGain();
    gain.gain.value = 0;
    a.createMediaElementSource(el).connect(gain);
    gain.connect(bus!);
    t = { el, gain, target: 0, playing: false, quietSince: 0, retryAt: 0 };
    tracks.set(url, t);
  }
  return t;
}

/** Fade `t` toward `target`, if that's a change. */
function head(a: AudioContext, t: Track, target: number) {
  if (target === t.target || (target > 0 && Math.abs(target - t.target) < 0.01)) return;
  const now = a.currentTime;
  const g = t.gain.gain;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.setTargetAtTime(target, now, FADE / 3);
  if (target === 0) t.quietSince = now;
  t.target = target;
}

/** Pause every song where it is (muted, a hidden tab, or not started). */
function pauseAll() {
  for (const t of tracks.values()) {
    if (t.playing) t.el.pause();
    t.playing = false;
  }
}

/**
 * Keep the music going: call every frame. Fades the current
 * planet's day and night songs to match the time of day, and fades
 * the others out.
 */
export function updateMusic() {
  const { started, currentPlanetId } = useTravel.getState();
  const sound = soundOut();
  if (!sound || !started || document.hidden) {
    pauseAll();
    return;
  }
  const a = sound.audio;
  if (ctx !== a) {
    pauseAll();
    tracks.clear();
    ctx = a;
    bus = a.createGain();
    bus.gain.value = MUSIC_LEVEL;
    bus.connect(sound.out);
  }

  // How loud each song should be. Day and night songs cross over
  // with the sunset, evenly to the ear.
  const want = new Map<string, number>();
  const day = songFor(currentPlanetId, false);
  const night = songFor(currentPlanetId, true);
  if (day && day === night) want.set(day, 1);
  else {
    const n = sky.night;
    if (day) want.set(day, Math.cos((n * Math.PI) / 2));
    if (night) want.set(night, Math.sin((n * Math.PI) / 2));
  }
  for (const [url, level] of want) if (level > 0.01) trackFor(a, url);

  const now = a.currentTime;
  for (const [url, t] of tracks) {
    const level = want.get(url) ?? 0;
    head(a, t, level > 0.01 ? level : 0);
    if (t.target > 0 && !t.playing && now >= t.retryAt) {
      t.playing = true;
      // Browsers can refuse to play before the visitor has clicked or
      // pressed a key; try again in a second.
      t.el.play().catch(() => {
        t.playing = false;
        t.retryAt = a.currentTime + 1;
      });
    } else if (t.target === 0 && t.playing && now > t.quietSince + FADE * 2) {
      // Faded out: stop it, and start from the top next time.
      t.el.pause();
      t.el.currentTime = 0;
      t.playing = false;
    }
  }
}

// While editing, Vite swaps this file for a new copy: stop the old
// one's songs so the two don't play on top of each other.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    pauseAll();
    bus?.disconnect();
  });
}
