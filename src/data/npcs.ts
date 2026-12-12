import { Vector3 } from "three";
import { standFacingView, type Placement } from "../utils/placement";
import {
  LANDMARKS,
  doorOf,
  landmarkSpot,
  type Hobby,
  type Landmark,
} from "./landmarks";
import { PLANETS } from "./planets";
import { DEN, NPC_BODY } from "./solids";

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
] as const;
export type HobbyLook = (typeof HOBBY_LOOKS)[number];
export type RoleLook = (typeof ROLE_LOOKS)[number];
export type Look = "attendant" | "builder" | HobbyLook | RoleLook;

/** Is this how someone on the Hobbies planet dresses? */
export function isHobbyLook(look: Look): look is HobbyLook {
  return (HOBBY_LOOKS as readonly string[]).includes(look);
}

/** A page to open, and what the prompt calls it. */
export type Link = { url: string; label: string };
// The keys that open someone's links, first link first. They sit
// side by side on the keyboard.
export const LINK_KEYS = ["F", "G", "H", "J"];

/**
 * Someone you can walk up to and talk to, a box of text at a time.
 * Each stands on a planet: out in the open, at a direction from
 * its center like a landmark; inside a den, at `at` (x, z) on its
 * floor; or outside a hut, at `at` (x, z) from its middle (its door
 * faces +z).
 */
export type Npc = {
  id: string;
  planet: string; // the id of the planet they stand on
  name: string;
  look: Look;
  about: string; // what they tell you about, under their name
  lines: string[];
  // Pages to open, if any: F opens the first, G the second, and
  // so on (see LINK_KEYS).
  links?: Link[];
} & (
  | { direction: Vec3 }
  | { den: Hobby; at: [number, number] }
  | { hut: string; at: [number, number] }
);

// Where people stand outside a hut: by the door, on its left as
// you walk up.
const AT_THE_DOOR: [number, number] = [-1.3, 2.05];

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
    about: "About Vivek",
    lines: [
      "Welcome to the galaxy! I'm Nova. This whole place belongs " +
        "to Vivek Dadi, so let me tell you a little about Vivek.",
      "Vivek is a third-year Computer Science student at Penn " +
        "State University, with an intended minor in Math.",
      "Graduation is coming up in May 2028.",
      "Until then, Vivek is open to part-time roles for Fall 2027 " +
        "and Spring 2028, then full-time roles after graduating.",
      "The fields Vivek is most excited about: software " +
        "engineering, product management, and AI/ML.",
      "To see more, hop on the Launch Star and visit Projects, " +
        "Experience, or Hobbies & Interests!",
      "Want to get in touch? Use the keys below for Vivek's " +
        "GitHub, LinkedIn, email, and résumé.",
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
      "Want to see how it's all put together? Press F to open the " +
        "code on GitHub!",
    ],
    links: [
      {
        url: "https://github.com/vdadd/GalaxyPortfolio",
        label: "Open on GitHub",
      },
    ],
  },
  // On the Hobbies planet, one in each den, telling you what Vivek
  // likes to do.
  {
    id: "riff",
    planet: "interests",
    den: "music",
    at: [-1.15, -0.6],
    name: "Riff",
    look: "musician",
    about: "Music",
    lines: [
      "Welcome to the music room! Vivek has been playing instruments " +
        "for almost ten years.",
      "The last three of those have been on acoustic guitar. Next on " +
        "Vivek's wish list: a Fender. It'd look great on that stand!",
      "And Vivek loves listening to music. It's a well-rounded " +
        "taste, but lately it's been a lot of indie rock, " +
        "alternative, R&B and trap soul.",
      "Vivek's favorite artist of all time? Mac DeMarco. No contest.",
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
      "Hey, welcome to the gym! Vivek has been lifting for about two " +
        "years now, and is one of the regulars here.",
      "Vivek always says it's done more than build muscle: lifting " +
        "has been a big confidence boost.",
      "Vivek's favorite day? Back and biceps. Pull days, every time!",
      "Between sets, there's posting to do. @vdadfit is Vivek's " +
        "fitness page, full of relatable, funny gym content.",
      "Soon the page is branching out into funny content in general, " +
        "too. Press F to check it out!",
    ],
    links: [instagram("vdadfit")],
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
      "Just in time for kickoff! Grab a seat.",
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
    den: "games",
    at: [0.05, -0.75],
    name: "Pixel",
    look: "gamer",
    about: "Video games",
    lines: [
      "Pull up a chair! Vivek's taste in games is all over the map, " +
        "and I love it.",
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
  // On the Experience planet, one at the door of each hut, telling
  // you about Vivek's role there.
  {
    id: "hex",
    planet: "experience",
    hut: "hackpsu",
    at: AT_THE_DOOR,
    name: "Hex",
    look: "hacker",
    about: "HackPSU",
    lines: [
      "Welcome to HackPSU! We run Penn State's largest student-run " +
        "hackathon.",
      "Vivek has been our Communications Director since December " +
        "2026, running our communications and messaging.",
      "That means getting hackathon news out to Penn State students, " +
        "school departments, and other universities.",
      "Before that, from August to December 2026, Vivek was a " +
        "Marketing Organizer, promoting the hackathon across social " +
        "media.",
      "Want to see what we're up to? Press F for our website, or G " +
        "for our Instagram!",
    ],
    links: [
      { url: "https://hackpsu.org/", label: "Open hackpsu.org" },
      instagram("hack_psu"),
    ],
  },
  {
    id: "atlas",
    planet: "experience",
    hut: "ccsg",
    at: AT_THE_DOOR,
    name: "Atlas",
    look: "delegate",
    about: "CCSG",
    lines: [
      "Welcome to CCSG, the Council of Commonwealth Student " +
        "Governments!",
      "We serve students at Penn State's Commonwealth Campuses.",
      "Vivek has been our Student Affairs Director since September " +
        "2026.",
      "Working with our delegates, Vivek makes sure students at " +
        "every Penn State campus are accounted for.",
      "In student affairs, Vivek works to improve students' lives " +
        "outside the classroom.",
      "Press F to see what we're up to on Instagram!",
    ],
    links: [instagram("ccsg_psu")],
  },
  {
    id: "dink",
    planet: "experience",
    hut: "pickleball",
    at: AT_THE_DOOR,
    name: "Dink",
    look: "athlete",
    about: "Pickleball Club",
    lines: [
      "Grab a paddle! Welcome to the Penn State Behrend Pickleball " +
        "Club.",
      "Vivek was our Vice President in fall 2025, then our President " +
        "in spring 2026.",
      "Vivek ran our intramural tournaments throughout the semester.",
      "Vivek also worked with other clubs to get more students " +
        "involved and active.",
      "Press F to check out the club on Instagram!",
    ],
    links: [instagram("pickleballatpsb")],
  },
  {
    id: "sage",
    planet: "experience",
    hut: "behrend-sga",
    at: AT_THE_DOOR,
    name: "Sage",
    look: "senator",
    about: "Behrend SGA",
    lines: [
      "Welcome to the Penn State Behrend Student Government " +
        "Association!",
      "Vivek served as one of our Senators from September 2025 to " +
        "May 2026.",
      "As a Senator, Vivek advocated for students and served as a " +
        "liaison between the student body and administrators.",
      "Vivek was a voting member of the Senate, too.",
      "Press F to visit Behrend SGA on Instagram!",
    ],
    links: [instagram("behrend_sga")],
  },
];


const spots = new Map<string, Placement>();

/**
 * Where `npc` stands, from their planet's center. Out in the open,
 * they face the side the camera sees; in a den, out of its front;
 * by a hut, out from its door. Worked out once, then kept.
 */
export function spotOf(npc: Npc) {
  let spot = spots.get(npc.id);
  if (!spot) {
    const planet = PLANETS.find((p) => p.id === npc.planet);
    if (!planet) throw new Error(`No planet "${npc.planet}"`);
    if ("direction" in npc) {
      spot = standFacingView(planet, npc.direction, NPC_BODY.radius);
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
      const { den } = npc;
      const home = homeOf(npc.planet, `${den} den`, (landmark) =>
        landmark.kind === "den" && landmark.hobby === den,
      );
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
