export type Planet = {
  id: string;
  name: string;
  position: [number, number, number];
  radius: number;
  color: string;
};

export const START_PLANET_ID = "welcome";

export const PLANETS: Planet[] = [
  { id: "welcome",    name: "Welcome",             position: [0, 0, 0],    radius: 5,   color: "#f2d16b" },
  { id: "about",      name: "About Me",            position: [-8, -8, 8],  radius: 4,   color: "#7ccf5a" },
  { id: "projects",   name: "Projects",            position: [-16, 3, -8], radius: 6,   color: "#4aa8e8" },
  { id: "experience", name: "Experience",          position: [15, -3, -6], radius: 4.5, color: "#f29e4c" },
  { id: "interests",  name: "Hobbies & Interests", position: [2, 10, -18], radius: 3.5, color: "#b98cf0" },
];
