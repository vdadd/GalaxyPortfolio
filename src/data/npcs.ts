import { Vector3 } from "three";
import { standFacingView, type Placement } from "../utils/placement";
import {
  LANDMARKS,
  doorOf,
  landmarkSpot,
  type Landmark,
} from "./landmarks";
import { PLANETS } from "./planets";
import { NPC_BODY } from "./solids";
import type { Voice } from "../utils/voice";
import { ROAD_WIDTH, besideRoad, roadsOn } from "./town";
import { VENUES, type VenueId } from "./venues";

type Vec3 = [number, number, number];

/** How someone dresses. Villager.tsx draws each one. */
export const HOBBY_LOOKS = [
  "musician",
  "lifter",
  "fan",
  "gamer",
] as const;
export const ROLE_LOOKS = [
  "guide",
  "hacker",
  "delegate",
  "athlete",
  "senator",
  "tutor",
  // In the background on the Hobbies planet.
  "gymgoer",
  "rocker",
  "skater",
] as const;
// The people who live in the towns, and the special guests.
export const TOWN_LOOKS = [
  "baker",
  "scientist",
  "student",
  "elder",
  "fisher",
  "frontman",
  "quarterback",
  "tennis",
] as const;
export type HobbyLook = (typeof HOBBY_LOOKS)[number];
export type RoleLook = (typeof ROLE_LOOKS)[number];
export type TownLook = (typeof TOWN_LOOKS)[number];
export type Look =
  | "attendant"
  | "builder"
  | HobbyLook
  | RoleLook
  | TownLook;

/** Is this how someone in a town, or a special guest, dresses? */
export function isTownLook(look: Look): look is TownLook {
  return (TOWN_LOOKS as readonly string[]).includes(look);
}

/** Is this how someone on the Hobbies planet dresses? */
export function isHobbyLook(look: Look): look is HobbyLook {
  return (HOBBY_LOOKS as readonly string[]).includes(look);
}

/** A page to open, and what the prompt calls it. */
export type Link = { url: string; label: string };
// The keys that open someone's links: the number keys, first link
// first.
export const LINK_KEYS = ["1", "2", "3", "4"];

/**
 * Someone you can walk up to and talk to, a box of text at a time.
 * Each stands on a planet: out in the open, at a direction from
 * its center like a landmark; inside a venue, at `at` (x, z) on
 * its floor; outside a hut, at `at` (x, z) from its middle (its
 * door faces +z); or out walking up and down a town's road (see
 * Wander).
 */
export type Npc = {
  id: string;
  planet: string; // the id of the planet they stand on
  name: string;
  look: Look;
  voice: Voice; // how they sound, read aloud (see voice.ts)
  about: string; // what they tell you about, under their name
  lines: string[];
  // Pages to open, if any: 1 opens the first, 2 the second, and
  // so on (see LINK_KEYS).
  links?: Link[];
  // Off the beaten path, for the curious to find: no trail leads
  // to them.
  secret?: boolean;
} & (
  // `faces`: the spot (a direction from the center) they turn to,
  // if not the camera's side.
  | { direction: Vec3; faces?: Vec3 }
  | { venue: VenueId; at: [number, number] }
  | { hut: string; at: [number, number] }
  | { wander: Wander }
);

/**
 * A walk up and down one of a town's roads (see roadsOn): from
 * `from` units out of the square to `to`, `side` units left of
 * its middle (right, below 0), and back, stopping for a moment at
 * each end.
 */
export type Wander = {
  road: number;
  from: number;
  to: number;
  side: number;
};

// People out walking keep to the edge of the road, like a
// sidewalk, leaving the middle clear to get past them.
const SIDEWALK = ROAD_WIDTH / 2 - 0.45;

const instagram = (handle: string): Link => ({
  url: `https://www.instagram.com/${handle}/`,
  label: `Open @${handle}`,
});

export const NPCS: Npc[] = [
  // On the Welcome planet, at the door of Vivek's hut: who Vivek
  // is, and how to get in touch.
  {
    id: "nova",
    planet: "welcome",
    hut: "welcome",
    at: [-1.05, 1.7],
    name: "Nova",
    look: "guide",
    voice: { low: false, warm: true },
    about: "About Vivek",
    lines: [
      "Welcome to the galaxy! I'm Nova. This whole place belongs " +
        "to Vivek Dadi.",
      "Vivek is a junior studying Computer Science at Penn State, " +
        "with an intended minor in Math.",
      "Vivek is most interested in AI/ML, the ethical use of AI, and " +
        "building software that makes a real, upfront difference for " +
        "people.",
      "Right now, Vivek is looking for part-time roles in Fall 2027 " +
        "and Spring 2028, and full-time roles after graduating in May " +
        "2028: software engineering, product management, or AI/ML.",
      "Hop on the Launch Star to see Vivek's projects, experience, " +
        "and hobbies, or use the keys below to get in touch!",
    ],
    links: [
      { url: "https://github.com/vdadd", label: "Open GitHub" },
      {
        url: "https://www.linkedin.com/in/vivek-dadi/",
        label: "Open LinkedIn",
      },
      { url: "mailto:vivekdadi05@gmail.com", label: "Email Vivek" },
      // Served from public/, at the site's root.
      { url: "/Vivek_Dadi_Resume.pdf", label: "Open résumé" },
    ],
  },
  {
    id: "parker",
    planet: "projects",
    direction: [0.84, 0.45, 0.3],
    name: "Parker",
    look: "attendant",
    voice: { low: true, warm: true },
    about: "Smart Parking System",
    lines: [
      "Welcome to the lot! I look after the Smart Parking System, " +
        "a desktop app Vivek built for running a parking lot, " +
        "written in Java with Swing.",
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
    voice: { low: true, pitch: 0.85, warm: true },
    about: "GalaxyPortfolio",
    lines: [
      "Hey, you made it! This whole little galaxy is Vivek's " +
        "project: a portfolio website you can walk around in.",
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
      "Want to see how it's all put together? Press 1 to open the " +
        "code on GitHub!",
    ],
    links: [
      {
        url: "https://github.com/vdadd/GalaxyPortfolio",
        label: "Open on GitHub",
      },
    ],
  },
  // On the Hobbies planet, one in each venue, telling you what
  // Vivek likes to do.
  {
    id: "riff",
    planet: "interests",
    venue: "music",
    at: [1.35, 0.5],
    name: "Riff",
    look: "musician",
    voice: { low: true, warm: true },
    about: "Music",
    lines: [
      "Welcome to the bandstand! Vivek has been playing instruments " +
        "for almost ten years.",
      "The last three of those have been on acoustic guitar. Next on " +
        "Vivek's wish list: a Fender. It'd look great on that stand!",
      "Vivek loves listening to music too, and it mostly falls on " +
        "two sides: indie rock and alternative, and R&B and trap soul.",
      "They're closer than they sound. Both lean moody and laid-back, " +
        "and a lot of Vivek's favorites live right where alternative " +
        "and dark R&B blur together.",
      "Press 1 to hear what Vivek's listening to on Spotify!",
    ],
    links: [
      {
        url: "https://open.spotify.com/user/rv50hekvcnrp3rsnm0l4rfvme",
        label: "Open Spotify",
      },
    ],
  },
  {
    id: "max",
    planet: "interests",
    venue: "gym",
    at: [-1.4, 0.8],
    name: "Max",
    look: "lifter",
    voice: { low: true, pitch: 0.85, warm: true },
    about: "Lifting",
    lines: [
      "Hey, welcome to the gym! Vivek has been lifting for about two " +
        "years now, and is one of the regulars here.",
      "Vivek always says it's done more than build muscle: lifting " +
        "has been a big confidence boost.",
      "Vivek's favorite day? Back and biceps. Pull days, every time!",
      "Between sets, there's posting to do. @vdadfit is Vivek's " +
        "fitness page, full of relatable, funny gym content.",
      "Soon the page is branching out into funny content in general, " +
        "too. Press 1 to check it out!",
    ],
    links: [instagram("vdadfit")],
  },
  {
    id: "blitz",
    planet: "interests",
    venue: "football",
    at: [-1, 1.3],
    name: "Blitz",
    look: "fan",
    voice: { low: false, rate: 1.1, warm: true },
    about: "Football",
    lines: [
      "Just in time for kickoff! Grab a seat in the stands.",
      "Sundays are for the Steelers, Vivek's hometown team. Black " +
        "and gold, all the way!",
      "And Saturdays are for college football, which means Penn " +
        "State, of course.",
      "Whoever's playing, there's always a seat saved for Vivek.",
    ],
  },
  {
    id: "pixel",
    planet: "interests",
    venue: "games",
    at: [0.3, 0.6],
    name: "Pixel",
    look: "gamer",
    voice: { low: false, pitch: 1.1, warm: true },
    about: "Video games",
    lines: [
      "Welcome to the arcade! Vivek's taste in games is all over the " +
        "map, and I love it.",
      "Vivek grew up on story games: Super Mario Galaxy, Pokémon on " +
        "the 3DS, and Wizard101.",
      "That's where the love of old low-poly games comes from. Now " +
        "Vivek loves ROM-hacking classics like Spyro the Dragon, " +
        "Crash Bandicoot, and Super Mario 64.",
      "These days, you'll find Vivek dropping into Fortnite, " +
        "clutching rounds in VALORANT and building in Minecraft.",
      "Ever notice the low-poly look all over this galaxy? Now you " +
        "know where it comes from.",
    ],
  },
  // On the Experience planet, one in each venue, telling you about
  // Vivek's role there.
  {
    id: "hex",
    planet: "experience",
    venue: "hackpsu",
    at: [1.5, 0.7],
    name: "Hex",
    look: "hacker",
    voice: { low: false, rate: 1.08, warm: true },
    about: "HackPSU",
    lines: [
      "Welcome to HackPSU! We run Penn State's largest hackathon, " +
        "twice a year.",
      "As our Director of Communications, Vivek handles our " +
        "messaging to students, school departments, hackers, and " +
        "other universities.",
      "Before that, Vivek was on our marketing team, making content " +
        "and tracking analytics to grow our reach online.",
      "Press 1 for our website, or 2 for our Instagram!",
    ],
    links: [
      { url: "https://hackpsu.org/", label: "Open hackpsu.org" },
      instagram("hack_psu"),
    ],
  },
  {
    id: "atlas",
    planet: "experience",
    venue: "ccsg",
    at: [1.2, 1.0],
    name: "Atlas",
    look: "delegate",
    voice: { low: true, warm: true },
    about: "CCSG",
    lines: [
      "Welcome to CCSG, the student government council for Penn " +
        "State's Commonwealth Campuses!",
      "As our Director of Student Affairs, Vivek coordinates student " +
        "life, advocacy, and programming across the campuses.",
      "Vivek also sits on our Constitutional Review Committee. Press " +
        "1 to find us on Instagram!",
    ],
    links: [instagram("ccsg_psu")],
  },
  {
    id: "dink",
    planet: "experience",
    venue: "pickleball",
    at: [-1.9, -0.3],
    name: "Dink",
    look: "athlete",
    voice: { low: false, warm: true },
    about: "Pickleball Club",
    lines: [
      "Grab a paddle! Welcome to the Behrend Pickleball Club.",
      "Vivek was our Vice President, then our President, and ran our " +
        "intramural tournaments all semester.",
      "Vivek also teamed up with other clubs to get more students " +
        "out and active. Press 1 for our Instagram!",
    ],
    links: [instagram("pickleballatpsb")],
  },
  {
    id: "euler",
    planet: "experience",
    venue: "math-ta",
    at: [-1.3, -1.1],
    name: "Euler",
    look: "tutor",
    voice: { low: true, rate: 0.95, warm: true },
    about: "Teaching Assistant",
    lines: [
      "Hi! Vivek was an Undergraduate Teaching Assistant here, for " +
        "Calculus I and II (MATH 140 and 141).",
      "Vivek graded and helped students strengthen the algebra, " +
        "geometry, and trig underneath calculus, so they're ready " +
        "for the math classes that build on it.",
    ],
  },
  {
    id: "sage",
    planet: "experience",
    venue: "behrend-sga",
    at: [0, -1.5],
    name: "Sage",
    look: "senator",
    voice: { low: false, warm: true },
    about: "Behrend SGA",
    lines: [
      "Welcome to Behrend's Student Government Association!",
      "As a Senator, Vivek advocated for students, connected them " +
        "with administrators, and voted on Senate business.",
      "Press 1 to see what we're up to on Instagram!",
    ],
    links: [instagram("behrend_sga")],
  },
  // ---- Special guests ----
  // Real people who stopped by, each with a page to learn more.
  {
    id: "jesse",
    planet: "interests",
    venue: "music",
    at: [-0.35, -0.05],
    name: "Jesse Rutherford",
    look: "frontman",
    voice: { low: true, pitch: 0.95, rate: 0.95 },
    about: "Special guest",
    lines: [
      "Oh, hey. I'm Jesse Rutherford. I sing in The Neighbourhood.",
      "We started out in Newbury Park, California, back in 2011. " +
        "Moody, a little dark, a lot of black and white.",
      "Somebody on this planet has our songs on repeat. I'm not " +
        "naming names.",
      "Press 1 to learn more about me, or 2 for the band.",
    ],
    links: [
      {
        url: "https://en.wikipedia.org/wiki/Jesse_Rutherford",
        label: "Learn more about me",
      },
      {
        url: "https://en.wikipedia.org/wiki/The_Neighbourhood",
        label: "About The Neighbourhood",
      },
    ],
  },
  {
    id: "aaron",
    planet: "interests",
    venue: "football",
    at: [0.2, 1.5],
    name: "Aaron Rodgers",
    look: "quarterback",
    voice: { low: true, pitch: 0.9 },
    about: "Special guest",
    lines: [
      "Aaron Rodgers, quarterback. Mind if I warm up here?",
      "Four MVP awards, and a ring from Super Bowl XLV. Green Bay, " +
        "New York, then Pittsburgh: I've thrown a lot of footballs " +
        "in a lot of places.",
      "I hear someone around here bleeds black and gold. Good " +
        "taste.",
      "Press 1 to learn more about me.",
    ],
    links: [
      {
        url: "https://en.wikipedia.org/wiki/Aaron_Rodgers",
        label: "Learn more about me",
      },
    ],
  },
  {
    id: "roger",
    planet: "experience",
    venue: "pickleball",
    at: [0, 1.9],
    name: "Roger Federer",
    look: "tennis",
    voice: { low: true, pitch: 1, warm: true },
    about: "Special guest",
    lines: [
      "Hello! Roger Federer. I used to play a little tennis.",
      "Twenty Grand Slam singles titles, eight of them at " +
        "Wimbledon.",
      "Pickleball, though? Smaller court, same footwork. I came to " +
        "see what all the fuss is about.",
      "Press 1 to learn more about me.",
    ],
    links: [
      {
        url: "https://en.wikipedia.org/wiki/Roger_Federer",
        label: "Learn more about me",
      },
    ],
  },

  // ---- Townspeople ----
  // Out walking Welcome's roads (0 to Projects, 1 to Experience,
  // 2 to Hobbies) and the Hobbies town's (1 the bandstand, 2 the
  // gym, 3 the football field, 4 the arcade).
  {
    id: "pip",
    planet: "welcome",
    wander: { road: 1, from: 5.5, to: 14, side: -SIDEWALK },
    name: "Pip",
    look: "baker",
    voice: { low: false, pitch: 1.15, warm: true },
    about: "Town baker",
    lines: [
      "Morning! Or afternoon. The sun never moves here, so I just " +
        "bake whenever.",
      "Today's special is a croissant shaped like a Launch Star. " +
        "It does not launch. I checked.",
    ],
  },
  {
    id: "ada",
    planet: "welcome",
    wander: { road: 0, from: 9, to: 18, side: SIDEWALK },
    name: "Ada",
    look: "scientist",
    voice: { low: false, rate: 1.1 },
    about: "Tinkerer",
    lines: [
      "Careful, everything past here runs on prototypes and hope.",
      "I taught my toaster version control. Now it won't stop " +
        "branching.",
      "Rumor says a bug lives on the far side of the Projects " +
        "planet. I've been trying to reproduce it for weeks.",
    ],
  },
  {
    id: "rory",
    planet: "welcome",
    wander: { road: 1, from: 11, to: 19, side: SIDEWALK },
    name: "Rory",
    look: "student",
    voice: { low: true, rate: 1.1 },
    about: "Student",
    lines: [
      "Midterms, two club meetings and a hackathon this weekend. " +
        "Sleep is optional, right?",
      "The Launch Star at the end of this road goes to the " +
        "Experience planet. Lots of club stuff over there.",
    ],
  },
  {
    id: "mo",
    planet: "welcome",
    wander: { road: 0, from: 5.5, to: 10, side: -SIDEWALK },
    name: "Mo",
    look: "elder",
    voice: { low: true, pitch: 0.75, rate: 0.85 },
    about: "Old-timer",
    lines: [
      "Back in my day, this planet was half the size. Then it " +
        "grew. Planets do that.",
      "Folks say someone sits fishing by the pond on the far side. " +
        "Never caught a thing, apparently.",
    ],
  },
  {
    id: "jojo",
    planet: "welcome",
    wander: { road: 2, from: 11, to: 16, side: SIDEWALK },
    name: "Jojo",
    look: "skater",
    voice: { low: false, rate: 1.12 },
    about: "Local",
    lines: [
      "This end of town is where everyone's hobbies spill out " +
        "into the street.",
      "Records, games, a giant dumbbell... Keep going and the " +
        "Launch Star takes you to the Hobbies planet.",
    ],
  },
  {
    id: "tempo",
    planet: "interests",
    wander: { road: 1, from: 4.5, to: 13, side: SIDEWALK },
    name: "Tempo",
    look: "rocker",
    voice: { low: true, rate: 0.95 },
    about: "Local",
    lines: [
      "Shh, listen. You can hear the band all the way down here.",
      "I'd join them, but I only know one chord. It's a good " +
        "chord, though.",
    ],
  },
  {
    id: "rep",
    planet: "interests",
    wander: { road: 2, from: 4.5, to: 15, side: -SIDEWALK },
    name: "Rep",
    look: "gymgoer",
    voice: { low: true, pitch: 0.8 },
    about: "Local",
    lines: [
      "I'm not saying I live at the gym. I'm saying my mail goes " +
        "there.",
      "Today's leg day. That's why I'm walking like this.",
    ],
  },
  {
    id: "sunday",
    planet: "interests",
    wander: { road: 3, from: 5, to: 18, side: SIDEWALK },
    name: "Sunday",
    look: "fan",
    voice: { low: false, rate: 1.12 },
    about: "Local",
    lines: [
      "Is it game day? It's always game day if you believe hard " +
        "enough.",
      "Hold on, is that who I think it is on the field?",
    ],
  },
  {
    id: "combo",
    planet: "interests",
    wander: { road: 4, from: 4.5, to: 12, side: -SIDEWALK },
    name: "Combo",
    look: "student",
    voice: { low: true, pitch: 1.1 },
    about: "Local",
    lines: [
      "Just beat my high score. Then my high score beat me.",
      "The arcade's at the end of this road. Bring snacks.",
    ],
  },

  // ---- Off the beaten path ----
  {
    id: "gil",
    secret: true,
    planet: "welcome",
    direction: [-0.854, 0.139, -0.502],
    faces: [-0.85, -0.18, -0.5],
    name: "Gil",
    look: "fisher",
    voice: { low: true, pitch: 0.85, rate: 0.85 },
    about: "Fishing",
    lines: [
      "Shh, you'll scare the fish. Not that there are any.",
      "Three years at this pond and I haven't caught a thing. Best " +
        "hobby I've ever had.",
      "You walked all the way round here? You're the curious type. " +
        "Vivek would like you.",
    ],
  },
  {
    id: "null",
    secret: true,
    planet: "projects",
    direction: [-0.4, -0.75, -0.53],
    name: "Null",
    look: "scientist",
    voice: { low: false, pitch: 1.45, rate: 1.05 },
    about: "???",
    lines: [
      "Oh! You found me. I'm the one bug Vivek never fixed.",
      "Don't tell anyone I'm back here. I've been living rent-free " +
        "in the code since version one.",
      "Here's a tip for your trouble: press C to see a whole planet " +
        "at once. Good for finding more of us.",
    ],
  },
  {
    id: "ollie",
    secret: true,
    planet: "experience",
    direction: [0.55, -0.62, -0.56],
    name: "Ollie",
    look: "student",
    voice: { low: true, pitch: 1.05, rate: 0.92 },
    about: "Skipping a meeting",
    lines: [
      "Shh! I'm skipping a club meeting back here.",
      "Don't tell Vivek. Vivek never skips. It's honestly a lot " +
        "of pressure.",
    ],
  },
];


const spots = new Map<string, Placement>();

/**
 * Where `npc` stands, from their planet's center. Out in the open,
 * they face the side the camera sees; in a venue, out of its
 * front; by a hut, out from its door. Worked out once, then kept.
 */
export function spotOf(npc: Npc) {
  let spot = spots.get(npc.id);
  if (!spot) {
    const planet = PLANETS.find((p) => p.id === npc.planet);
    if (!planet) throw new Error(`No planet "${npc.planet}"`);
    if ("direction" in npc) {
      spot = standFacingView(
        planet,
        npc.direction,
        NPC_BODY.radius,
        npc.faces,
      );
    } else if ("wander" in npc) {
      // Where their walk starts, facing on down the road.
      const { road, from, to, side } = npc.wander;
      const path = roadsOn(planet)[road];
      const start = besideRoad(planet, path, from, side).beside;
      const ahead = besideRoad(planet, path, to, side).beside;
      spot = standFacingView(
        planet,
        [start.x, start.y, start.z],
        NPC_BODY.radius,
        [ahead.x, ahead.y, ahead.z],
      );
    } else if ("hut" in npc) {
      const home = homeOf(npc.planet, npc.hut, (landmark) =>
        landmark.kind === "hut" && landmark.id === npc.hut,
      );
      // Drop them on the ground there, since the ground curves away
      // from the hut, and face them out past the door.
      const { position, quaternion } = landmarkSpot(planet, home);
      const [x, z] = npc.at;
      const feet = new Vector3(x, 0, z)
        .applyQuaternion(quaternion)
        .add(position);
      const ahead = doorOf(planet, home, 6);
      spot = standFacingView(
        planet,
        [feet.x, feet.y, feet.z],
        NPC_BODY.radius,
        [ahead.x, ahead.y, ahead.z],
      );
    } else {
      const { venue } = npc;
      const home = homeOf(npc.planet, venue, (landmark) =>
        landmark.kind === "venue" && landmark.venue === venue,
      );
      const { position, quaternion } = landmarkSpot(planet, home);
      const [x, z] = npc.at;
      spot = {
        position: new Vector3(x, VENUES[venue].floor, z)
          .applyQuaternion(quaternion)
          .add(position),
        quaternion: quaternion.clone(),
      };
    }
    spots.set(npc.id, spot);
  }
  return spot;
}

/**
 * Where people out walking are right now (see Npcs.tsx), by id:
 * their feet, from their planet's center.
 */
export const walkers = new Map<string, Vector3>();

/** Where someone's feet are right now, from their planet's center. */
export function feetOf(npc: Npc) {
  return walkers.get(npc.id) ?? spotOf(npc).position;
}

/** The landmark on `planetId` that someone lives in or by. */
function homeOf(
  planetId: string,
  name: string,
  test: (landmark: Landmark) => boolean,
) {
  const home = (LANDMARKS[planetId] ?? []).find(test);
  if (!home) throw new Error(`No ${name} on "${planetId}"`);
  return home;
}
