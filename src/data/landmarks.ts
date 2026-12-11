import type { Clearing } from "../utils/scatter";
import { EXPERIENCE } from "./experience";
import { LAUNCH_STAR_DIRECTION } from "./planets";

type Vec3 = [number, number, number];

// Each landmark stands at a direction from its planet's center. The
// directions were picked to be on the side the camera sees when it
// parks, on fairly flat ground, clear of the Launch Star.
export type Landmark = { direction: Vec3 } & (
  | { kind: "signpost"; arrows: { label: string; to: string }[] }
  | {
      kind: "hut";
      roof: string;
      size?: number;
      sign?: string[];
      flag?: string;
    }
  | { kind: "cottage" }
  | { kind: "workshop" }
  | { kind: "music" }
  | { kind: "gym"; link: string; sign: string[] }
  | { kind: "goalpost" }
  | { kind: "arcade" }
);

/** How far each kind reaches from its middle, in units. */
export const FOOTPRINT: Record<Landmark["kind"], number> = {
  signpost: 1.2,
  hut: 2.5,
  cottage: 2.6,
  workshop: 4,
  music: 2,
  gym: 2.3,
  goalpost: 1.8,
  arcade: 1.2,
};

// One spot per Experience hut. Add a spot when you add an entry.
const HUT_SPOTS: Vec3[] = [
  [0.03, 0.91, 0.42],
  [-0.6, 0.73, 0.34],
  [-0.78, 0.33, 0.54],
  [-0.49, -0.27, 0.83],
];

/** Every planet's landmarks, by planet id. */
export const LANDMARKS: Record<string, Landmark[]> = {
  welcome: [
    {
      kind: "signpost",
      direction: [-0.35, 0.82, 0.45],
      arrows: [
        { label: "About Me", to: "about" },
        { label: "Projects", to: "projects" },
        { label: "Experience", to: "experience" },
        { label: "Hobbies", to: "interests" },
      ],
    },
    {
      kind: "hut",
      direction: [-0.65, 0.67, 0.36],
      roof: "#e0574a",
      size: 0.8,
    },
  ],
  about: [{ kind: "cottage", direction: [-0.21, 0.81, 0.55] }],
  projects: [{ kind: "workshop", direction: [-0.53, 0.77, 0.35] }],
  experience: EXPERIENCE.map((entry, i) => ({
    kind: "hut",
    direction: HUT_SPOTS[i],
    roof: entry.roof,
    flag: entry.roof,
    // The newest role goes on the sign.
    sign: [entry.name, entry.roles[0].title, entry.roles[0].dates],
  })),
  interests: [
    { kind: "music", direction: [-0.58, 0, 0.81] },
    {
      kind: "gym",
      direction: [-0.63, 0.72, 0.28],
      link: "https://www.instagram.com/vdadfit/",
      sign: ["@vdadfit", "my fitness page", "click to visit"],
    },
    { kind: "goalpost", direction: [-0.06, 0.91, 0.42] },
    { kind: "arcade", direction: [-0.27, -0.37, 0.89] },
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
