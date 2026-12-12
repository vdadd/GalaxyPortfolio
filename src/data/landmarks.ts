import { Vector3 } from "three";
import { standFacingView, type Placement } from "../utils/placement";
import type { Clearing } from "../utils/scatter";
import { EXPERIENCE } from "./experience";
import { PLANETS, starsOn, type Planet } from "./planets";
import {
  ROAD_WIDTH,
  TOWNS,
  besideRoad,
  HOBBY_PLAZA,
  HOBBY_SPOTS,
  roadsOn,
  type Focus,
  type Theme,
} from "./town";
import { VENUES, isVenueId, type VenueId } from "./venues";

type Vec3 = [number, number, number];

// Each landmark stands at a direction from its planet's center. The
// directions were picked (by a search) on fairly flat ground, spread
// out round the planet: at least 3 units of open ground between any
// two landmarks, and clear of the Launch Star, ponds and people.
// `faces`: the spot (a direction from the center) its front turns
// to, if not the usual (see landmarkSpot).
export type Landmark = { direction: Vec3; faces?: Vec3 } & (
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
      // A house in a town (see House.tsx). Its door faces the road.
      kind: "house";
      theme: Theme;
      focus?: Focus;
      level: 0 | 1 | 2;
      variant: number;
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
const FOOTPRINT: Record<"signpost" | "hut" | "workshop", number> = {
  signpost: 1.2,
  hut: 2.5,
  workshop: 4,
};

/** How far a landmark reaches from its middle, in units. */
export function footprintOf(landmark: Landmark) {
  if (landmark.kind === "venue") return VENUES[landmark.venue].footprint;
  if (landmark.kind === "house") return landmark.level === 2 ? 2.3 : 2;
  return FOOTPRINT[landmark.kind];
}

// Where the houses stand along each road: how far out from the
// square, and which side (+1 the left, walking out of town). Near
// the square they're plain; past NEAR of the way out they take on
// a little of the road's theme, and past FAR they're all about it.
export const HOUSE_SLOTS: [number, 1 | -1][] = [
  [6, 1],
  [8.5, -1],
  [11, 1],
  [13.5, -1],
  [16, 1],
  [18.5, -1],
  [21, 1],
];
const NEAR = 0.35;
const FAR = 0.58;
// No house within this many units of a Launch Star.
const STAR_ROOM = 4.5;
// Every house keeps this far from any road's middle, past half its
// width, and twice this far from another house's middle.
const HOUSE_ROOM = 1.75;
// A house's middle stands this far out from the edge of the road.
const SET_BACK = 2.2;

/**
 * The houses along a town's roads, if it has any, keeping clear of
 * the landmarks in `besides`.
 */
function townHouses(planetId: string, besides: Landmark[] = []): Landmark[] {
  const planet = PLANETS.find((p) => p.id === planetId);
  const town = TOWNS[planetId];
  if (!planet || !town) return [];
  const roads = roadsOn(planet);
  const stars = starsOn(planetId).map((star) =>
    new Vector3(...star.direction).normalize(),
  );
  const square = new Vector3(...town.plaza).normalize();
  const placed: Vector3[] = [];
  const others = besides.map((landmark) => ({
    at: new Vector3(...landmark.direction).normalize(),
    room: footprintOf(landmark) + HOUSE_ROOM + 0.5,
  }));
  // How far apart two spots on the ground are, in units.
  const apart = (a: Vector3, b: Vector3) => a.angleTo(b) * planet.radius;
  // Where roads leave the square close together, a spot by one
  // can be on another, or on a house by another: skip those.
  const roomFor = (spot: Vector3) =>
    apart(spot, square) > town.size + HOUSE_ROOM &&
    stars.every((star) => apart(spot, star) > STAR_ROOM) &&
    placed.every((other) => apart(spot, other) > HOUSE_ROOM * 2 + 0.8) &&
    others.every((other) => apart(spot, other.at) > other.room) &&
    roads.every((road) =>
      road.points.every(
        (p) => apart(spot, p) > ROAD_WIDTH / 2 + HOUSE_ROOM,
      ),
    );
  return roads.flatMap((road, r) =>
    HOUSE_SLOTS.flatMap(([along, side], k): Landmark[] => {
      if (road.bare) return [];
      if (along > road.length - STAR_ROOM) return [];
      if (along > (town.reach ?? Infinity)) return [];
      const out = side * (ROAD_WIDTH / 2 + SET_BACK);
      const spot = besideRoad(planet, road, along, out);
      if (!roomFor(spot.beside)) return [];
      placed.push(spot.beside);
      // How far out of town, as a share of the way to the last
      // house there could be.
      const span = Math.min(road.length, town.reach ?? Infinity);
      const share = along / span;
      const level = share < NEAR ? 0 : share < FAR ? 1 : 2;
      const [x, y, z] = spot.beside.toArray();
      const [fx, fy, fz] = spot.road.toArray();
      return [
        {
          kind: "house",
          direction: [x, y, z],
          faces: [fx, fy, fz],
          theme: road.theme,
          focus: road.focus,
          level,
          variant: r * HOUSE_SLOTS.length + k,
        },
      ];
    }),
  );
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
// Vivek's hut, just off Welcome's square, with a guide at the door.
const VIVEKS_HUT: Landmark = {
  kind: "hut",
  id: "welcome",
  direction: [0, 0.093, 0.996],
  faces: TOWNS.welcome.plaza,
  roof: "#e0574a",
  size: 0.8,
  sign: ["Vivek Dadi", "CS @ Penn State", "Class of 2028"],
};

export const LANDMARKS: Record<string, Landmark[]> = {
  welcome: [
    {
      // In the middle of the town square.
      kind: "signpost",
      direction: TOWNS.welcome.plaza,
      arrows: [
        { label: "Projects", to: "projects" },
        { label: "Experience", to: "experience" },
        { label: "Hobbies", to: "interests" },
      ],
    },
    VIVEKS_HUT,
    ...townHouses("welcome", [VIVEKS_HUT]),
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
  // Venues: each at the end of its road out of town, its way in
  // facing the square.
  interests: [
    {
      kind: "venue",
      venue: "music",
      direction: HOBBY_SPOTS.music,
      faces: HOBBY_PLAZA,
      sign: ["THE BANDSTAND"],
    },
    {
      kind: "venue",
      venue: "gym",
      direction: HOBBY_SPOTS.gym,
      faces: HOBBY_PLAZA,
      sign: ["@vdadfit", "my fitness page", "click to visit"],
      link: "https://www.instagram.com/vdadfit/",
    },
    {
      kind: "venue",
      venue: "football",
      direction: HOBBY_SPOTS.football,
      faces: HOBBY_PLAZA,
      sign: ["GAME DAY"],
    },
    {
      kind: "venue",
      venue: "games",
      direction: HOBBY_SPOTS.games,
      faces: HOBBY_PLAZA,
      sign: ["ARCADE"],
    },
    ...townHouses("interests"),
  ],
};

/** Ground that trees and rocks must leave open on a planet. */
export function clearingsFor(planetId: string): Clearing[] {
  const landmarks = LANDMARKS[planetId] ?? [];
  return [
    ...starsOn(planetId).map((star) => ({
      direction: star.direction,
      reach: 2,
    })),
    ...landmarks.map((landmark) => ({
      direction: landmark.direction,
      reach: footprintOf(landmark),
    })),
  ];
}

const spots = new Map<Landmark, Placement>();

/**
 * Where a landmark stands on `planet`. Most face the spot where
 * the camera parks; a venue's way in faces the Launch Star, the
 * way you walk up from; and some say what they face. Worked out
 * once, then kept.
 */
export function landmarkSpot(planet: Planet, landmark: Landmark) {
  let spot = spots.get(landmark);
  if (!spot) {
    const star = starsOn(planet.id)[0].direction;
    const toward =
      landmark.faces ?? (landmark.kind === "venue" ? star : undefined);
    const { direction } = landmark;
    const footprint = footprintOf(landmark);
    spot = standFacingView(planet, direction, footprint, toward);
    spots.set(landmark, spot);
  }
  return spot;
}

/**
 * Does a landmark's trail come up to its front? A venue's does,
 * and so does a hut's when someone stands at its door.
 */
export function hasDoorway(landmark: Landmark) {
  if (landmark.kind === "venue" || landmark.kind === "house") {
    return true;
  }
  return landmark.kind === "hut" && landmark.id !== undefined;
}

/** How far out from its middle a house's door step reaches. */
function houseDoor(house: Extract<Landmark, { kind: "house" }>) {
  if (house.level < 2) return 1.55;
  if (house.theme === "tech") return house.variant % 2 ? 1.25 : 1.75;
  if (house.theme === "campus") return 1.6;
  return 1.55;
}

// How far out from its middle a hut's door step reaches, at full
// size (see Hut.tsx).
const HUT_STEP = 1.82;

/** Where a landmark's way in meets the ground, along it (x, z). */
function entranceOf(home: Landmark): [number, number] {
  if (home.kind === "venue") return VENUES[home.venue].door;
  if (home.kind === "house") return [0, houseDoor(home)];
  return [0, HUT_STEP * (home.kind === "hut" ? (home.size ?? 1) : 1)];
}

/**
 * The ground `out` units in front of a venue's bottom step or a
 * hut's door step, as a direction from its planet's center: where
 * its path comes in.
 */
export function doorOf(planet: Planet, home: Landmark, out: number) {
  const spot = landmarkSpot(planet, home);
  const [x, z] = entranceOf(home);
  return new Vector3(x, 0, z + out)
    .applyQuaternion(spot.quaternion)
    .add(spot.position)
    .normalize();
}
