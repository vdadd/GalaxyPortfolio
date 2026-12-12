import { Vector3 } from "three";
import { standFacingView, type Placement } from "../utils/placement";
import type { Clearing } from "../utils/scatter";
import { EXPERIENCE } from "./experience";
import { LAUNCH_STAR_DIRECTION, type Planet } from "./planets";
import { DEN } from "./solids";

type Vec3 = [number, number, number];

/** What a den on the Hobbies planet is for. */
export type Hobby = "music" | "gym" | "football" | "games";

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
);

/** How far each kind reaches from its middle, in units. */
export const FOOTPRINT: Record<Landmark["kind"], number> = {
  signpost: 1.2,
  hut: 2.5,
  workshop: 4,
  den: 3,
};

// One spot per Experience hut. Add a spot when you add an entry.
// The nearest to where you land comes first.
const HUT_SPOTS: Vec3[] = [
  [-0.7, 0.26, 0.66],
  [-0.49, 0.79, -0.38],
  [-0.97, 0.2, -0.1],
  [-0.35, 0.86, 0.37],
  [-0.85, -0.53, 0.04],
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
  experience: EXPERIENCE.map((entry, i) => ({
    kind: "hut",
    id: entry.id,
    direction: HUT_SPOTS[i],
    roof: entry.roof,
    flag: entry.roof,
    // The newest role goes on the sign.
    sign: [entry.name, entry.roles[0].title, entry.roles[0].dates],
  })),
  // Dens: their open fronts face the Launch Star (see landmarkSpot).
  interests: [
    {
      kind: "den",
      hobby: "music",
      direction: [0.94, 0.23, -0.25],
      roof: "#8e6bd8",
      sign: ["MUSIC ROOM"],
    },
    {
      kind: "den",
      hobby: "gym",
      direction: [-0.44, -0.65, 0.62],
      roof: "#d64b3f",
      sign: ["@vdadfit", "my fitness page", "click to visit"],
      link: "https://www.instagram.com/vdadfit/",
    },
    {
      kind: "den",
      hobby: "football",
      direction: [-0.75, 0.61, -0.25],
      roof: "#f2b632",
      sign: ["GAME DAY"],
    },
    {
      kind: "den",
      hobby: "games",
      direction: [-0.82, 0.16, 0.54],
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
      reach: FOOTPRINT[landmark.kind],
    })),
  ];
}

const spots = new Map<Landmark, Placement>();

/**
 * Where a landmark stands on `planet`. Most face the spot where
 * the camera parks; a den's open front faces the Launch Star, the
 * way you walk up from. Worked out once, then kept.
 */
export function landmarkSpot(planet: Planet, landmark: Landmark) {
  let spot = spots.get(landmark);
  if (!spot) {
    const toward =
      landmark.kind === "den" ? LAUNCH_STAR_DIRECTION : undefined;
    const { direction, kind } = landmark;
    spot = standFacingView(planet, direction, FOOTPRINT[kind], toward);
    spots.set(landmark, spot);
  }
  return spot;
}

/**
 * Does a landmark's trail come up to its front? A den's does, and
 * so does a hut's when someone stands at its door.
 */
export function hasDoorway(landmark: Landmark) {
  if (landmark.kind === "den") return true;
  return landmark.kind === "hut" && landmark.id !== undefined;
}

// How far out from its middle a hut's door step reaches, at full
// size (see Hut.tsx).
const HUT_STEP = 1.82;

/**
 * The ground `out` units in front of a den's bottom step or a hut's
 * door step, as a direction from its planet's center: where its
 * path comes in.
 */
export function doorOf(planet: Planet, home: Landmark, out: number) {
  const spot = landmarkSpot(planet, home);
  const front =
    home.kind === "hut"
      ? HUT_STEP * (home.size ?? 1)
      : DEN.depth / 2 + DEN.stepDepth * DEN.steps;
  return new Vector3(0, 0, front + out)
    .applyQuaternion(spot.quaternion)
    .add(spot.position)
    .normalize();
}
