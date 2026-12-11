import { standFacingView, type Placement } from "../utils/placement";
import { PLANETS } from "./planets";
import { NPC_BODY } from "./solids";

type Vec3 = [number, number, number];

/** How someone is dressed. Villager.tsx draws each one. */
export type Look = "attendant" | "builder";

/**
 * Someone you can walk up to and talk to. Each stands on a planet,
 * at a direction from its center like a landmark, and tells you
 * about one of my projects, a box of text at a time.
 */
export type Npc = {
  id: string;
  planet: string; // the id of the planet they stand on
  direction: Vec3; // from that planet's center
  name: string;
  look: Look;
  project: string; // what they tell you about
  lines: string[];
  repo?: string; // public code F opens, if there is any
};

export const NPCS: Npc[] = [
  {
    id: "parker",
    planet: "projects",
    direction: [0.84, 0.45, 0.3],
    name: "Parker",
    look: "attendant",
    project: "Smart Parking System",
    lines: [
      "Welcome to the lot! I look after the Smart Parking System, " +
        "a desktop app for running a parking lot, written in Java " +
        "with Swing.",
      "Drivers see the lot as an 8 by 8 grid. Hover over a space " +
        "to see if it's free, type in your plate, and click a spot " +
        "to park.",
      "Coming in from the north, south, east or west? Pick your " +
        "entrance, and it finds you the nearest open spot.",
      "Admins get their own tab: they can clear a space, or search " +
        "the whole parking history by plate or by space.",
      "Every car is saved in an embedded Apache Derby database, so " +
        "the lot remembers everything after the app closes. The " +
        "view refreshes every three seconds.",
      "Inside, it's split into a model, a view and a controller " +
        "(MVC), with JUnit tests. The code is private for now, so " +
        "there's no link. Sorry!",
    ],
  },
  {
    id: "rivet",
    planet: "projects",
    direction: [0.45, 0.84, 0.3],
    name: "Rivet",
    look: "builder",
    project: "GalaxyPortfolio",
    lines: [
      "Hey, you made it! This whole little galaxy is my project: a " +
        "portfolio website you can walk around in.",
      "It's built with React, TypeScript and Three.js, through " +
        "React Three Fiber. Every planet, tree, cloud and building " +
        "is made in code. There are no 3D model files at all.",
      "The hills come from layered noise. Trees and flowers are " +
        "scattered by a seeded random generator, so every planet " +
        "grows the same way on each visit.",
      "Each planet has its own gravity, so you can walk all the " +
        "way around it. Trees and buildings are solid, and the " +
        "camera ducks around them to keep you in view.",
      "The Launch Stars fly you between planets along smooth " +
        "curves that steer around everything in the way.",
      "Want to see how it's all put together? Press F to open the " +
        "code on GitHub!",
    ],
    repo: "https://github.com/vdadd/GalaxyPortfolio",
  },
];

const spots = new Map<string, Placement>();

/**
 * Where `npc` stands, from their planet's center, facing the side
 * the camera sees. Worked out once, then kept.
 */
export function spotOf(npc: Npc) {
  let spot = spots.get(npc.id);
  if (!spot) {
    const planet = PLANETS.find((p) => p.id === npc.planet);
    if (!planet) throw new Error(`No planet "${npc.planet}"`);
    spot = standFacingView(planet, npc.direction, NPC_BODY.radius);
    spots.set(npc.id, spot);
  }
  return spot;
}
