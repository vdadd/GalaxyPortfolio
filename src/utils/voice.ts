import { useTravel } from "../store";
import type { Npc } from "../data/npcs";

/**
 * How someone sounds, read aloud by the browser's own speech: a
 * lower or higher voice, and how much higher or lower than usual
 * (`pitch`, 1 is normal) and faster or slower (`rate`, 1 normal)
 * they talk. Anything left out is picked from their id, so no two
 * people sound quite the same.
 */
export type Voice = {
  low: boolean;
  pitch?: number;
  rate?: number;
  // Friendly even when just telling you facts (the hosts are).
  warm?: boolean;
};

// The browser's voices with these in their names are lower or
// higher. (Browsers don't say which is which, so these lists name
// the usual ones on Mac, Windows, Chrome and Edge.)
const LOW = [
  "Alex", "Daniel", "Tom", "Oliver", "Rishi", "Aaron",
  "Arthur", "Evan", "Nathan", "Gordon", "Lee",
  "UK English Male", "David", "Mark", "Guy", "Ryan",
  "Christopher", "Eric", "Andrew", "Brian", "Roger", "Steffan",
];
const HIGH = [
  "Samantha", "Victoria", "Karen", "Moira", "Tessa", "Fiona", "Ava",
  "Allison", "Susan", "Zoe", "Serena", "Kate", "Nicky", "Joelle",
  "Catherine", "Google US English", "UK English Female", "Zira",
  "Aria", "Jenny", "Hazel", "Libby", "Sonia", "Michelle", "Emma",
];
// Joke and old robot voices, which nobody should get.
const SILLY =
  /bells|bubbles|whisper|zarvox|news|boing|cellos|jester|organ|superstar|trinoids|wobble|albert|bahh|hysterical|grandma|grandpa|eddy|flo\b|rocko|sandy|shelley|junior|ralph|kathy|princess|vicki|bruce|agnes|fred|reed/i;

const canSpeak =
  typeof window !== "undefined" && "speechSynthesis" in window;

let english: SpeechSynthesisVoice[] = [];

/** Read the browser's voices; it may only have them a bit later. */
function loadVoices() {
  english = speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith("en"))
    .filter((v) => !SILLY.test(v.name));
}
if (canSpeak) {
  loadVoices();
  speechSynthesis.addEventListener("voiceschanged", loadVoices);
}

/** A fixed number from 0 to 1 for a word: same word, same number. */
function hash(text: string) {
  let h = 7;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 100003;
  return h / 100003;
}

/** The browser voice someone speaks with, or null for the default. */
function voiceFor(id: string, low: boolean) {
  const names = low ? LOW : HIGH;
  const fits = english.filter((v) => names.some((n) => v.name.includes(n)));
  // The best-sounding ones, where the browser has them.
  const best = fits.filter((v) => /premium|enhanced|natural/i.test(v.name));
  const pool = best.length ? best : fits.length ? fits : english;
  if (!pool.length) return null;
  return pool[Math.floor(hash(id) * pool.length)];
}

/** How fast someone talks, in letters a second, roughly. */
export function lettersPerSecond(npc: Npc) {
  return 15 * rateOf(npc);
}

function rateOf(npc: Npc) {
  return npc.voice.rate ?? 0.98 + hash(npc.id + "rate") * 0.12;
}

/**
 * How a sentence is meant: browsers can't act, but a voice can go
 * up or down, speed up or slow down, and get quieter, which goes a
 * long way.
 *  - bright: excited, for anything said with "!" or plainly happy
 *  - warm: friendly, the rest of a line that has something bright in it
 *  - curious: a question
 *  - hushed: a secret or a "Shh", quieter and slower
 *  - low: an apology or a let-down, lower and slower
 *  - plain: just telling you something
 */
export type Mood = "bright" | "warm" | "curious" | "hushed" | "low" | "plain";

// How each mood changes someone's own voice: pitch added, speed
// multiplied, and how loud (1 is full).
const DELIVERY: Record<Mood, { pitch: number; rate: number; volume: number }> = {
  bright: { pitch: 0.2, rate: 1.08, volume: 1 },
  warm: { pitch: 0.08, rate: 1.03, volume: 1 },
  curious: { pitch: 0.12, rate: 1, volume: 1 },
  hushed: { pitch: -0.05, rate: 0.88, volume: 0.55 },
  low: { pitch: -0.12, rate: 0.9, volume: 0.9 },
  plain: { pitch: 0, rate: 1, volume: 1 },
};

const HUSHED = /\b(shh+|psst|don't tell|not naming names|secret|skipping)\b/i;
const LETDOWN =
  /\b(sorry|sadly|unfortunately|careful|haven't caught|never caught|pressure|no link)\b/i;
const HAPPY =
  /\b(welcome|love|loves|great|favou?rites?|best|fun|good taste|made it|hey|hi|hello|morning|congrat\w*|awesome|amazing|enjoy|boost|proud|excited)\b/i;

/** The mood of one sentence on its own. */
export function moodOf(sentence: string): Mood {
  if (HUSHED.test(sentence)) return "hushed";
  if (LETDOWN.test(sentence)) return "low";
  if (/!\s*$/.test(sentence)) return "bright";
  if (/\?\s*$/.test(sentence)) return "curious";
  if (HAPPY.test(sentence)) return "bright";
  return "plain";
}

/**
 * A line cut into sentences, each with where it starts and how it's
 * said. A secret makes the whole line quiet, and a happy sentence
 * (or a `warm` speaker) makes the plain ones friendly too.
 */
export function phrasesOf(text: string, warm = false) {
  const phrases: { text: string; at: number; mood: Mood }[] = [];
  // A sentence ends at . ! ? or … with a space or the end after it
  // (so "Three.js" stays whole).
  const cut = /.+?(?:[.!?…]+["')\]]*(?=\s|$)|$)\s*/g;
  for (const m of text.matchAll(cut)) {
    const sentence = m[0].trim();
    if (sentence) phrases.push({ text: sentence, at: m.index, mood: moodOf(sentence) });
  }
  const moods = new Set(phrases.map((p) => p.mood));
  for (const p of phrases) {
    if (moods.has("hushed") && p.mood !== "low") p.mood = "hushed";
    else if ((warm || moods.has("bright")) && p.mood === "plain")
      p.mood = "warm";
  }
  return phrases;
}

/**
 * Say `text` in `npc`'s voice, a sentence at a time so each can be
 * said how it's meant, cutting off anything already being said.
 * `onWord` hears where each word starts, as the voice gets to it
 * (not every voice tells). Does nothing where the browser can't
 * speak.
 */
export function say(
  npc: Npc,
  text: string,
  onWord?: (at: number) => void,
) {
  if (!canSpeak) return;
  speechSynthesis.cancel();
  const voice = voiceFor(npc.id, npc.voice.low);
  // A little higher or lower than the voice's own, to tell people
  // who share a voice apart.
  const pitch = npc.voice.pitch ?? 0.9 + hash(npc.id) * 0.25;
  const rate = rateOf(npc);
  for (const phrase of phrasesOf(text, npc.voice.warm)) {
    const how = DELIVERY[phrase.mood];
    const line = new SpeechSynthesisUtterance(phrase.text);
    if (voice) {
      line.voice = voice;
      line.lang = voice.lang;
    }
    line.pitch = Math.min(Math.max(pitch + how.pitch, 0.1), 2);
    line.rate = rate * how.rate;
    // The volume slider turns the voices down too.
    const { volume } = useTravel.getState();
    line.volume = how.volume * volume * volume;
    if (onWord) {
      line.onstart = () => onWord(phrase.at);
      line.onboundary = (e) => {
        if (e.name === "word") onWord(phrase.at + e.charIndex);
      };
    }
    speechSynthesis.speak(line);
  }
}

/** Stop talking. */
export function hush() {
  if (canSpeak) speechSynthesis.cancel();
}

/** Can this browser speak at all? */
export function speaks() {
  return canSpeak;
}
