export type Planet = {
  id: string;
  name: string;
  position: [number, number, number];
  radius: number;
  color: string; // marks the planet in the travel menu
};

export const START_PLANET_ID = "welcome";

// Where the Launch Star floats on every planet, as a direction from the planet's
// center: up, right and toward the camera side. Decor keeps the ground under it clear.
export const LAUNCH_STAR_DIRECTION: [number, number, number] = [0.6, 0.6, 0.5];
// Its middle floats this far above the top of its stone pad. The
// star and the flight that pulls you up into it both use this.
export const STAR_FLOAT = 3;
// You land this far from the Launch Star, toward the side the
// camera sees, facing the star. The ground behind you is kept open
// (see decor.ts), so the camera has room to follow.
export const LANDING_FROM_STAR = 2.6;

// Planets are about 10x a person's height across (a person is ~1 unit), so there's
// room to walk around in Phase 4. Gaps of 20-40 units between them leave room for
// clouds, and from Welcome's starting view you can see every other planet.
export const PLANETS: Planet[] = [
  { id: "welcome",    name: "Welcome",             position: [0, 0, 0],      radius: 12, color: "#f2d16b" },
  { id: "about",      name: "About Me",            position: [-22, -18, -48], radius: 10, color: "#7ccf5a" },
  { id: "projects",   name: "Projects",            position: [-50, 6, -24],  radius: 14, color: "#4aa8e8" },
  { id: "experience", name: "Experience",          position: [48, -6, -20],  radius: 11, color: "#f29e4c" },
  { id: "interests",  name: "Hobbies & Interests", position: [16, 16, -58],  radius: 9,  color: "#b98cf0" },
];
