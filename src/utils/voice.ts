import type { Npc } from "../data/npcs";

/**
 * How someone sounds, read aloud by the browser's own speech: a
 * lower or higher voice, and how much higher or lower than usual
 * (`pitch`, 1 is normal) and faster or slower (`rate`, 1 normal)
 * they talk. Anything left out is picked from their id, so no two
 * people sound quite the same.
 */
export type Voice = { low: boolean; pitch?: number; rate?: number };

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
 * Say `text` in `npc`'s voice, cutting off anything already being
 * said. `onWord` hears where each word starts, as the voice gets to
 * it (not every voice tells). Does nothing where the browser can't
 * speak.
 */
export function say(
  npc: Npc,
  text: string,
  onWord?: (at: number) => void,
) {
  if (!canSpeak) return;
  speechSynthesis.cancel();
  const line = new SpeechSynthesisUtterance(text);
  const voice = voiceFor(npc.id, npc.voice.low);
  if (voice) {
    line.voice = voice;
    line.lang = voice.lang;
  }
  // A little higher or lower than the voice's own, to tell people
  // who share a voice apart.
  line.pitch = npc.voice.pitch ?? 0.9 + hash(npc.id) * 0.25;
  line.rate = rateOf(npc);
  if (onWord) {
    line.onboundary = (e) => {
      if (e.name === "word") onWord(e.charIndex);
    };
  }
  speechSynthesis.speak(line);
}

/** Stop talking. */
export function hush() {
  if (canSpeak) speechSynthesis.cancel();
}

/** Can this browser speak at all? */
export function speaks() {
  return canSpeak;
}
