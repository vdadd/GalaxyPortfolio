export type Planet = {
  id: string;
  name: string;
  position: [number, number, number];
  radius: number;
  // The radius its hills were first laid out for. The hills keep
  // their shape as the planet grows, stretched to fit (see
  // terrain.ts), so everything placed on them stays on the same
  // kind of ground.
  hills: number;
  color: string; // marks the planet in the travel menu
};

type Vec3 = [number, number, number];

export const START_PLANET_ID = "welcome";

// Where the Launch Star floats on a planet with one, as a direction
// from the planet's center: up, right and toward the camera side.
// Decor keeps the ground under it clear.
export const LAUNCH_STAR_DIRECTION: Vec3 = [0.6, 0.6, 0.5];

/**
 * A Launch Star: where it stands, as a direction from its planet's
 * center, and the planet it sends you to. One with no `to` asks
 * where you want to go (the travel menu).
 */
export type StarSpot = { direction: Vec3; to?: string };

// Welcome has a star for each planet, each at the end of its own
// road out of town (see town.ts). The others have one, which asks.
const STARS: Record<string, StarSpot[]> = {
  welcome: [
    { direction: [-0.92, -0.08, 0.39], to: "projects" },
    { direction: [0.92, -0.08, 0.39], to: "experience" },
    { direction: [0, 1, 0.06], to: "interests" },
  ],
};

/** A planet's Launch Stars. */
export function starsOn(planetId: string): StarSpot[] {
  return STARS[planetId] ?? [{ direction: LAUNCH_STAR_DIRECTION }];
}
// Its middle floats this far above the top of its stone pad. The
// star and the flight that pulls you up into it both use this.
export const STAR_FLOAT = 3;
// You land this far from the Launch Star, toward the side the
// camera sees, facing the star. The ground behind you is kept open
// (see decor.ts), so the camera has room to follow.
export const LANDING_FROM_STAR = 2.6;

// Planets are 35-40 people across (a person is ~1 unit): room for
// a town and for wandering off the paths. Gaps of 30-45 units
// between them leave room for clouds, and from Welcome's starting
// view you can see every other planet.
export const PLANETS: Planet[] = [
  { id: "welcome",    name: "Welcome",             position: [0, 0, 0],      radius: 20, hills: 12, color: "#f2d16b" },
  { id: "projects",   name: "Projects",            position: [-68, 8, -32],  radius: 18, hills: 14, color: "#4aa8e8" },
  { id: "experience", name: "Experience",          position: [65, -8, -27],  radius: 17, hills: 13, color: "#f29e4c" },
  { id: "interests",  name: "Hobbies & Interests", position: [22, 22, -78],  radius: 18, hills: 12, color: "#b98cf0" },
];
