import { Vector3 } from "three";
import { starsOn, type Planet } from "./planets";

type Vec3 = [number, number, number];

/**
 * What the houses along a road are like. Near the square they're
 * plain cottages; the farther out, the more they take after where
 * the road leads (see House.tsx).
 */
export type Theme = "plain" | "hobby" | "tech" | "campus";
/** Which hobby a road's houses are about, if just one. */
export type Focus = "music" | "games" | "football" | "fitness";

/**
 * A town: a paved square, and paved roads out of it. Each road
 * runs to `to` (a direction from the planet's center), stopping
 * `short` units before it, and is lined with houses of its theme
 * (unless it's `bare`), out to `reach` units from the square.
 * `arrive`: where you first land, the way you face.
 */
export type Town = {
  plaza: Vec3;
  size: number; // how far the square reaches from its middle
  roads: {
    to: Vec3;
    theme: Theme;
    focus?: Focus;
    short?: number;
    bare?: boolean;
  }[];
  reach?: number;
  arrive?: { at: Vec3; face: Vec3 };
};

// Welcome: a square on the side you see first, and a road out to
// each Launch Star. The star for Projects is out past the techy
// end of town, the one for Hobbies past the end where people's
// hobbies show, and the one for Experience past the campus.
const WELCOME_PLAZA: Vec3 = [0, 0.45, 0.89];

// Hobbies: a square a short walk from the Launch Star, with a road
// out to each place there (see landmarks.ts), lined with houses
// and shops about what's at its end. The places face the square.
export const HOBBY_PLAZA: Vec3 = [-0.02, 0.68, 0.74];
// The places' middles, and how far short of them their roads stop:
// at their front steps.
export const HOBBY_SPOTS = {
  music: [-0.68, 0.69, -0.24],
  gym: [0.94, 0.23, -0.25],
  football: [-0.93, -0.36, -0.06],
  games: [-0.31, -0.43, 0.85],
} satisfies Record<string, Vec3>;
const AT_STEPS = 4.2;

export const TOWNS: Record<string, Town> = {
  welcome: {
    plaza: WELCOME_PLAZA,
    size: 4.5,
    roads: starsOn("welcome").map((star) => ({
      to: star.direction,
      theme:
        star.to === "projects"
          ? "tech"
          : star.to === "interests"
            ? "hobby"
            : "campus",
    })),
    // Up the square from Nova's hut, facing it.
    arrive: { at: [0, 0.58, 0.815], face: [0, 0.09, 1] },
  },
  interests: {
    plaza: HOBBY_PLAZA,
    size: 3.5,
    reach: 16,
    roads: [
      { to: starsOn("interests")[0].direction, theme: "hobby", bare: true },
      ...(
        [
          ["music", "music"],
          ["gym", "fitness"],
          ["football", "football"],
          ["games", "games"],
        ] as const
      ).map(([spot, focus]) => ({
        to: HOBBY_SPOTS[spot],
        theme: "hobby" as const,
        focus,
        short: AT_STEPS,
      })),
    ],
  },
};

/** How wide a road is, and how far apart its points are. */
export const ROAD_WIDTH = 1.8;
const STEP = 0.4;
// Roads swing gently from side to side, up to this many units: an
// S, so they still leave the square and reach the star head on.
const BEND = 1.1;

/** A road, as points along the ground down its middle. */
export type Road = {
  points: Vector3[]; // directions from the planet's center
  length: number; // in units
  theme: Theme;
  focus?: Focus;
  bare?: boolean;
};

const cache = new Map<string, Road[]>();

/** A planet's roads, worked out once and kept. None without a town. */
export function roadsOn(planet: Planet) {
  const known = cache.get(planet.id);
  if (known) return known;
  const town = TOWNS[planet.id];
  const roads = (town?.roads ?? []).map((road): Road => {
    const a = new Vector3(...town.plaza).normalize();
    const end = new Vector3(...road.to).normalize();
    const axis = new Vector3().crossVectors(a, end).normalize();
    const angle = a.angleTo(end) - (road.short ?? 0) / planet.radius;
    const length = angle * planet.radius;
    const count = Math.max(2, Math.ceil(length / STEP));
    const points: Vector3[] = [];
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const off = (BEND / planet.radius) * Math.sin(Math.PI * 2 * t);
      points.push(
        a
          .clone()
          .applyAxisAngle(axis, angle * t)
          .addScaledVector(axis, off)
          .normalize(),
      );
    }
    const { theme, focus, bare } = road;
    return { points, length, theme, focus, bare };
  });
  cache.set(planet.id, roads);
  return roads;
}

/**
 * The ground `out` units to one side of a road (+ its left, - its
 * right, walking out of town), `along` units out from the square:
 * as a direction from the planet's center, with the point on the
 * road beside it.
 */
export function besideRoad(
  planet: Planet,
  road: Road,
  along: number,
  out: number,
) {
  const { points } = road;
  // Between the two points either side of `along`, so the spot
  // moves smoothly as `along` does.
  const at = Math.min(
    Math.max((along / road.length) * (points.length - 1), 0),
    points.length - 1,
  );
  const i = Math.min(Math.floor(at), points.length - 2);
  const here = points[i].clone().lerp(points[i + 1], at - i).normalize();
  const ahead = points[i + 1].clone().sub(points[i]);
  const left = new Vector3().crossVectors(here, ahead).normalize();
  const turn = out / planet.radius;
  const beside = here
    .clone()
    .multiplyScalar(Math.cos(turn))
    .addScaledVector(left, Math.sin(turn));
  return { beside, road: here.clone() };
}
