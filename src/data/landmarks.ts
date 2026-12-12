import { Vector3 } from "three";
import { standFacingView, type Placement } from "../utils/placement";
import type { Clearing } from "../utils/scatter";
import { EXPERIENCE } from "./experience";
import { LAUNCH_STAR_DIRECTION, type Planet } from "./planets";
import { DEN } from "./solids";
import { VENUES, isVenueId, type VenueId } from "./venues";

type Vec3 = [number, number, number];

/** What a den on the Hobbies planet is for. */
export type Hobby = "music" | "football" | "games";

// Each landmark stands at a direction from its planet's center. The
// directions were picked (by a search) on fairly flat ground, spread
// out round the planet: at least 3 units of open ground between any
// two landmarks, and clear of the Launch Star, ponds and people.
export type Landmark = { direction: Vec3 } & (
  | { kind: "signpost"; arrows: { label: string; to: string }[] }
  | {
      kind: "hut";
      roof: string;
      size?: number;
      sign?: string[];
      flag?: string;
      // Given when someone stands at the door: they find the hut by
      // it, and its trail comes right up to the step.
      id?: string;
    }
  | { kind: "workshop" }
  | {
      // An open hut you walk into, with someone inside.
      kind: "den";
      hobby: Hobby;
      roof: string;
      sign: string[]; // on the front, over the way in
      link?: string; // clicking the sign opens this
    }
  | {
      // A place built for one thing, with people busy inside (see
      // venues.ts).
      kind: "venue";
      venue: VenueId;
      sign: string[];
      link?: string; // clicking the sign opens this
    }
);

/** How far each kind reaches from its middle, in units. */
const FOOTPRINT: Record<Exclude<Landmark["kind"], "venue">, number> = {
  signpost: 1.2,
  hut: 2.5,
  workshop: 4,
  den: 3,
};

/** How far a landmark reaches from its middle, in units. */
export function footprintOf(landmark: Landmark) {
  return landmark.kind === "venue"
    ? VENUES[landmark.venue].footprint
    : FOOTPRINT[landmark.kind];
}

// One spot per Experience venue. Add a spot when you add an entry.
// The nearest to where you land comes first.
const VENUE_SPOTS: Vec3[] = [
  [-0.8, 0.52, -0.31],
  [-0.33, 0.85, 0.41],
  [-0.86, -0.49, 0.13],
  [0.06, 0.93, -0.36],
  [-0.77, 0.23, 0.59],
];

/** Every planet's landmarks, by planet id. */
export const LANDMARKS: Record<string, Landmark[]> = {
  welcome: [
    {
      kind: "signpost",
      direction: [-0.32, 0.07, 0.95],
      arrows: [
        { label: "Projects", to: "projects" },
        { label: "Experience", to: "experience" },
        { label: "Hobbies", to: "interests" },
      ],
    },
    {
      // Vivek's hut, with a guide at the door.
      kind: "hut",
      id: "welcome",
      direction: [-0.54, 0.55, 0.64],
      roof: "#e0574a",
      size: 0.8,
      sign: ["Vivek Dadi", "CS @ Penn State", "Class of 2028"],
    },
  ],
  projects: [{ kind: "workshop", direction: [-0.53, 0.77, 0.35] }],
  experience: EXPERIENCE.map((entry, i) => {
    if (!isVenueId(entry.id)) throw new Error(`No venue for ${entry.id}`);
    return {
      kind: "venue",
      venue: entry.id,
      direction: VENUE_SPOTS[i],
      // The newest role goes on the sign.
      sign: [entry.name, entry.roles[0].title, entry.roles[0].dates],
    };
  }),
  // Dens: their open fronts face the Launch Star (see landmarkSpot).
  interests: [
    {
      kind: "den",
      hobby: "music",
      direction: [-0.56, 0.79, 0.24],
      roof: "#8e6bd8",
      sign: ["MUSIC ROOM"],
    },
    {
      kind: "venue",
      venue: "gym",
      direction: [0.94, 0.23, -0.25],
      sign: ["@vdadfit", "my fitness page", "click to visit"],
      link: "https://www.instagram.com/vdadfit/",
    },
    {
      kind: "den",
      hobby: "football",
      direction: [-0.92, -0.39, -0.03],
      roof: "#f2b632",
      sign: ["GAME DAY"],
    },
    {
      kind: "den",
      hobby: "games",
      direction: [-0.31, -0.43, 0.85],
      roof: "#3fb8c9",
      sign: ["GAME ROOM"],
    },
  ],
};

/** Ground that trees and rocks must leave open on a planet. */
export function clearingsFor(planetId: string): Clearing[] {
  const landmarks = LANDMARKS[planetId] ?? [];
  return [
    { direction: LAUNCH_STAR_DIRECTION, reach: 2 },
    ...landmarks.map((landmark) => ({
      direction: landmark.direction,
      reach: footprintOf(landmark),
    })),
  ];
}

const spots = new Map<Landmark, Placement>();

/**
 * Where a landmark stands on `planet`. Most face the spot where
 * the camera parks; a den's or venue's way in faces the Launch
 * Star, the way you walk up from. Worked out once, then kept.
 */
export function landmarkSpot(planet: Planet, landmark: Landmark) {
  let spot = spots.get(landmark);
  if (!spot) {
    const walkIn = landmark.kind === "den" || landmark.kind === "venue";
    const toward = walkIn ? LAUNCH_STAR_DIRECTION : undefined;
    const { direction } = landmark;
    const footprint = footprintOf(landmark);
    spot = standFacingView(planet, direction, footprint, toward);
    spots.set(landmark, spot);
  }
  return spot;
}

/**
 * Does a landmark's trail come up to its front? A den's or venue's
 * does, and so does a hut's when someone stands at its door.
 */
export function hasDoorway(landmark: Landmark) {
  if (landmark.kind === "den" || landmark.kind === "venue") return true;
  return landmark.kind === "hut" && landmark.id !== undefined;
}

// How far out from its middle a hut's door step reaches, at full
// size (see Hut.tsx).
const HUT_STEP = 1.82;

/** Where a landmark's way in meets the ground, along it (x, z). */
function entranceOf(home: Landmark): [number, number] {
  if (home.kind === "hut") return [0, HUT_STEP * (home.size ?? 1)];
  if (home.kind === "venue") return VENUES[home.venue].door;
  return [0, DEN.depth / 2 + DEN.stepDepth * DEN.steps];
}

/**
 * The ground `out` units in front of a den's or venue's bottom
 * step or a hut's door step, as a direction from its planet's
 * center: where its path comes in.
 */
export function doorOf(planet: Planet, home: Landmark, out: number) {
  const spot = landmarkSpot(planet, home);
  const [x, z] = entranceOf(home);
  return new Vector3(x, 0, z + out)
    .applyQuaternion(spot.quaternion)
    .add(spot.position)
    .normalize();
}
