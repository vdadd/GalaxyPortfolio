import { Vector3, type CatmullRomCurve3 } from "three";
import { create } from "zustand";
import { START_PLANET_ID } from "./data/planets";

// How the camera shows you: close behind you while you play
// ("follow"), or pulled back to circle the whole planet ("free").
export type View = "follow" | "free";

type TravelState = {
  currentPlanetId: string; // the planet the visitor is on right now
  menuOpen: boolean; // is the "where to?" menu showing
  view: View;
  // Has the visitor pressed start on the title screen yet?
  started: boolean;
  start: () => void;
  // Is the camera flying somewhere right now, or you on a Launch
  // Star? True at the very start: on the title screen, then while
  // you fly in.
  flying: boolean;
  // The id of the person you are talking to, or null.
  talkingTo: string | null;
  // Which of this planet's Launch Stars you last used (see starsOn
  // in planets.ts): the one you leave from.
  star: number;
  pickStar: (star: number) => void;
  // Are the people's voices off? Remembered between visits.
  muted: boolean;
  toggleMute: () => void;
  // How loud everything is, 0 to 1. Remembered between visits.
  volume: number;
  setVolume: (volume: number) => void;
  openMenu: () => void;
  closeMenu: () => void;
  travelTo: (id: string) => void;
  toggleView: () => void;
  setFlying: (flying: boolean) => void;
  talk: (id: string) => void;
  stopTalking: () => void;
};

const MUTED_KEY = "voices-muted";
const VOLUME_KEY = "sound-volume";
// Loud enough to hear, with room to turn it up.
const DEFAULT_VOLUME = 0.7;

/** The volume this visitor chose last time. */
function readVolume() {
  try {
    const saved = Number(localStorage.getItem(VOLUME_KEY));
    return localStorage.getItem(VOLUME_KEY) !== null && saved >= 0 && saved <= 1 ? saved : DEFAULT_VOLUME;
  } catch {
    return DEFAULT_VOLUME;
  }
}

/** Did this visitor turn the voices off last time? */
function readMuted() {
  try {
    return localStorage.getItem(MUTED_KEY) === "1";
  } catch {
    return false;
  }
}

// create<T>()(...) has an extra () so TypeScript can infer the rest
// of the types. useTravel is a hook: components call
// useTravel((s) => s.menuOpen) and re-render only when that piece
// of state changes.
export const useTravel = create<TravelState>()((set) => ({
  currentPlanetId: START_PLANET_ID,
  menuOpen: false,
  view: "follow",
  started: false,
  start: () => set({ started: true }),
  flying: true,
  talkingTo: null,
  star: 0,
  pickStar: (star) => set({ star }),
  muted: readMuted(),
  toggleMute: () =>
    set((s) => {
      const muted = !s.muted;
      try {
        localStorage.setItem(MUTED_KEY, muted ? "1" : "0");
      } catch {
        // Storage can be off (private browsing): just don't remember.
      }
      return { muted };
    }),
  volume: readVolume(),
  setVolume: (volume) => {
    try {
      localStorage.setItem(VOLUME_KEY, String(volume));
    } catch {
      // Storage can be off (private browsing): just don't remember.
    }
    set({ volume });
  },
  openMenu: () => set({ menuOpen: true }),
  closeMenu: () => set({ menuOpen: false }),
  travelTo: (id) =>
    set({ currentPlanetId: id, menuOpen: false, flying: true }),
  toggleView: () =>
    set((s) => ({ view: s.view === "follow" ? "free" : "follow" })),
  setFlying: (flying) => set({ flying }),
  talk: (id) => set({ talkingTo: id }),
  stopTalking: () => set({ talkingTo: null }),
}));

/** Is the camera close behind you right now, not flying or free? */
export function isCloseUp() {
  const { view, flying } = useTravel.getState();
  return view === "follow" && !flying;
}

/**
 * A launch from a Launch Star: the planet whose star sends you off,
 * which of its stars, and the way it sends you (world space). Each
 * launch makes a new one, so the star can tell a new launch from
 * the last.
 */
export type Launch = { from: string; star: number; aim: Vector3 };

/**
 * Where you are and how you're moving. The player writes it every
 * frame; the camera and the walk animation read it. It changes 60
 * times a second, so it's a plain object, not store state: nothing
 * re-renders when it moves.
 */
export const player = {
  position: new Vector3(), // in world space
  up: new Vector3(0, 1, 0), // straight out from the planet
  heading: new Vector3(0, 0, 1), // A/D turn it; the camera trails it
  facing: new Vector3(0, 0, 1), // along the ground, the way you face
  speed: 0, // units per second the way you face
  turning: 0, // radians per second; above 0 when turning left
  climb: 0, // speed up (+) or down (-); 0 on the ground
  onGround: true,
  long: false, // in a long jump
  crouching: false, // crouched to spring into one
  sliding: false, // sliding down a wall, ready to kick off it
  // On a Launch Star flight: the route your middle follows, and
  // how far along it you are (0 to 1). null on foot.
  route: null as CatmullRomCurve3 | null,
  along: 0,
  // The latest launch, or null before the first.
  launch: null as Launch | null,
  // When you last landed hard, coming in to a planet, in seconds
  // (performance.now() / 1000): the dust, the camera shake and the
  // thump all start from it.
  thudAt: -Infinity,
};
