import { useTravel } from "../store";

// Made on the first sound, after the visitor has pressed something:
// browsers only let a page make sound after that.
let audio: AudioContext | null = null;

/**
 * A heavy, low thump, for landing on a planet. Made on the spot from
 * a falling tone and a short burst of muffled noise, so there's no
 * sound file. Quiet when the voices are off.
 */
export function thud() {
  if (useTravel.getState().muted) return;
  if (typeof AudioContext === "undefined") return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();
  const now = audio.currentTime;
  const out = audio.createGain();
  out.gain.value = 0.55;
  out.connect(audio.destination);

  // The boom: a low tone dropping fast, dying away.
  const tone = audio.createOscillator();
  tone.type = "sine";
  tone.frequency.setValueAtTime(150, now);
  tone.frequency.exponentialRampToValueAtTime(42, now + 0.25);
  const toneLevel = audio.createGain();
  toneLevel.gain.setValueAtTime(0.0001, now);
  toneLevel.gain.exponentialRampToValueAtTime(1, now + 0.006);
  toneLevel.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
  tone.connect(toneLevel).connect(out);
  tone.start(now);
  tone.stop(now + 0.42);

  // The scuff: a moment of muffled noise.
  const length = Math.floor(audio.sampleRate * 0.18);
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const noise = audio.createBufferSource();
  noise.buffer = buffer;
  const muffle = audio.createBiquadFilter();
  muffle.type = "lowpass";
  muffle.frequency.value = 500;
  const noiseLevel = audio.createGain();
  noiseLevel.gain.setValueAtTime(0.5, now);
  noiseLevel.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
  noise.connect(muffle).connect(noiseLevel).connect(out);
  noise.start(now);
}
