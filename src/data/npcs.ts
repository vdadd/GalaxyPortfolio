import { Vector3 } from "three";
import { standFacingView, type Placement } from "../utils/placement";
import { LANDMARKS, landmarkSpot, type Hobby } from "./landmarks";
import { PLANETS } from "./planets";
import { DEN, NPC_BODY } from "./solids";

type Vec3 = [number, number, number];

/** How someone dresses. Villager.tsx draws each one. */
export type HobbyLook = "musician" | "lifter" | "fan" | "gamer";
export type Look = "attendant" | "builder" | HobbyLook;

/**
 * Someone you can walk up to and talk to, a box of text at a time.
 * Each stands on a planet: out in the open, at a direction from
 * its center like a landmark, or inside a den, at `at` (x, z) on
 * its floor.
 */
export type Npc = {
  id: string;
  planet: string; // the id of the planet they stand on
  name: string;
  look: Look;
  about: string; // what they tell you about, under their name
  lines: string[];
  // A page F opens, if there is one, and what the prompt calls it.
  link?: { url: string; label: string };
} & ({ direction: Vec3 } | { den: Hobby; at: [number, number] });

export const NPCS: Npc[] = [
  {
    id: "parker",
    planet: "projects",
    direction: [0.84, 0.45, 0.3],
    name: "Parker",
    look: "attendant",
    about: "Smart Parking System",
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
    about: "GalaxyPortfolio",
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
    link: {
      url: "https://github.com/vdadd/GalaxyPortfolio",
      label: "Open on GitHub",
    },
  },
  // On the Hobbies planet, one in each den. They talk to you as
  // Vivek, since that's who you're playing.
  {
    id: "riff",
    planet: "interests",
    den: "music",
    at: [-1.15, -0.6],
    name: "Riff",
    look: "musician",
    about: "Music",
    lines: [
      "Vivek! Welcome back to the music room. You've been playing " +
        "instruments for almost ten years, so make yourself at home.",
      "The last three of those have been on your acoustic guitar. " +
        "And I hear you've got your eye on a Fender next. It'd look " +
        "great on that stand!",
      "You never stop listening, either. You'd call your taste " +
        "well-rounded, but lately it's a lot of indie rock, " +
        "alternative, R&B and trap soul.",
      "Your favorite artist of all time? Mac DeMarco. No contest.",
      "And these days the records in here are The Neighbourhood, " +
        "Arctic Monkeys, PARTYNEXTDOOR, Chase Atlantic, Bryson " +
        "Tiller and Brent Faiyaz.",
    ],
  },
  {
    id: "max",
    planet: "interests",
    den: "gym",
    at: [-1.15, -0.85],
    name: "Max",
    look: "lifter",
    about: "Lifting",
    lines: [
      "Vivek! Right on time. You've been lifting for about two " +
        "years now, and you're one of the regulars here.",
      "You always say it's done more than build muscle: lifting " +
        "has made you more confident in yourself.",
      "And I know what today is. Back and biceps! Pull days are " +
        "your favorite, so the pull-up bar's all yours.",
      "When you're not lifting, you're posting. @vdadfit is your " +
        "fitness page, full of relatable, funny gym content.",
      "Soon you're branching out into funny content in general, " +
        "too. Press F to check out the page!",
    ],
    link: {
      url: "https://www.instagram.com/vdadfit/",
      label: "Open @vdadfit",
    },
  },
  {
    id: "blitz",
    planet: "interests",
    den: "football",
    at: [-1.15, -0.6],
    name: "Blitz",
    look: "fan",
    about: "Football",
    lines: [
      "Vivek! You're just in time for kickoff.",
      "Sundays are for the Steelers, your hometown team. Black and " +
        "gold, all the way!",
      "And Saturdays are for college football, which means Penn " +
        "State, of course.",
      "Whoever's playing, your spot on the couch is saved.",
    ],
  },
  {
    id: "pixel",
    planet: "interests",
    den: "games",
    at: [0.05, -0.75],
    name: "Pixel",
    look: "gamer",
    about: "Video games",
    lines: [
      "Vivek! Pull up a chair. Your taste in games is all over the " +
        "map, and I love it.",
      "You grew up on story games: Wizard101, and the classic " +
        "platformers and monster-catching adventures on handheld " +
        "consoles.",
      "That's how you fell for old low-poly games. Now you love " +
        "ROM-hacking classics like Spyro the Dragon and Crash " +
        "Bandicoot.",
      "These days you're dropping into Fortnite, clutching rounds " +
        "in VALORANT and building in Minecraft.",
      "Ever notice the low-poly look all over this galaxy? Now you " +
        "know where it comes from.",
    ],
  },
];


const spots = new Map<string, Placement>();

/**
 * Where `npc` stands, from their planet's center. Out in the open,
 * they face the side the camera sees; in a den, out of its front.
 * Worked out once, then kept.
 */
export function spotOf(npc: Npc) {
  let spot = spots.get(npc.id);
  if (!spot) {
    const planet = PLANETS.find((p) => p.id === npc.planet);
    if (!planet) throw new Error(`No planet "${npc.planet}"`);
    if ("direction" in npc) {
      spot = standFacingView(planet, npc.direction, NPC_BODY.radius);
    } else {
      const { den } = npc;
      const home = (LANDMARKS[npc.planet] ?? []).find(
        (landmark) => landmark.kind === "den" && landmark.hobby === den,
      );
      if (!home) throw new Error(`No ${den} den on "${npc.planet}"`);
      const { position, quaternion } = landmarkSpot(planet, home);
      const [x, z] = npc.at;
      spot = {
        position: new Vector3(x, DEN.floor, z)
          .applyQuaternion(quaternion)
          .add(position),
        quaternion: quaternion.clone(),
      };
    }
    spots.set(npc.id, spot);
  }
  return spot;
}
